/** Measures labels and symbols, and gives their sizes in flow coordinates (`types.ts`). */
import type { RenderContext } from '@mermaid-js/core';
import type { Dir, Point, Size } from '@mermaid-js/core/layout';
import { layoutLabel, type FontKey, type MeasuredLabel } from '@mermaid-js/core/text';
import { readLabel } from '@mermaid-js/core/text/markdown-warning';
import { sideways, type Rect } from '@mermaid-js/shared/layout';
import type { BpmnActivity, BpmnElement } from '../model.ts';
import { isSubprocess } from '../parser/structure.ts';
import { M } from './metrics.ts';
import type { CentredLabel } from './types.ts';

/** What the layout reads from the render context. */
export type BpmnLayoutContext = Pick<
  RenderContext,
  'measurer' | 'theme' | 'config' | 'inline' | 'warn' | 'limits'
>;

/** What a label is read from: an element or a flow. */
export interface Labelled {
  readonly label: string;
  readonly markdown?: true;
  readonly state?: string;
}

/** A symbol's size, and its label: `inside` it or `beside` it. */
export interface SymbolSize {
  readonly size: Size;
  readonly inside?: MeasuredLabel;
  readonly beside?: MeasuredLabel;
}

/** The text of a label: the element's own, and under it the state of a data object. */
export function labelText({ label, state }: Labelled): string {
  return state ? `${label}\n[${state}]`.trim() : label;
}

/** The box of `size` round a point. */
export const boxAt = (size: Size, x = 0, y = 0): Rect => ({
  x: x - size.width / 2,
  y: y - size.height / 2,
  width: size.width,
  height: size.height,
});

/** The box that two points are the corners of. */
export const boxBetween = (a: Point, b: Point): Rect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});

export class Measure {
  /** Whether the flow runs along the page's width, so that a text's width runs along it too. */
  readonly flat: boolean;
  private readonly family: string;

  constructor(
    readonly dir: Dir,
    private readonly ctx: BpmnLayoutContext
  ) {
    this.flat = sideways(dir);
    this.family = ctx.theme.value('fontFamily');
  }

  /** The label of an element or a flow, wrapped at `max`. */
  label(of: Labelled, max: number, size: number = M.fontSize): MeasuredLabel {
    const { ctx } = this;
    const font: FontKey = { family: this.family, size, weight: 400 };
    const source = readLabel(labelText(of), of.markdown && { markdown: true }, ctx);
    const inline = ctx.inline ? { inline: ctx.inline } : {};
    return layoutLabel(source.text, font, max, ctx.measurer, { ...source, ...inline });
  }

  /** A size on the page in flow coordinates, or the other way round. */
  turn({ width, height }: Size): Size {
    return this.flat ? { width, height } : { width: height, height: width };
  }

  /** The box a placed label takes. */
  labelBox({ label, x, y, turned }: CentredLabel): Rect {
    const { width, height } = label;
    return boxAt(this.turn(turned ? { width: height, height: width } : { width, height }), x, y);
  }

  /** The symbol of `e`; a sub-process is measured closed. */
  symbol(e: BpmnElement): SymbolSize {
    if (e.kind === 'activity') return this.activity(e);
    if (e.type === 'note') {
      const inside = this.label(e, M.noteText, M.smallFont);
      const size = { width: inside.width + 2 * M.notePad, height: inside.height + 2 * M.notePad };
      return { size: this.turn(size), inside };
    }
    const size = this.turn(symbolSize(e));
    return labelText(e) === ''
      ? { size }
      : { size, beside: this.label(e, M.outerLabel, M.smallFont) };
  }

  private activity(e: BpmnActivity): SymbolSize {
    const inside = this.label(e, M.taskText);
    const markers = e.modifiers.length > 0 || isSubprocess(e) ? M.markerRow : 0;
    // The text is in the middle, so what is over it and what is under it get the same room.
    const row = Math.max(M.taskPad, e.task ? M.iconRow : 0, markers);
    const size = {
      width: Math.max(M.taskWidth, inside.width + 2 * M.taskPad),
      height: Math.max(M.taskHeight, inside.height + 2 * row),
    };
    return { size: this.turn(size), inside };
  }
}

/** The size on the page of a symbol that no text is in. */
function symbolSize(e: BpmnElement): Size {
  if (e.kind === 'event') return { width: M.event, height: M.event };
  if (e.kind === 'gateway') return { width: M.gateway, height: M.gateway };
  if (e.kind === 'conversation') return M.conversation;
  return e.type === 'data-store' ? M.store : M.data;
}
