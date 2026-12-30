/**
 * Routes every flow over the finished drawing: sequence flows first, then conversation links,
 * message flows and associations, each round what the earlier ones took. A sequence flow stays in
 * its own process; a message flow keeps out of every pool but its two.
 */
import type { Point } from '@mermaid-js/core/layout';
import type { Rect } from '@mermaid-js/shared/layout';
import { centreX, centreY } from '@mermaid-js/shared/svg/document';
import type { BpmnElement, BpmnFlow, FlowKind } from '../model.ts';
import { isSubprocess, parentOf, processOf } from '../parser/structure.ts';
import { LabelPlacer } from './flow-labels.ts';
import { Grid } from './grid.ts';
import type { Measure } from './measure.ts';
import { M } from './metrics.ts';
import { obstaclesOf, OUTSIDE, type Obstacles } from './obstacles.ts';
import { Ports } from './ports.ts';
import { corners, RouteFinder } from './search.ts';
import type { Tree } from './tree.ts';
import type { Line, Sheet } from './types.ts';

const ORDER: Readonly<Record<FlowKind, number>> = {
  sequence: 0,
  'conversation-link': 1,
  message: 2,
  association: 3,
};

/** Greater than any distance between two elements. */
const LAST = 1e9;

export class Router {
  private readonly o: Obstacles;
  private readonly grid: Grid | undefined;
  private readonly finder: RouteFinder | undefined;
  private readonly ports: Ports;
  /** The numbers, from 1, of the sequence flows that leave and that enter each element. */
  private readonly leaving = new Map<string, Set<number>>();
  private readonly entering = new Map<string, Set<number>>();

  constructor(
    sheet: Sheet,
    private readonly tree: Tree,
    private readonly flows: readonly BpmnFlow[],
    private readonly m: Measure,
    /** How many states the searches may look at; the flows left then are drawn straight. */
    work: number
  ) {
    this.o = obstaclesOf(sheet, m);
    this.grid = Grid.of(this.o);
    this.finder = this.grid && new RouteFinder(this.grid, work);
    this.ports = new Ports(
      this.o.rects,
      spreading(flows, tree.byId),
      (id) => tree.unitOf.get(id)?.border ?? []
    );
  }

  route(): Line[] {
    const order = this.flows
      .map((flow) => ({ flow, kind: ORDER[flow.kind], turn: this.turn(flow) }))
      .sort((a, b) => a.kind - b.kind || a.turn - b.turn);
    const lines = order.map(({ flow }, index): Line => {
      const points = this.points(flow, this.friends(flow, index + 1));
      this.grid?.mark(points, index);
      return { flow, points };
    });
    return new LabelPlacer(this.o, lines, this.m).place();
  }

  /**
   * When a flow is routed among those of its kind: the shorter the sooner, so it stays straight.
   * Those out of boundary events come last, the event nearest the end of its border first: it
   * takes the track next to the border, and the ones before it pass under.
   */
  private turn({ source, target }: BpmnFlow): number {
    const a = this.rect(source);
    const b = this.rect(target);
    if (this.element(source).type === 'boundary') return LAST - a.x;
    return Math.abs(centreX(a) - centreX(b)) + 2 * Math.abs(centreY(a) - centreY(b));
  }

  private rect(id: string): Rect {
    return this.o.rects.get(id)!;
  }

  private element(id: string): BpmnElement {
    return this.tree.byId.get(id)!;
  }

  /** The flows that `flow`, number `n`, may run along: those with its source or its target. */
  private friends({ kind, source, target }: BpmnFlow, n: number): ReadonlySet<number> {
    if (kind !== 'sequence') return new Set();
    const mates = [
      [this.leaving, source],
      [this.entering, target],
    ] as const;
    return new Set(
      mates.flatMap(([map, id]) => {
        const list = map.get(id) ?? new Set();
        map.set(id, list);
        return [...list.add(n)];
      })
    );
  }

  private points(flow: BpmnFlow, friends: ReadonlySet<number>): readonly Point[] {
    const { source, target } = flow;
    const { hosts } = this.tree;
    const a = this.rect(source);
    const b = this.rect(target);
    if (hosts.get(source) === target) return attached(a, b);
    if (hosts.get(target) === source) return attached(b, a).reverse();
    const from = this.ports.of(flow, this.element(source), b, 'out');
    const to = this.ports.of(flow, this.element(target), a, 'in');
    const points = this.finder?.find({ from, to, zones: this.zones(flow), friends });
    if (!points) return direct(a, b);
    const [first, last] = [points[0]!, points.at(-1)!];
    this.ports.use(source, from, first.x, first.y);
    this.ports.use(target, to, last.x, last.y);
    return points;
  }

  /** The zones a route may run through: those round its ends and, between pools, the outside. */
  private zones({ kind, source, target }: BpmnFlow): ReadonlySet<number> {
    const { byId } = this.tree;
    const from = this.element(source);
    const zone = (e: BpmnElement | undefined): number => this.o.zoneOf.get(e?.id ?? '') ?? OUTSIDE;
    if (kind === 'sequence') return new Set([zone(processOf(from, byId))]);
    const out = new Set([OUTSIDE]);
    for (const end of [from, this.element(target)]) {
      // A route ends on the border of a sub-process, and does not run through it.
      const inner = isSubprocess(end) ? parentOf(end, byId) : end;
      for (let e: BpmnElement | undefined = inner; e; e = parentOf(e, byId)) out.add(zone(e));
    }
    return out;
  }
}

/**
 * The gateways, and the activities with a default or a conditional path: the mark at the start of
 * such a path would seem to be on every path that shares its line there.
 */
function spreading(flows: readonly BpmnFlow[], byId: Tree['byId']): ReadonlySet<string> {
  const marked = flows.filter(
    (f) =>
      f.kind === 'sequence' && (f.modifiers.length > 0 || byId.get(f.source)?.kind === 'gateway')
  );
  return new Set(marked.map((f) => f.source));
}

/** From an artifact straight to the step it stands over. */
function attached(artifact: Rect, host: Rect): Point[] {
  const x = centreX(artifact);
  const inset = host.width <= M.gateway ? host.width / 2 : 8;
  const clamped = Math.max(host.x + inset, Math.min(host.x + host.width - inset, x));
  return [
    { x, y: artifact.y + artifact.height },
    { x: clamped, y: host.y },
  ];
}

/** The last resort, when no route is found: across in the middle between the two. */
function direct(a: Rect, b: Rect): Point[] {
  const down = centreY(b) >= centreY(a);
  const [y0, y1] = down ? [a.y + a.height, b.y] : [a.y, b.y + b.height];
  const y = (y0 + y1) / 2;
  const [x0, x1] = [centreX(a), centreX(b)];
  const points = [
    { x: x0, y: y0 },
    { x: x0, y },
    { x: x1, y },
    { x: x1, y: y1 },
  ];
  return corners(points);
}
