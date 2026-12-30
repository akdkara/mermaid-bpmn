/**
 * BPMN's theme table (`DiagramPlugin.theme`, D331). BPMN gives a meaning to line styles and to
 * filled glyphs but none to colour, so every variable is one of the theme's own node, cluster and
 * line colours. Text is picked against what is behind it.
 */
import type { DiagramThemeTable } from '@mermaid-js/core/theme';
import { THEME_VARIABLE_TABLE } from './generated/variables.ts';

export const theme: DiagramThemeTable = {
  vars: THEME_VARIABLE_TABLE,
  rules: {
    light: {
      bpmnElementBkg: 'mainBkg',
      bpmnElementBorder: 'nodeBorder',
      bpmnTextColor:
        'contrast(bpmnElementBkg, nodeTextColor, contrast(bpmnElementBkg, #000000, #ffffff))',
      bpmnPoolBkg: 'background',
      bpmnPoolBorder: 'lineColor',
      bpmnPoolTitleBkg: 'mainBkg',
      bpmnPoolTextColor:
        'contrast(bpmnPoolTitleBkg, textColor, contrast(bpmnPoolTitleBkg, #000000, #ffffff))',
      bpmnArtifactBkg: 'background',
      bpmnArtifactBorder: 'lineColor',
      bpmnFlowColor: 'lineColor',
      bpmnFlowTextColor:
        'contrast(bpmnPoolBkg, textColor, contrast(bpmnPoolBkg, #000000, #ffffff))',
    },
  },
};
