/** Where each column of units is along the flow, and how wide. */
import type { Rect } from '@mermaid-js/shared/layout';
import { M } from './metrics.ts';
import type { GroupBox, Way } from './rows.ts';
import type { LeafLane } from './tree.ts';
import type { SizedUnit } from './units.ts';

/** A way between two units, and the room its label wants along the flow. */
export interface Link extends Way {
  readonly label: number;
}

/** From a label on a flow to the units at both its ends, together. */
const LABEL_ROOM = 30;
/** What a group's border takes along the flow, on each side. */
const BORDER_ROOM = M.groupPad + 6;

/** Units that nothing joins stand one after the other; an open sub-process keeps the start. */
export function apart(lane: LeafLane, joined: ReadonlySet<string>, of: Map<string, number>): void {
  let next = 0;
  for (const { element, inside } of lane.units)
    if (!inside && !joined.has(element.id)) of.set(element.id, next++);
}

export class Columns {
  /** The start and the end of each column. */
  private readonly starts: number[] = [];
  private readonly ends: number[] = [];
  /** Where the last column and the borders after it end. */
  readonly length: number;

  /** Each column is as wide as its widest unit, with room for labels and borders between. */
  constructor(
    readonly of: ReadonlyMap<string, number>,
    units: Iterable<SizedUnit>,
    links: readonly Link[]
  ) {
    const count = Math.max(-1, ...of.values()) + 1;
    const width = Array.from({ length: count }, () => 0);
    const borders = Array.from({ length: count + 1 }, () => 0);
    const gap = Array.from({ length: count + 1 }, (_, i): number => (i === 0 ? 0 : M.rank));
    for (const u of units) {
      const c = of.get(u.unit.element.id)!;
      const room = u.unit.groups.length * BORDER_ROOM;
      width[c] = Math.max(width[c]!, u.width);
      borders[c] = Math.max(borders[c]!, room);
      borders[c + 1] = Math.max(borders[c + 1]!, room);
    }
    for (const { from, label } of links) {
      const c = of.get(from)! + 1;
      if (label > 0) gap[c] = Math.max(gap[c]!, label + LABEL_ROOM);
    }
    let x = 0;
    for (const [c, w] of width.entries()) {
      x += borders[c]! + gap[c]!;
      this.starts.push(x);
      x += w;
      this.ends.push(x);
    }
    this.length = x + borders[count]!;
  }

  /** The middle of the column a unit is in. */
  middle({ unit }: SizedUnit): number {
    const c = this.of.get(unit.element.id)!;
    return (this.starts[c]! + this.ends[c]!) / 2;
  }

  /** The border of a group: round its columns, a step further out for each group in it. */
  round(g: GroupBox): Rect {
    const pad = M.groupPad * (g.holds + 1);
    const x = this.starts[g.first]! - pad;
    return { x, y: g.top, width: this.ends[g.last]! + pad - x, height: g.bottom - g.top };
  }
}
