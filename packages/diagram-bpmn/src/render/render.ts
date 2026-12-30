/** Draws a laid-out BPMN diagram through the `SvgWriter` (DESIGN §7). */
import type { SvgWriter } from '@mermaid-js/core/svg';
import { arrowheads } from '@mermaid-js/shared/svg/arrowheads';
import { openSvgRoot, titledViewBox } from '@mermaid-js/shared/svg/document';
import { M } from '../layout/metrics.ts';
import type { BpmnLayout } from '../layout/types.ts';
import type { BpmnModel } from '../model.ts';
import { drawFlow } from './flows.ts';
import { drawFrame } from './frames.ts';
import { paints, type BpmnRenderContext, type Pen } from './paint.ts';
import { drawShape } from './shapes.ts';

export type { BpmnRenderContext } from './paint.ts';

/** Writes the whole `<svg>` document. */
export function renderBpmn(
  model: BpmnModel,
  layout: BpmnLayout,
  ctx: BpmnRenderContext,
  w: SvgWriter
): void {
  // Read the colours before the root is opened, so the root declares them.
  const pen: Pen = { w, c: paints(ctx), heads: arrowheads(ctx.theme) };
  const font = ctx.theme.font();
  openSvgRoot(w, ctx, {
    name: 'bpmn',
    viewBox: titledViewBox(layout, layout.title, M.padding),
    maxWidth: ctx.config.bpmn?.useMaxWidth !== false,
    title: model.accTitle,
    desc: model.accDescr,
    attrs: { 'font-family': font, 'font-size': M.fontSize },
  });
  const { title } = layout;
  if (title)
    w.label(title.label, title.x, title.y, {
      class: 'bpmn-title',
      fill: pen.c.lineText,
      'font-size': M.titleSize,
    });
  // A group is a border over what it holds; every other frame is behind it.
  const groups = layout.frames.filter((f) => f.element.type === 'group');
  for (const f of layout.frames) if (f.element.type !== 'group') drawFrame(pen, f);
  for (const f of groups) drawFrame(pen, f);
  for (const l of layout.lines) drawFlow(pen, l);
  for (const s of layout.shapes) drawShape(pen, s);
  w.close();
}
