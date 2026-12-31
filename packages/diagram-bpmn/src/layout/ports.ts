/** Where a flow may leave and enter each element, and what each place costs it. */
import { centreX, centreY } from '@mermaid-js/shared/svg/document';
import type { Rect } from '@mermaid-js/shared/layout';
import type { BpmnElement, BpmnFlow } from '../model.ts';
import { M } from './metrics.ts';
import { AFTER, AHEAD, BACK, BEFORE, type Heading, type Port } from './search.ts';

/** What each side costs: ahead, back, after and before (see `search.ts`). */
type SideCosts = readonly [ahead: number, back: number, after: number, before: number];

const NEVER = Infinity;
/** For each path that leaves by a side already where each should have its own, up to two. */
const SAME_SIDE = 220;
/**
 * For a path that leaves a gateway ahead to a step that is not level with it: it keeps the side
 * from one that goes on, and would cross that one on its way down or up.
 */
const NOT_LEVEL = 50;
/** For a place on an activity that a message or an association has already. */
const SAME_PLACE = 40;

/** What a sequence flow pays, by whether it leaves, and whether it runs back. */
const GATEWAY = { out: [0, 140, 12, 12], in: [140, 0, 12, 12] } as const;
const ONWARD = { out: [0, 160, 45, 45], in: [160, 0, 40, 40] } as const;
const BACKWARD = { out: [30, 140, 20, 0], in: [140, 50, 20, 0] } as const;
/** Messages and associations run across the flow. */
const ACROSS: SideCosts = [70, 70, 0, 0];
/** Only the outer half of a boundary event is free. */
const BORDER: SideCosts = [NEVER, NEVER, 0, NEVER];

function sideCosts(
  flow: BpmnFlow,
  e: BpmnElement,
  way: 'out' | 'in',
  runsBack: boolean
): SideCosts {
  if (e.type === 'boundary') return BORDER;
  if (flow.kind !== 'sequence') return ACROSS;
  if (e.kind === 'gateway') return GATEWAY[way];
  return (runsBack ? BACKWARD : ONWARD)[way];
}

function sideOf(r: Rect, { x, y }: Port): Heading {
  if (Math.abs(x - r.x - r.width) < 1) return AHEAD;
  if (Math.abs(x - r.x) < 1) return BACK;
  return y > centreY(r) ? AFTER : BEFORE;
}

/** The places on a box: the middle of each side and, when `wide`, the quarters of the long ones. */
function* places(r: Rect, wide: boolean): Generator<readonly [Heading, number, number, number]> {
  yield [AHEAD, r.x + r.width, centreY(r), 0];
  yield [BACK, r.x, centreY(r), 0];
  for (const part of wide ? [0.5, 0.25, 0.75] : [0.5]) {
    const x = r.x + part * r.width;
    const cost = part === 0.5 ? 0 : 6;
    yield [AFTER, x, r.y + r.height, cost];
    yield [BEFORE, x, r.y, cost];
  }
}

/** Hands out the ports of one drawing, and keeps count of those in use. */
export class Ports {
  private readonly used = new Map<string, number>();

  constructor(
    private readonly rects: ReadonlyMap<string, Rect>,
    /** The elements whose paths out should each take a side of their own. */
    private readonly spread: ReadonlySet<string>,
    /** The boundary events on an element. */
    private readonly borderOf: (id: string) => readonly BpmnElement[]
  ) {}

  /** The ports of `e` for the end of `flow` there, whose other end is `other`. */
  of(flow: BpmnFlow, e: BpmnElement, other: Rect, way: 'out' | 'in'): Port[] {
    const r = this.rects.get(e.id)!;
    if (e.type === 'pool') return poolPorts(r, other, way);
    const ahead = centreX(other) - centreX(r);
    const costs = sideCosts(flow, e, way, way === 'out' ? ahead <= 0 : ahead >= 0);
    const across = flow.kind !== 'sequence';
    const y0 = centreY(r);
    const level = y0 > other.y && y0 < other.y + other.height;
    const aside = way === 'out' && e.kind === 'gateway' && !level ? NOT_LEVEL : 0;
    const out: Port[] = [];
    for (const [side, x, y, extra] of places(r, across && e.kind === 'activity')) {
      if (costs[side] === NEVER || this.covered(e.id, x, y)) continue;
      const heading = (way === 'out' ? side : side ^ 1) as Heading;
      const turns = side === AHEAD ? aside : 0;
      const cost = costs[side] + extra + turns + this.crowd(e, side, x, way, across);
      out.push({ x, y, heading, cost });
    }
    return out;
  }

  /** What a place costs for what uses it, or its side, already. */
  private crowd(
    e: BpmnElement,
    side: Heading,
    x: number,
    way: 'out' | 'in',
    across: boolean
  ): number {
    if (across) return SAME_PLACE * Math.min(this.count(`${e.id} ${side} ${x}`), 1);
    const taken = way === 'out' && this.spread.has(e.id) ? this.count(`${e.id} ${side}`) : 0;
    return SAME_SIDE * Math.min(taken, 2);
  }

  private count(key: string): number {
    return this.used.get(key) ?? 0;
  }

  /** Records that a route ends at the one of `ports` nearest to `x`, `y`. */
  use(id: string, ports: readonly Port[], x: number, y: number): void {
    const away = (p: Port): number => Math.abs(p.x - x) + Math.abs(p.y - y);
    const port = ports.reduce((a, b) => (away(b) < away(a) ? b : a));
    const side = `${id} ${sideOf(this.rects.get(id)!, port)}`;
    for (const key of [side, `${side} ${port.x}`]) this.used.set(key, this.count(key) + 1);
  }

  /** Whether a boundary event covers a place on the border it sits on. */
  private covered(id: string, x: number, y: number): boolean {
    return this.borderOf(id).some((s) => {
      const r = this.rects.get(s.id)!;
      return s.id !== id && Math.abs(x - centreX(r)) < r.width / 2 + 6 && y > r.y;
    });
  }
}

/** A pool is joined on its long sides, straight across from the other end where it can be. */
function poolPorts(r: Rect, other: Rect, way: 'out' | 'in'): Port[] {
  const after = centreY(other) > centreY(r);
  const y = after ? r.y + r.height : r.y;
  const heading = after === (way === 'out') ? AFTER : BEFORE;
  const middle = centreX(other);
  const quarter = other.width / 4;
  const past = other.width / 2 + M.clear;
  const ports = [0, -quarter, quarter, -past, past]
    .map((by) => ({ x: middle + by, y, heading, cost: by === 0 ? 0 : 4 }))
    .filter(({ x }) => x >= r.x + 8 && x <= r.x + r.width - 8);
  return ports.length > 0 ? ports : [{ x: centreX(r), y, heading, cost: 0 }];
}
