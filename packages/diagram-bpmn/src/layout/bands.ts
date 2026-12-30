/**
 * Stacks the bands of a pool: how thick each has to be for the titles beside it, and the borders
 * and title bands of the pool and of the lanes round them.
 */
import type { MeasuredLabel } from '@mermaid-js/core/text';
import type { BpmnContainer } from '../model.ts';
import type { Measure } from './measure.ts';
import { M } from './metrics.ts';
import type { Band } from './place.ts';
import { isClosed, type Process } from './tree.ts';
import type { Frame, Sheet } from './types.ts';

/** From a title to the ends of its band, together. */
const TITLE_ROOM = 16;

/** A pool or a lane, and the bands from `first` to `last` that it holds. */
interface Holder {
  readonly element: BpmnContainer;
  readonly depth: number;
  readonly first: number;
  last: number;
}

/** The pool first, then its lanes, each after the lane it is in. */
function holdersOf(owner: BpmnContainer | undefined, bands: readonly Band[]): Holder[] {
  const out = new Map<BpmnContainer, Holder>();
  if (owner) out.set(owner, { element: owner, depth: 0, first: 0, last: bands.length - 1 });
  bands.forEach(({ lane }, i) =>
    lane.path.forEach((element, depth) => {
      const holder = out.get(element);
      if (holder) holder.last = i;
      else out.set(element, { element, depth: depth + (owner ? 1 : 0), first: i, last: i });
    })
  );
  return [...out.values()];
}

/** How many title bands stand side by side at the start of a participant. */
const levelsOf = ({ owner, lanes }: Process): number =>
  (owner ? 1 : 0) + Math.max(0, ...lanes.map((l) => l.path.length));

export class BandStacker {
  /** The titles of the pools and lanes, wrapped, and how thick a band is for all of them. */
  private readonly titles = new Map<BpmnContainer, MeasuredLabel>();
  readonly band: number;
  /** Where the units start and the bands end, along the flow. */
  readonly start: number;
  readonly end: number;

  constructor(
    participants: readonly Process[],
    /** The least length of what is in the bands. */
    length: number,
    private readonly m: Measure,
    private readonly sheet: Sheet
  ) {
    for (const p of participants) this.measureTitles(p);
    const levels = Math.max(0, ...participants.map(levelsOf));
    const thick = [...this.titles.values()].map((t) => t.height + M.titleMargin);
    this.band = Math.max(M.band, ...thick);
    const pad = levels > 0 ? M.lanePad : 0;
    this.start = levels * this.band + pad;
    const closed = participants.map((p) => (p.owner && isClosed(p) ? this.across(p.owner) : 0));
    this.end = Math.max(this.start + length + pad, ...closed);
  }

  /** The title of a pool and of every lane in it; that of a closed pool has the page's width. */
  private measureTitles(p: Process): void {
    const lanes = new Set(p.lanes.flatMap((l) => l.path));
    for (const lane of lanes) this.measure(lane, M.bandText);
    if (p.owner) this.measure(p.owner, isClosed(p) ? Infinity : M.bandText);
  }

  private measure(e: BpmnContainer, max: number): void {
    if (e.label) this.titles.set(e, this.m.label(e, max));
  }

  /** How long a closed pool has to be for its title, which runs along the page's width. */
  private across(owner: BpmnContainer): number {
    const title = this.titles.get(owner);
    return title && this.m.flat ? title.width + 2 * M.framePad : 0;
  }

  /** Puts a participant at `top`, and returns where it ends. */
  stack(process: Process, bands: readonly Band[], top: number): number {
    const { owner } = process;
    if (owner && isClosed(process)) return this.closed(owner, top);
    const holders = holdersOf(owner, bands);
    const tops = this.thicknesses(holders, bands).reduce(
      (sums, h) => [...sums, sums.at(-1)! + h],
      [top]
    );
    for (const h of holders)
      this.sheet.frames.push(this.frame(h, tops[h.first]!, tops[h.last + 1]!));
    bands.forEach((b, i) => {
      const spare = tops[i + 1]! - tops[i]! - b.height;
      b.emit(this.sheet, this.start, tops[i]! + spare / 2);
    });
    return tops.at(-1)!;
  }

  /** How thick each band is: for what is in it, and for the titles of all that hold it. */
  private thicknesses(holders: readonly Holder[], bands: readonly Band[]): number[] {
    const pad = holders.length > 0 ? 2 * M.lanePad : 0;
    const least = holders.length > 0 ? M.laneMin : 0;
    const out = bands.map((b) => Math.max(b.height + pad, least));
    // The innermost first: what makes a lane thicker counts for the pool too.
    for (const { element, first, last } of [...holders].reverse()) {
      const title = this.titles.get(element);
      const now = out.slice(first, last + 1).reduce((a, b) => a + b, 0);
      const short = title ? title.width + TITLE_ROOM - now : 0;
      if (short > 0) for (let i = first; i <= last; i++) out[i]! += short / (last - first + 1);
    }
    return out;
  }

  private frame({ element, depth }: Holder, top: number, bottom: number): Frame {
    const x = depth * this.band;
    const rect = { x, y: top, width: this.end - x, height: bottom - top };
    const band = { ...rect, width: this.band };
    const label = this.titles.get(element);
    if (!label) return { element, rect, band };
    const at = { x: x + this.band / 2, y: (top + bottom) / 2 };
    return { element, rect, band, title: { label, ...at, turned: this.m.flat } };
  }

  /** A pool that shows no process: its title in the middle, along the page's width in LR. */
  private closed(element: BpmnContainer, top: number): number {
    const rect = { x: 0, y: top, width: this.end, height: M.closedPool };
    const label = this.titles.get(element);
    const at = { x: this.end / 2, y: top + M.closedPool / 2 };
    const title = label ? { title: { label, ...at, turned: !this.m.flat } } : {};
    this.sheet.frames.push({ element, rect, band: rect, ...title });
    return top + M.closedPool;
  }
}
