/** Finds the clearest place beside a route for its label. */
import type { Point, Size } from '@mermaid-js/core/layout';
import type { Rect } from '@mermaid-js/shared/layout';
import type { BpmnFlow } from '../model.ts';
import { boxAt, boxBetween, type Measure } from './measure.ts';
import { M } from './metrics.ts';
import type { Obstacles } from './obstacles.ts';
import type { Line } from './types.ts';

/** From the line to its label, and from the start of the line to it. */
const GAP = 3;
const START = 4;
/** What the slash of a default flow or the diamond of a conditional one takes at the start. */
const MARK = 12;

/** What a place costs: over a symbol or a label, over a line or a border, on a leg too short, later on. */
const ON_BOX = 200;
const ON_LINE = 50;
const ON_BORDER = 25;
const ON_OWN_LINE = 30;
const SHORT_LEG = 40;
const LATER = 3;

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const legLength = (a: Point, b: Point): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const lengthOf = (points: readonly Point[]): number =>
  points.slice(1).reduce((sum, p, i) => sum + legLength(points[i]!, p), 0);

/** Boxes by the squares of the page they are in, so that only those near a place are looked at. */
class Near<T> {
  private static readonly SIDE = 200;
  private readonly squares = new Map<string, { readonly rect: Rect; readonly item: T }[]>();

  private *keys({ x, y, width, height }: Rect): Generator<string> {
    const square = (v: number): number => Math.floor(v / Near.SIDE);
    for (let i = square(x); i <= square(x + width); i++)
      for (let j = square(y); j <= square(y + height); j++) yield `${i} ${j}`;
  }

  add(rect: Rect, item: T): void {
    for (const key of this.keys(rect)) {
      const square = this.squares.get(key);
      if (square) square.push({ rect, item });
      else this.squares.set(key, [{ rect, item }]);
    }
  }

  /** Each thing with a box that `rect` overlaps, once. */
  over(rect: Rect): Set<T> {
    const out = new Set<T>();
    for (const key of this.keys(rect))
      for (const x of this.squares.get(key) ?? []) if (overlap(rect, x.rect)) out.add(x.item);
    return out;
  }
}

/** The places beside one leg: near its start, in its middle and near its end, on either side. */
function* beside(a: Point, b: Point, size: Size, skip: number): Generator<Rect> {
  const flat = a.y === b.y;
  const length = legLength(a, b);
  const reach = (flat ? size.width : size.height) / 2 + START + skip;
  const way = Math.sign(flat ? b.x - a.x : b.y - a.y);
  const middle = length / 2;
  for (const along of [Math.min(reach, middle), middle, Math.max(length - reach, middle)])
    for (const side of [-1, 1])
      yield flat
        ? boxAt(size, a.x + way * along, a.y + side * (size.height / 2 + GAP))
        : boxAt(size, a.x + side * (size.width / 2 + GAP), a.y + way * along);
}

export class LabelPlacer {
  private readonly boxes = new Near<Rect>();
  private readonly borders = new Near<Rect>();
  private readonly legs = new Near<Line>();
  /** The flows that leave each element, by their kind and its id. */
  private readonly mates = new Map<string, Line[]>();
  private readonly lines: readonly Line[];

  constructor(
    { rects, zoneOf, borders, labels }: Obstacles,
    lines: readonly Line[],
    private readonly m: Measure
  ) {
    for (const [id, rect] of rects) if (!zoneOf.has(id)) this.boxes.add(rect, rect);
    for (const rect of labels) this.boxes.add(rect, rect);
    for (const rect of borders) this.borders.add(rect, rect);
    this.lines = lines.map((line) => {
      if (line.flow.kind !== 'message' || line.flow.modifiers.length === 0) return line;
      const envelope = middleOf(line.points);
      const rect = boxAt(M.envelope, envelope.x, envelope.y);
      this.boxes.add(rect, rect);
      return { ...line, envelope };
    });
    for (const line of this.lines) {
      const { points } = line;
      for (let i = 1; i < points.length; i++)
        this.legs.add(boxBetween(points[i - 1]!, points[i]!), line);
      const key = this.key(line.flow);
      this.mates.set(key, [...(this.mates.get(key) ?? []), line]);
    }
  }

  private key({ kind, source }: BpmnFlow): string {
    return `${kind} ${source}`;
  }

  /** The lines, each with its label placed. */
  place(): Line[] {
    return this.lines.map((line) => {
      if (!line.flow.label) return line;
      const label = this.m.label(line.flow, M.flowLabel, M.smallFont);
      const rect = this.best(line, this.m.turn(label));
      this.boxes.add(rect, rect);
      const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      return { ...line, label: { label, ...at } };
    });
  }

  private best(line: Line, size: Size): Rect {
    const points = this.ownPart(line);
    let best = boxAt(size, points[0]!.x, points[0]!.y);
    let least = Infinity;
    let order = 0;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const needs = (a.y === b.y ? size.width : size.height) + 2 * START;
      const short = legLength(a, b) < needs ? SHORT_LEG : 0;
      const skip = i === 1 && line.flow.modifiers.length > 0 ? MARK : 0;
      for (const rect of beside(a, b, size, skip)) {
        const cost = LATER * order++ + short + this.cover(rect, line);
        if (cost >= least) continue;
        least = cost;
        best = rect;
      }
    }
    return best;
  }

  /** What is under a label there. */
  private cover(rect: Rect, own: Line): number {
    let cost = ON_BOX * this.boxes.over(rect).size + ON_BORDER * this.borders.over(rect).size;
    for (const line of this.legs.over(rect)) cost += line === own ? ON_OWN_LINE : ON_LINE;
    return cost;
  }

  /** The route without the start it shares with others from the same element. */
  private ownPart(line: Line): readonly Point[] {
    const parts = this.mates
      .get(this.key(line.flow))!
      .filter((other) => other !== line)
      .map((other) => afterShared(line.points, other.points));
    return parts.reduce((a, b) => (lengthOf(b) < lengthOf(a) ? b : a), line.points);
  }
}

/** The middle of the route, by length. */
function middleOf(points: readonly Point[]): Point {
  const legs = points.slice(1).map((b, i) => {
    const a = points[i]!;
    return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  let left = legs.reduce((sum, l) => sum + l.length, 0) / 2;
  for (const { a, b, length } of legs) {
    const part = left / (length || 1);
    if (part <= 1) return { x: a.x + part * (b.x - a.x), y: a.y + part * (b.y - a.y) };
    left -= length;
  }
  return points[0]!;
}

/** `a` from the point where it leaves `b`; all of it when they start apart or are the same. */
function afterShared(a: readonly Point[], b: readonly Point[]): readonly Point[] {
  const same = (p: Point, q: Point | undefined): boolean => p.x === q?.x && p.y === q.y;
  const i = a.findIndex((p, k) => !same(p, b[k]));
  if (i <= 0) return a;
  const from = a[i - 1]!;
  const [to, other] = [a[i]!, b[i]];
  const rest = a.slice(i);
  const sameWay =
    other !== undefined &&
    Math.sign(to.x - from.x) === Math.sign(other.x - from.x) &&
    Math.sign(to.y - from.y) === Math.sign(other.y - from.y);
  if (!sameWay) return [from, ...rest];
  // They part where the shorter of the two legs ends.
  if (legLength(from, other) < legLength(from, to)) return [other, ...rest];
  return rest.length > 1 ? rest : a;
}
