import type { DiagramThemeVarDef } from '@mermaid-js/core/theme';

/** `usedBy` of every row: BPMN reads them all. */
const BPMN: readonly string[] = ['bpmn'];

/** BPMN's theme variables. The rules are on the table (`table.ts`). */
export const THEME_VARIABLES: Readonly<Record<string, DiagramThemeVarDef>> = {
  // Events, activities and gateways.
  bpmnElementBkg: { alias: 'bpa', kind: 'color', usedBy: BPMN },
  bpmnElementBorder: { alias: 'bpb', kind: 'color', usedBy: BPMN },
  bpmnTextColor: { alias: 'bpc', kind: 'color', usedBy: BPMN },
  // Pools, lanes and the inside of an open sub-process.
  bpmnPoolBkg: { alias: 'bpd', kind: 'color', usedBy: BPMN },
  bpmnPoolBorder: { alias: 'bpe', kind: 'color', usedBy: BPMN },
  bpmnPoolTitleBkg: { alias: 'bpf', kind: 'color', usedBy: BPMN },
  bpmnPoolTextColor: { alias: 'bpg', kind: 'color', usedBy: BPMN },
  // Data objects, data stores, notes and groups.
  bpmnArtifactBkg: { alias: 'bph', kind: 'color', usedBy: BPMN },
  bpmnArtifactBorder: { alias: 'bpi', kind: 'color', usedBy: BPMN },
  // Flows, and the labels beside them.
  bpmnFlowColor: { alias: 'bpj', kind: 'color', usedBy: BPMN },
  bpmnFlowTextColor: { alias: 'bpk', kind: 'color', usedBy: BPMN },
};
