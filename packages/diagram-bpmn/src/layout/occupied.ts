/** What stands in each column of a lane so far, and where there is still room. */
import { M } from './metrics.ts';

/** The room something takes in a column, across the flow. */
export interface Span {
  readonly column: number;
  readonly top: number;
  readonly bottom: number;
}

/** What a way takes, on each side, in a column it only passes. */
export const LINE_ROOM = 6;

/** A gap this small holds nothing: not even a passing way with its distance on both sides. */
const TOO_SMALL = 2 * M.node + 2 * LINE_ROOM;

/** Rounding may let two things that only touch overlap by this much. */
const NEAR = 1e-6;

type Interval = readonly [from: number, to: number];

/** Overlapping intervals as one, in order. */
function merged(list: Interval[], reach: number): Interval[] {
  list.sort((a, b) => a[0] - b[0]);
  const out: Interval[] = [];
  for (const [from, to] of list) {
    const last = out.at(-1);
    if (last && from < last[1] + reach) out[out.length - 1] = [last[0], Math.max(last[1], to)];
    else out.push([from, to]);
  }
  return out;
}

export class Occupied {
  /** By column: what is taken, in order, with the gaps that hold nothing filled in. */
  private readonly columns = new Map<number, Interval[]>();

  add(spans: readonly Span[]): void {
    for (const { column, top, bottom } of spans)
      this.columns.set(
        column,
        merged([...(this.columns.get(column) ?? []), [top, bottom]], TOO_SMALL)
      );
  }

  /**
   * How far to move `spans` so that they are clear of everything here, as near to `wanted` as
   * there is room. Moving up costs `up` times what moving down does.
   */
  free(spans: readonly Span[], wanted: number, up: number): number {
    const taken: Interval[] = [];
    for (const { column, top, bottom } of spans)
      for (const [from, to] of this.columns.get(column) ?? [])
        taken.push([from - M.node - bottom, to + M.node - top]);
    const hit = merged(taken, -NEAR).find(
      ([from, to]) => wanted > from + NEAR && wanted < to - NEAR
    );
    if (!hit) return wanted;
    return (wanted - hit[0]) * up < hit[1] - wanted ? hit[0] : hit[1];
  }
}
