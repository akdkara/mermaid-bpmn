/**
 * Which column each unit goes in. A sequence flow goes at least one column on; a message goes to
 * the same column or a later one, so that two pools line up where they talk. A flow that would
 * close a loop is left out, sequence flows first, and drawn back.
 */
export interface LayerEdge {
  readonly from: string;
  readonly to: string;
  /** The least number of columns it goes on. */
  readonly span: 0 | 1;
}

/** The edges in `edges` without those that lead back, found from the first ids on. */
function forward(ids: readonly string[], edges: readonly LayerEdge[]): LayerEdge[] {
  const out = new Map<string, LayerEdge[]>(ids.map((id) => [id, []]));
  const into = new Set<string>();
  for (const e of edges) {
    if (e.from === e.to) continue;
    out.get(e.from)?.push(e);
    into.add(e.to);
  }
  const kept: LayerEdge[] = [];
  const state = new Map<string, 'open' | 'done'>();
  const visit = (root: string): void => {
    if (state.has(root)) return;
    state.set(root, 'open');
    const stack = [{ id: root, next: 0 }];
    while (stack.length > 0) {
      const top = stack.at(-1)!;
      const e = out.get(top.id)![top.next++];
      if (!e) {
        state.set(top.id, 'done');
        stack.pop();
      } else if (state.get(e.to) !== 'open') {
        kept.push(e);
        if (!state.has(e.to)) {
          state.set(e.to, 'open');
          stack.push({ id: e.to, next: 0 });
        }
      }
    }
  };
  for (const id of ids) if (!into.has(id)) visit(id);
  for (const id of ids) visit(id);
  return kept;
}

type Outgoing = Map<string, LayerEdge[]>;

function reaches(out: Outgoing, from: string, to: string): boolean {
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (id === to) return true;
    for (const e of out.get(id) ?? [])
      if (!seen.has(e.to)) {
        seen.add(e.to);
        stack.push(e.to);
      }
  }
  return false;
}

/** The ids in an order where every edge leads on. */
function ordered(ids: readonly string[], out: Outgoing): string[] {
  const left = new Map<string, number>(ids.map((id) => [id, 0]));
  for (const list of out.values()) for (const e of list) left.set(e.to, left.get(e.to)! + 1);
  const ready = ids.filter((id) => left.get(id) === 0);
  // `ready` grows while it is read.
  for (const id of ready)
    for (const e of out.get(id) ?? []) {
      const n = left.get(e.to)! - 1;
      left.set(e.to, n);
      if (n === 0) ready.push(e.to);
    }
  return ready;
}

/** The column of each id, from 0. */
export function layers(ids: readonly string[], edges: readonly LayerEdge[]): Map<string, number> {
  const out: Outgoing = new Map(ids.map((id) => [id, []]));
  const known = edges.filter((e) => out.has(e.from) && out.has(e.to));
  for (const e of forward(
    ids,
    known.filter((x) => x.span === 1)
  ))
    out.get(e.from)!.push(e);
  for (const e of known)
    if (e.span === 0 && e.from !== e.to && !reaches(out, e.to, e.from)) out.get(e.from)!.push(e);
  const order = ordered(ids, out);
  const column = new Map<string, number>(ids.map((id) => [id, 0]));
  const entered = new Set<string>();
  for (const id of order)
    for (const e of out.get(id)!) {
      entered.add(e.to);
      column.set(e.to, Math.max(column.get(e.to)!, column.get(id)! + e.span));
    }
  // A unit nothing leads to stands just before what it leads to.
  for (const id of [...order].reverse()) {
    const next = out.get(id)!;
    if (entered.has(id) || next.length === 0) continue;
    column.set(id, Math.min(...next.map((e) => column.get(e.to)! - e.span)));
  }
  return column;
}
