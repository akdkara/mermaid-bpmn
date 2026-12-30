/**
 * The cheapest route between two sets of ports on the {@link Grid}: A* over states, a state being
 * a point and the way the route runs there. A route pays for its length, for each bend, for
 * crossing another, for running along one or along a box, for running over a label and for a bend so near an end
 * that what is drawn there leaves no line to see.
 */
import type { Point } from '@mermaid-js/core/layout';
import type { Grid } from './grid.ts';
import { Heap } from './heap.ts';
import { M } from './metrics.ts';

/** The way a route runs: along the flow, against it, or across it. A way `^ 1` is its opposite. */
export type Heading = 0 | 1 | 2 | 3;
export const AHEAD: Heading = 0;
export const BACK: Heading = 1;
export const AFTER: Heading = 2;
export const BEFORE: Heading = 3;

/** Where a route may leave or enter: a point, the way it runs there, and what that costs. */
export interface Port extends Point {
  readonly heading: Heading;
  readonly cost: number;
}

export interface Search {
  readonly from: readonly Port[];
  readonly to: readonly Port[];
  /** The zones (`Grid.zone`) the route may run through. */
  readonly zones: ReadonlySet<number>;
  /** 1 + the routes that share an end with this one, which it may join. */
  readonly friends: ReadonlySet<number>;
}

const BEND = 32;
const CROSS = 18;
/** For each px along another route. */
const OVERLAP = 4;
/** For each px so near a box or a border (`Grid.near`). */
const NEAR = 3;
const TEXT = 60;
/** For a bend right at an end; less the further from it, up to `M.clearAhead`. */
const TIGHT = 120;

/** On the heap in place of a state: the end is reached, its port's cost counted. */
const DONE = -2;

export class RouteFinder {
  private readonly width: number;
  /** By state: the least cost found, the state before it, and the searches that wrote them. */
  private readonly cost: Float64Array;
  private readonly before: Int32Array;
  private readonly seen: Int32Array;
  private readonly closed: Int32Array;
  private run = 0;
  /** By state: what a bend into it or out of it costs, for being near an end. */
  private readonly tight = new Map<number, number>();

  constructor(
    private readonly g: Grid,
    /** How many more states all searches together may look at. */
    private work: number
  ) {
    this.width = g.xs.length;
    const states = g.zone.length * 4;
    this.cost = new Float64Array(states);
    this.before = new Int32Array(states);
    this.seen = new Int32Array(states);
    this.closed = new Int32Array(states);
  }

  /** The corners and ends of the cheapest route; undefined when there is none or no work left. */
  find(s: Search): Point[] | undefined {
    this.run++;
    const heap = new Heap();
    const goals = this.states(s.to);
    this.tight.clear();
    for (const p of s.from) this.tighten(p, p.heading);
    for (const p of s.to) this.tighten(p, p.heading ^ 1);
    for (const [state, cost] of this.states(s.from)) this.reach(state, cost, -1, s, heap);
    let last = -1;
    let least = Infinity;
    for (let state = heap.pop(); state !== undefined && state !== DONE; state = heap.pop()) {
      if (this.closed[state] === this.run) continue;
      this.closed[state] = this.run;
      if (--this.work < 0) return undefined;
      const end = this.cost[state]! + (goals.get(state) ?? Infinity);
      if (end < least) {
        least = end;
        last = state;
        heap.push(end, DONE);
      }
      this.steps(state, s, goals, heap);
    }
    return last < 0 ? undefined : this.path(last);
  }

  /** The states of `ports`, each with its cost. */
  private states(ports: readonly Port[]): Map<number, number> {
    const out = new Map<number, number>();
    for (const p of ports) {
      const state = this.g.at(p) * 4 + p.heading;
      out.set(state, Math.min(out.get(state) ?? Infinity, p.cost));
    }
    return out;
  }

