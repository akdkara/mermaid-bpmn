/** The conversations between pools: each row goes in the gap after the first pool it joins. */
import type { Size } from '@mermaid-js/core/layout';
import type { BpmnElement, BpmnFlow } from '../model.ts';
import { boxAt, type Measure, type SymbolSize } from './measure.ts';
import { M } from './metrics.ts';
import type { Tree } from './tree.ts';
import type { Sheet } from './types.ts';

export interface ConversationItem extends SymbolSize {
  readonly element: BpmnElement;
  /** What it takes along the flow, its label on both sides counted so that it stays in the middle. */
  readonly width: number;
}

/** One row, laid out as wide as the pools. */
export class ConversationRow {
  readonly width: number;
  readonly height: number;

  constructor(
    private readonly items: readonly ConversationItem[],
    private readonly m: Measure
  ) {
    this.width = items.reduce((sum, i) => sum + i.width, 0);
    this.height = Math.max(...items.map((i) => i.size.height));
  }

  emit(sheet: Sheet, start: number, end: number, y: number): void {
    const step = (end - start - this.width) / this.items.length;
    let x = start;
    for (const { element, size, beside, width } of this.items) {
      const middle = x + (width + step) / 2;
      const rect = boxAt(size, middle, y + this.height / 2);
      // The links leave across the flow, so the label is beside the symbol along it.
      const label = beside && {
        label: beside,
        x: rect.x + size.width + M.labelGap + this.textSize(beside).width / 2,
        y: y + this.height / 2,
      };
      sheet.shapes.push({ element, rect, ...(label && { label }) });
      x += width + step;
    }
  }

  private textSize(label: Size): Size {
    return this.m.turn(label);
  }
}

/** The index of the first pool a conversation joins, or the last pool's. */
function firstPool(id: string, flows: readonly BpmnFlow[], pools: ReadonlyMap<string, number>) {
  let first = Infinity;
  for (const { source, target } of flows)
    if (source === id || target === id)
      first = Math.min(first, pools.get(source === id ? target : source) ?? Infinity);
  return Number.isFinite(first) ? first : Math.max(0, pools.size - 1);
}

/** The rows, by the index of the participant each comes after. */
export function conversationRows(
  { participants, conversations }: Tree,
  flows: readonly BpmnFlow[],
  m: Measure
): Map<number, ConversationRow> {
  const pools = new Map(participants.map((p, i) => [p.owner?.id ?? '', i] as const));
  const links = flows.filter((f) => f.kind === 'conversation-link');
  const items = new Map<number, ConversationItem[]>();
  for (const element of conversations) {
    const symbol = m.symbol(element);
    const text = symbol.beside ? m.turn(symbol.beside).width + M.labelGap : 0;
    const item = { ...symbol, element, width: symbol.size.width + 2 * text + M.rank };
    const after = firstPool(element.id, links, pools);
    items.set(after, [...(items.get(after) ?? []), item]);
  }
  return new Map([...items].map(([after, row]) => [after, new ConversationRow(row, m)] as const));
}
