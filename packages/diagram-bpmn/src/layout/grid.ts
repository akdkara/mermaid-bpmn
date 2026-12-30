/**
 * The grid routes run on: lines past each side of every box, and through its middle and its
 * ports. A point knows whether it is in a box and the innermost zone round it, so a route can be
 * kept out of both. Every box has a line through it, so no step between two points jumps over one.
 */
import type { Point } from '@mermaid-js/core/layout';
import type { Rect } from '@mermaid-js/shared/layout';
import { M } from './metrics.ts';
import type { Obstacles } from './obstacles.ts';
import { grown } from './titles.ts';

/** How near a box or a border a line seems to touch it. */
const NEAR = 7;

/** Lines closer together than this are one. */
const MERGE = 0.75;

/** The points a grid may have: about 80 MB with what the search keeps for each. */
const MAX_POINTS = 1_000_000;

function lines(values: number[]): Float64Array {
  values.sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of values) if (out.length === 0 || v - out.at(-1)! > MERGE) out.push(v);
  return Float64Array.from(out);
}

/** The index of the value in `list`, which is in order, that is nearest to `v`. */
function nearest(list: Float64Array, v: number): number {
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]! < v) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && v - list[lo - 1]! <= list[lo]! - v ? lo - 1 : lo;
}

/**
 * The lines a side of `size` from `from` gives, the outer ones `clear` past its ends. A `fine`
 * one has a second track past each end, for a route beside another, and the ports at its quarters.
 */
function linesOf(from: number, size: number, clear: number, fine: boolean): number[] {
  const near = [from - clear, from, from + size / 2, from + size, from + size + clear];
  if (!fine) return near;
  const quarters = [from + size / 4, from + (3 * size) / 4];
  return [...near, ...quarters, from - 2 * M.clear, from + size + 2 * M.clear];
}

function axes({ boxes, zones, labels }: Obstacles, fine: boolean): [Float64Array, Float64Array] {
  const all = [...boxes, ...zones];
  const text = fine ? labels : [];
  const xs = all.flatMap((r) => linesOf(r.x, r.width, M.clearAhead, fine));
  const ys = all.flatMap((r) => linesOf(r.y, r.height, M.clear, fine));
  xs.push(...text.map((r) => r.x + r.width / 2));
  ys.push(...text.map((r) => r.y + r.height / 2));
  return [lines(xs), lines(ys)];
}

export class Grid {
  /** 1 where a point is in a box. */
  readonly box: Uint8Array;
  /** 1 where a point is so near a border that a line along it seems to touch it; 2 near a box. */
  readonly near: Uint8Array;
  /** The number of the innermost zone round a point (`Obstacles.zoneOf`), or 0. */
  readonly zone: Int32Array;
  /** 1 where a label is. */
  readonly text: Uint8Array;
  /** 1 + the last route that runs through a point along x, and along y. */
  readonly alongX: Int32Array;
  readonly alongY: Int32Array;

  private constructor(
    readonly xs: Float64Array,
    readonly ys: Float64Array,
    { boxes, borders, zones, labels }: Obstacles
  ) {
    const n = xs.length * ys.length;
    this.box = new Uint8Array(n);
    this.near = new Uint8Array(n);
    this.zone = new Int32Array(n);
    this.text = new Uint8Array(n);
    this.alongX = new Int32Array(n);
    this.alongY = new Int32Array(n);
    zones.forEach((r, i) => this.fill(this.zone, r, i + 1));
    for (const r of boxes) this.fill(this.box, r, 1);
    for (const r of borders) this.fill(this.near, grown(r, NEAR), 1);
    for (const r of boxes) this.fill(this.near, grown(r, NEAR), 2);
    for (const r of labels) this.fill(this.text, r, 1);
  }

  /** The grid of `o`; a coarser one when that has too many points; undefined when both have. */
  static of(o: Obstacles): Grid | undefined {
    for (const fine of [true, false]) {
      const [xs, ys] = axes(o, fine);
      if (xs.length * ys.length <= MAX_POINTS) return new Grid(xs, ys, o);
    }
    return undefined;
  }

  /** The number of the point nearest to `p`. */
  at({ x, y }: Point): number {
    return nearest(this.ys, y) * this.xs.length + nearest(this.xs, x);
  }

  point(n: number): Point {
    const width = this.xs.length;
    return { x: this.xs[n % width]!, y: this.ys[Math.floor(n / width)]! };
  }

  private fill(of: Uint8Array | Int32Array, r: Rect, value: number): void {
    const { xs, ys } = this;
    const x0 = nearest(xs, r.x);
    const x1 = nearest(xs, r.x + r.width);
    const y1 = nearest(ys, r.y + r.height);
    for (let y = nearest(ys, r.y); y <= y1; y++)
      of.fill(value, y * xs.length + x0, y * xs.length + x1 + 1);
  }

  /** Records route number `index`, so that later ones see it. */
  mark(points: readonly Point[], index: number): void {
    const width = this.xs.length;
    for (let i = 1; i < points.length; i++) {
      const a = this.at(points[i - 1]!);
      const b = this.at(points[i]!);
      const flat = Math.floor(a / width) === Math.floor(b / width);
      const along = flat ? this.alongX : this.alongY;
      for (let p = Math.min(a, b); p <= Math.max(a, b); p += flat ? 1 : width) along[p] = index + 1;
    }
  }
}
