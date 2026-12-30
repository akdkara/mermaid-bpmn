/**
 * How high each unit of a lane stands. The longest way through the lane is one level line. Every
 * other way is a line of its own, as near to where it branches off as there is room, and below it
 * when it starts at a boundary event. A group is laid out on its own and then takes part as one
 * box, so nothing that is not in it can stand inside its border.
 */
import type { BpmnContainer } from '../model.ts';
import { Heap } from './heap.ts';
import { M } from './metrics.ts';
import { LINE_ROOM, Occupied, type Span } from './occupied.ts';
import type { SizedUnit } from './units.ts';

/** A way from one unit to another, by unit id. */
export interface Way {
  readonly from: string;
  readonly to: string;
  /** It starts at a boundary event. */
  readonly border: boolean;
}

/** The columns and the heights a group's border runs round. */
export interface GroupBox {
  readonly group: BpmnContainer;
  readonly first: number;
  readonly last: number;
  readonly top: number;
  readonly bottom: number;
  /** How many borders are inside it, so it stands that much further out. */
  readonly holds: number;
}

export interface Rows {
  /** The middle of each unit, by unit id. */
  readonly heights: ReadonlyMap<string, number>;
  readonly groups: readonly GroupBox[];
}

/** A unit, a group or a line of them, placed from its own zero. */
interface Block extends Rows {
  readonly spans: readonly Span[];
}

/** Blocks put together, each moved by its own distance. */
class Merged implements Block {
  readonly spans: Span[] = [];
  readonly heights = new Map<string, number>();
  readonly groups: GroupBox[] = [];

  add(b: Block, by: number): readonly Span[] {
    const move = <T extends { readonly top: number; readonly bottom: number }>(x: T): T => ({
      ...x,
      top: x.top + by,
      bottom: x.bottom + by,
    });
    const spans = b.spans.map(move);
    this.spans.push(...spans);
    for (const [id, y] of b.heights) this.heights.set(id, y + by);
    this.groups.push(...b.groups.map(move));
    return spans;
  }
}

/** Upwards costs a little more than downwards, and what must go below never goes up. */
const UP = 1.2;
const NOT_UP = Infinity;

export class RowPlacer {
  /** How many columns are still to come after each unit: the longest way on. */
  private readonly left = new Map<string, number>();

  constructor(
    private readonly columns: ReadonlyMap<string, number>,
    private readonly ways: readonly Way[],
    /** The room a group's title takes across the flow. */
    private readonly title: number
  ) {
    const { left } = this;
    const byStart = ways
      .filter((w) => this.onward(w))
      .sort((a, b) => columns.get(b.from)! - columns.get(a.from)!);
    for (const { from, to } of byStart)
      left.set(from, Math.max(left.get(from) ?? 0, 1 + (left.get(to) ?? 0)));
  }

  private onward({ from, to }: Way): boolean {
    return this.columns.get(to)! > this.columns.get(from)!;
  }

  rows(units: readonly SizedUnit[]): Rows {
    return this.level(units, 0);
  }

  /** The units of one level: those of this lane or group, and the groups in it as one box each. */
  private level(units: readonly SizedUnit[], depth: number): Block {
    const parts: Block[] = [];
    const inner = new Map<BpmnContainer, SizedUnit[]>();
    for (const u of units) {
      const group = u.unit.groups[depth];
      const members = group && inner.get(group);
      if (members) members.push(u);
      else if (group) inner.set(group, [u]);
      else parts.push(this.single(u));
    }
    for (const [group, members] of inner)
      parts.push(this.boxed(group, this.level(members, depth + 1)));
    return this.stack(parts);
  }

  private single({ unit, above, below }: SizedUnit): Block {
    const { id } = unit.element;
    const span = { column: this.columns.get(id)!, top: -above, bottom: below };
    return { spans: [span], heights: new Map([[id, 0]]), groups: [] };
  }

  private boxed(group: BpmnContainer, { spans, heights, groups }: Block): Block {
    const columns = spans.map((s) => s.column);
    const box: GroupBox = {
      group,
      first: Math.min(...columns),
      last: Math.max(...columns),
      top: Math.min(...spans.map((s) => s.top)) - M.groupPad - (group.label ? this.title : 0),
      bottom: Math.max(...spans.map((s) => s.bottom)) + M.groupPad,
      holds: Math.max(0, ...groups.map((g) => g.holds + 1)),
    };
    const all = Array.from({ length: box.last - box.first + 1 }, (_, i) => ({
      column: box.first + i,
      top: box.top,
      bottom: box.bottom,
    }));
    return { spans: all, heights, groups: [box, ...groups] };
  }

