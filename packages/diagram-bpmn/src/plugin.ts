import type { DiagramParseContext, DiagramPlugin, RenderContext } from '@mermaid-js/core';
import { resolveLimits } from '@mermaid-js/core/limits';
import type { SvgWriter } from '@mermaid-js/core/svg';
import { bpmnConfigDefaults } from './generated/config-defaults.ts';
import { labelText } from './layout/measure.ts';
import { layoutBpmn, type BpmnLayout } from './layout/layout.ts';
import type { BpmnModel } from './model.ts';
import { detectBpmn, parseBpmn, type BpmnParseResult } from './parser/index.ts';
import { renderBpmn } from './render/render.ts';
import { theme } from './theme/table.ts';

/**
 * The BPMN plugin (spec #9252). Its layout is its own (`layout/layout.ts`), since where a pool and a
 * boundary event stand means something that no graph engine knows. `configDefaults` are the `bpmn`
 * section's generated defaults, and the registry loads the plugin from the package's manifest.
 */
export const bpmn = {
  id: 'bpmn',
  formats: ['svg'] as const,
  layoutKind: 'custom' as const,
  detector: (text: string): boolean => detectBpmn(text),
  parse: (text: string, ctx: DiagramParseContext): BpmnParseResult => {
    const { maxNodes, maxEdges, maxDepth } = ctx.limits ?? resolveLimits(ctx.config);
    return parseBpmn(text, { preprocessed: ctx.preprocessed, maxNodes, maxEdges, maxDepth });
  },
  theme,
  configDefaults: bpmnConfigDefaults as Readonly<Record<string, unknown>>,
  labels: (model: BpmnModel): readonly string[] =>
    [...model.elements.map(labelText), ...model.flows.map((f) => f.label)].filter(Boolean),
  layout: (model: BpmnModel, ctx: RenderContext): BpmnLayout => layoutBpmn(model, ctx),
  render: (model: BpmnModel, layout: BpmnLayout, ctx: RenderContext, w: SvgWriter): void =>
    renderBpmn(model, layout, ctx, w),
} satisfies DiagramPlugin<BpmnModel, BpmnLayout>;
