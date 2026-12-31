import { seededRandom } from '@mermaid-js/shared/random';

/** BPMN text made at random from a seed, all of it valid: pools, lanes, groups, sub-processes, loops back. */

class Maker {
  readonly lines: string[] = [];
  /** The steps of each process, which flows may join. */
  private readonly processes: string[][] = [];
  private readonly boundaries: { readonly id: string; readonly steps: readonly string[] }[] = [];
  private count = 0;

  constructor(private readonly next: () => number) {}

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }

  private upTo(n: number): number {
    return Math.floor(this.next() * (n + 1));
  }

  steps(indent: string, steps: string[], count: number, depth: number): void {
    for (let i = 0; i < count; i++) {
      const id = `x${this.count++}`;
      const kind = this.next();
      if (kind < 0.5) this.task(indent, id, steps);
      else if (kind < 0.75)
        this.lines.push(`${indent}${this.pick(['xor', 'and', 'or'])} ${id} "Ok?"`);
      else if (kind < 0.88 && depth < 2) this.subprocess(indent, id, depth);
      else this.lines.push(`${indent}throw ${id} "Mark"`);
      steps.push(id);
    }
  }

  private subprocess(indent: string, id: string, depth: number): void {
    this.lines.push(`${indent}subprocess ${id} "Part ${id}"`);
    const inner: string[] = [];
    const lanes = this.next() < 0.4 ? 1 + this.upTo(1) : 0;
    if (lanes === 0) this.steps(`${indent}  `, inner, 2 + this.upTo(2), depth + 1);
    for (let l = 0; l < lanes; l++) {
      this.lines.push(`${indent}  lane ${id}l${l} "Role ${l}"`);
      this.steps(`${indent}    `, inner, 1 + this.upTo(2), depth + 1);
    }
    this.processes.push(inner);
  }

  private task(indent: string, id: string, steps: readonly string[]): void {
    const label = this.next() < 0.3 ? 'A step with a longer name' : 'Step';
    this.lines.push(`${indent}task ${id} "${label}"${this.next() < 0.2 ? ' loop' : ''}`);
    if (this.next() > 0.25) return;
    const boundary = `x${this.count++}`;
    this.lines.push(`${indent}  boundary timer ${boundary} "Late"`);
    this.boundaries.push({ id: boundary, steps });
  }

  pool(id: string): void {
    const steps: string[] = [];
    this.lines.push(`pool ${id} "Pool ${id}"`);
    const lanes = this.upTo(3);
    if (lanes === 0) this.steps('  ', steps, 2 + this.upTo(5), 0);
    for (let i = 0; i < lanes; i++) {
      this.lines.push(`  lane ${id}l${i} "Lane ${i}"`);
      if (this.next() < 0.3) {
        this.lines.push(`    group ${id}g${i} "Group"`);
        this.steps('      ', steps, 1 + this.upTo(2), 1);
      }
      this.steps('    ', steps, this.upTo(5), 0);
    }
    this.processes.push(steps);
  }

  flows(pools: number): void {
    for (const steps of this.processes)
      for (let i = 1; i < steps.length; i++) {
        const from = Math.max(0, i - 1 - Math.floor(this.next() * this.next() * 4));
        if (this.next() < 0.85) this.lines.push(`${steps[from]} -- ok --> ${steps[i]}`);
        if (this.next() < 0.12) this.lines.push(`${steps[i]} --> ${this.pick(steps.slice(0, i))}`);
      }
    for (const { id, steps } of this.boundaries) this.lines.push(`${id} --> ${this.pick(steps)}`);
    for (let i = 1; i < pools; i++) this.lines.push(`p0 -. note .-> p${i}`);
  }
}

export function randomModel(seed: number): string {
  const next = seededRandom(seed);
  const maker = new Maker(next);
  const direction = ['LR', 'RL', 'TB', 'BT'][seed % 4];
  const pools = 1 + Math.floor(next() * 3);
  for (let i = 0; i < pools; i++) maker.pool(`p${i}`);
  maker.flows(pools);
  return [`bpmn ${direction}`, ...maker.lines].join('\n');
}