  /** Puts the parts of a level together: into lines, then the lines beside each other. */
  private stack(parts: readonly Block[]): Block {
    const partOf = new Map<string, Block>();
    for (const p of parts) for (const id of p.heights.keys()) partOf.set(id, p);
    const ways = this.ways.filter(({ from, to }) => {
      const a = partOf.get(from);
      const b = partOf.get(to);
      return a !== undefined && b !== undefined && a !== b;
    });
    return besideEachOther(this.lines(parts, ways, partOf), ways);
  }

  /** Joins parts into level lines: a part and the longest way on from it, while neither is taken. */
  private lines(
    parts: readonly Block[],
    ways: readonly Way[],
    partOf: ReadonlyMap<string, Block>
  ): Block[] {
    const next = new Map<Block, Way>();
    const taken = new Set<Block>();
    const byLength = ways
      .filter((w) => !w.border && this.onward(w))
      .sort((a, b) => (this.left.get(b.to) ?? 0) - (this.left.get(a.to) ?? 0));
    for (const w of byLength) {
      const from = partOf.get(w.from)!;
      const to = partOf.get(w.to)!;
      if (next.has(from) || taken.has(to) || !follows(from, to)) continue;
      next.set(from, w);
      taken.add(to);
    }
    return parts.filter((p) => !taken.has(p)).map((first) => this.line(first, next, partOf));
  }

  /** The line that starts with `first`: each part is moved so that the way into it is level. */
  private line(
    first: Block,
    next: ReadonlyMap<Block, Way>,
    partOf: ReadonlyMap<string, Block>
  ): Block {
    const line = new Merged();
    line.add(first, 0);
    for (let w = next.get(first); w; ) {
      const y = line.heights.get(w.from)!;
      for (let column = this.columns.get(w.from)! + 1; column < this.columns.get(w.to)!; column++)
        line.spans.push({ column, top: y - LINE_ROOM, bottom: y + LINE_ROOM });
      const part = partOf.get(w.to)!;
      line.add(part, y - part.heights.get(w.to)!);
      w = next.get(part);
    }
    return line;
  }
}

/** Whether `b` starts past the last column of `a`: a group may stand over what it leads to. */
function follows(a: Block, b: Block): boolean {
  const last = Math.max(...a.spans.map((s) => s.column));
  return b.spans.every((s) => s.column > last);
}

/**
 * The order in which ways bring the lines they lead to: as written, then those from boundary
 * events. Of one activity's boundary events the one nearest the end comes first, so that their
 * ways do not cross.
 */
function ranks(ways: readonly Way[]): Map<Way, number> {
  const borders = new Map<string, Way[]>();
  const out = new Map<Way, number>();
  for (const w of ways) {
    if (!w.border) out.set(w, out.size);
    else if (borders.has(w.from)) borders.get(w.from)!.unshift(w);
    else borders.set(w.from, [w]);
  }
  for (const list of borders.values()) for (const w of list) out.set(w, out.size);
  return out;
}

/** Places the longest line, then each line that a way joins to one placed already. */
function besideEachOther(lines: readonly Block[], ways: readonly Way[]): Block {
  const out = new Merged();
  if (lines.length === 0) return out;
  const occupied = new Occupied();
  const rank = ranks(ways);
  const lineOf = new Map<string, number>();
  lines.forEach((l, i) => l.heights.forEach((_, id) => lineOf.set(id, i)));
  const touching: number[][] = lines.map(() => []);
  ways.forEach((w, i) => {
    touching[lineOf.get(w.from)!]!.push(i);
    touching[lineOf.get(w.to)!]!.push(i);
  });
  const waiting = new Set(lines.keys());
  const ready = new Heap();

  const place = (index: number, by?: Way): void => {
    const line = lines[index]!;
    waiting.delete(index);
    const there = by && (out.heights.get(by.from) ?? out.heights.get(by.to));
    const here = by && (line.heights.get(by.to) ?? line.heights.get(by.from));
    const wanted = there === undefined || here === undefined ? 0 : there - here;
    const up = !by || by.border ? NOT_UP : UP;
    occupied.add(out.add(line, occupied.free(line.spans, wanted, up)));
    for (const i of touching[index]!) ready.push(rank.get(ways[i]!)!, i);
  };

  let longest = 0;
  lines.forEach((l, i) => {
    if (l.heights.size > lines[longest]!.heights.size) longest = i;
  });
  place(longest);
  while (waiting.size > 0) {
    const i = ready.pop();
    const way = i === undefined ? undefined : ways[i]!;
    if (!way) place(waiting.values().next().value!);
    else
      for (const end of [lineOf.get(way.from)!, lineOf.get(way.to)!])
        if (waiting.has(end)) place(end, way);
  }
  return out;
}
