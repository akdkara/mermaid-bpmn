/** The colours of one render, read once, before the root declares them. */
import type { Arrowheads } from '@mermaid-js/shared/svg/arrowheads';
import type { RenderContext } from '@mermaid-js/core';
import { checkStyle } from '@mermaid-js/core/svg';
import type { Attrs, Paint, SvgWriter } from '@mermaid-js/core/svg';

/** What the renderer reads from the render context. */
export type BpmnRenderContext = Pick<RenderContext, 'theme' | 'config' | 'idPrefix' | 'version'>;

/** The colours, by what they paint. */
export interface Paints {
  readonly fill: Paint;
  readonly stroke: Paint;
  readonly text: Paint;
  readonly poolFill: Paint;
  readonly poolStroke: Paint;
  readonly bandFill: Paint;
  readonly bandText: Paint;
  readonly artifactFill: Paint;
  readonly artifactStroke: Paint;
  readonly line: Paint;
  readonly lineText: Paint;
}

export function paints(ctx: BpmnRenderContext): Paints {
  const { theme } = ctx;
  return {
    fill: theme.color('bpmnElementBkg'),
    stroke: theme.color('bpmnElementBorder'),
    text: theme.color('bpmnTextColor'),
    poolFill: theme.color('bpmnPoolBkg'),
    poolStroke: theme.color('bpmnPoolBorder'),
    bandFill: theme.color('bpmnPoolTitleBkg'),
    bandText: theme.color('bpmnPoolTextColor'),
    artifactFill: theme.color('bpmnArtifactBkg'),
    artifactStroke: theme.color('bpmnArtifactBorder'),
    line: theme.color('bpmnFlowColor'),
    lineText: theme.color('bpmnFlowTextColor'),
  };
}

/** What every drawing function takes. */
export interface Pen {
  readonly w: SvgWriter;
  readonly c: Paints;
  /** The arrowheads of the theme, which sequence flows end in as every diagram's lines do. */
  readonly heads: Arrowheads;
}

const dashed = (pattern: string): Attrs['stroke-dasharray'] =>
  checkStyle([`stroke-dasharray:${pattern}`]).shape['stroke-dasharray'];

/** The line styles BPMN gives a meaning to. */
export const DASH = {
  /** A message flow. */
  message: /* @__PURE__ */ dashed('7 4'),
  /** An association, and the border of an event sub-process. */
  dotted: /* @__PURE__ */ dashed('1.5 3.5'),
  /** A non-interrupting event. */
  goesOn: /* @__PURE__ */ dashed('5 3'),
  /** A group: dash, dot. */
  group: /* @__PURE__ */ dashed('9 4 2 4'),
} as const;