  /** Prices the bends in and out of a port's own line, from the port on that `way`. */
  private tighten(port: Port, way: number): void {
    const from = this.g.at(port);
    for (let at = from; at >= 0; at = this.beside(at, way)) {
      const left = M.clearAhead - this.length(from, at);
      if (left <= 1) return;
      this.tight.set(at * 4 + port.heading, (TIGHT * left) / M.clearAhead);
    }
  }

  private reach(state: number, cost: number, before: number, s: Search, heap: Heap): void {
    if (this.seen[state] === this.run && this.cost[state]! <= cost) return;
    this.seen[state] = this.run;
    this.cost[state] = cost;
    this.before[state] = before;
    heap.push(cost + this.toGo(state >> 2, s.to), state);
  }

  /** The least a route still pays from a point: the way to the nearest port. */
  private toGo(point: number, to: readonly Port[]): number {
    const x = this.g.xs[point % this.width]!;
    const y = this.g.ys[Math.floor(point / this.width)]!;
    let least = Infinity;
    for (const p of to) least = Math.min(least, Math.abs(p.x - x) + Math.abs(p.y - y));
    return least;
  }

  /** On from `state` to each point beside it but the one it came from. */
  private steps(state: number, s: Search, goals: ReadonlyMap<number, number>, heap: Heap): void {
    const point = state >> 2;
    const heading = state & 3;
    for (let h = 0; h < 4; h++) {
      if (h === (heading ^ 1)) continue;
      const next = this.beside(point, h);
      if (next < 0) continue;
      const state2 = next * 4 + h;
      // A goal is on the border of its box: only a route that ends there may touch it.
      if (!goals.has(state2) && this.blocked(next, s)) continue;
      const bend = h === heading ? 0 : BEND + this.tightAt(state) + this.tightAt(point * 4 + h);
      this.reach(state2, this.cost[state]! + bend + this.price(point, next, h, s), state, s, heap);
    }
  }

  /** The point beside `point` that way, or -1 past the grid's edge. */
  private beside(point: number, h: number): number {
    const { width } = this;
    const x = point % width;
    if (h === AHEAD) return x + 1 < width ? point + 1 : -1;
    if (h === BACK) return x > 0 ? point - 1 : -1;
    if (h === AFTER) return point + width < this.g.zone.length ? point + width : -1;
    return point - width;
  }

  private blocked(point: number, { zones }: Search): boolean {
    return this.g.box[point] === 1 || !zones.has(this.g.zone[point]!);
  }

  private tightAt(state: number): number {
    return this.tight.get(state) ?? 0;
  }

  /** From point `a` to point `b`, which are on one line. */
  private length(a: number, b: number): number {
    const { xs, ys } = this.g;
    const { width } = this;
    const dx = xs[b % width]! - xs[a % width]!;
    const dy = ys[Math.floor(b / width)]! - ys[Math.floor(a / width)]!;
    return Math.abs(dx) + Math.abs(dy);
  }

  /** What the step from `a` to `b` costs. */
  private price(a: number, b: number, h: number, { friends }: Search): number {
    const { g } = this;
    const flat = h === AHEAD || h === BACK;
    const length = this.length(a, b);
    const same = flat ? g.alongX : g.alongY;
    const crossed = (flat ? g.alongY : g.alongX)[b]!;
    const beside = same[b]!;
    let pay = length + TEXT * g.text[b]! + NEAR * length * Math.min(g.near[a]!, g.near[b]!);
    if (beside !== 0 && beside === same[a] && !friends.has(beside)) pay += OVERLAP * length + CROSS;
    if (crossed !== 0 && !friends.has(crossed)) pay += CROSS;
    return pay;
  }

  private path(last: number): Point[] {
    const points: Point[] = [];
    for (let state = last; state >= 0; state = this.before[state]!)
      points.push(this.g.point(state >> 2));
    return corners(points.reverse());
  }
}

/** `points` without those a straight line runs through. */
export function corners(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const a = out.at(-2);
    const b = out.at(-1);
    if (b?.x === p.x && b.y === p.y) continue;
    if (a && b && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) out.pop();
    out.push(p);
  }
  return out;
}
