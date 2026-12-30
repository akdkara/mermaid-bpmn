/**
 * BPMN's theme-table colours in the five classic themes under the override matrix of
 * `override-matrix.ts` (D654, D658): every colour variable that resolves has the value of `V13`
 * with no override and under each override. `V13` holds v13's own values, printed by the capture
 * tool (`override-matrix.ts` says how to run it).
 */
import { bpmn } from '@mermaid-js/diagram-bpmn';
import { describe } from 'vitest';
import { describeDiagramOverrides, type ReferenceTable } from '../override-matrix.ts';

/** v13's bpmn colours: `capture-theme-overrides.ts bpmn`. */
const V13: ReferenceTable = {
  default: {
    bpmnElementBkg: { none: '#ececff', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnElementBorder: '#9370db',
    bpmnTextColor: { none: '#333333', 'mainBkg:dark': '#ffffff' },
    bpmnPoolBkg: { none: '#ffffff', 'background:light': '#ffd966', 'background:dark': '#2a4d69' },
    bpmnPoolBorder: { none: '#333333', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnPoolTitleBkg: { none: '#ececff', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnPoolTextColor: { none: '#333333', 'mainBkg:dark': '#ffffff' },
    bpmnArtifactBkg: {
      none: '#ffffff',
      'background:light': '#ffd966',
      'background:dark': '#2a4d69',
    },
    bpmnArtifactBorder: {
      none: '#333333',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowColor: { none: '#333333', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnFlowTextColor: { none: '#333333', 'background:dark': '#ffffff' },
  },
  dark: {
    bpmnElementBkg: { none: '#1f2020', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnElementBorder: '#cccccc',
    bpmnTextColor: { none: '#cccccc', 'mainBkg:light': '#333333' },
    bpmnPoolBkg: { none: '#333333', 'background:light': '#ffd966', 'background:dark': '#2a4d69' },
    bpmnPoolBorder: { none: '#d3d3d3', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnPoolTitleBkg: { none: '#1f2020', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnPoolTextColor: { none: '#cccccc', 'mainBkg:light': '#000000' },
    bpmnArtifactBkg: {
      none: '#333333',
      'background:light': '#ffd966',
      'background:dark': '#2a4d69',
    },
    bpmnArtifactBorder: {
      none: '#d3d3d3',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowColor: { none: '#d3d3d3', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnFlowTextColor: { none: '#cccccc', 'background:light': '#000000' },
  },
  forest: {
    bpmnElementBkg: { none: '#cde498', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnElementBorder: '#13540c',
    bpmnTextColor: { none: '#000000', 'mainBkg:dark': '#ffffff' },
    bpmnPoolBkg: { none: '#ffffff', 'background:light': '#ffd966', 'background:dark': '#2a4d69' },
    bpmnPoolBorder: { none: '#000000', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnPoolTitleBkg: { none: '#cde498', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnPoolTextColor: { none: '#000000', 'mainBkg:dark': '#ffffff' },
    bpmnArtifactBkg: {
      none: '#ffffff',
      'background:light': '#ffd966',
      'background:dark': '#2a4d69',
    },
    bpmnArtifactBorder: {
      none: '#000000',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowColor: { none: '#000000', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnFlowTextColor: { none: '#000000', 'background:dark': '#ffffff' },
  },
  neutral: {
    bpmnElementBkg: { none: '#eeeeee', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnElementBorder: '#999999',
    bpmnTextColor: { none: '#000000', 'mainBkg:dark': '#ffffff' },
    bpmnPoolBkg: { none: '#ffffff', 'background:light': '#ffd966', 'background:dark': '#2a4d69' },
    bpmnPoolBorder: { none: '#666666', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnPoolTitleBkg: { none: '#eeeeee', 'mainBkg:light': '#ffd966', 'mainBkg:dark': '#2a4d69' },
    bpmnPoolTextColor: { none: '#000000', 'mainBkg:dark': '#ffffff' },
    bpmnArtifactBkg: {
      none: '#ffffff',
      'background:light': '#ffd966',
      'background:dark': '#2a4d69',
    },
    bpmnArtifactBorder: {
      none: '#666666',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowColor: { none: '#666666', 'lineColor:light': '#ffd966', 'lineColor:dark': '#2a4d69' },
    bpmnFlowTextColor: { none: '#000000', 'background:dark': '#ffffff' },
  },
  base: {
    bpmnElementBkg: {
      none: '#fff4dd',
      'primaryColor:light': '#ffd966',
      'primaryColor:dark': '#2a4d69',
      'mainBkg:light': '#ffd966',
      'mainBkg:dark': '#2a4d69',
    },
    bpmnElementBorder: {
      none: '#d9cfbc',
      'primaryColor:light': '#d9b857',
      'primaryColor:dark': '#244159',
      darkMode: '#fff6e4',
    },
    bpmnTextColor: {
      none: '#333333',
      'primaryColor:dark': '#f4f4f4',
      'primaryTextColor:light': '#000000',
      'primaryTextColor:dark': '#2a4d69',
      'mainBkg:dark': '#f4f4f4',
    },
    bpmnPoolBkg: { none: '#f4f4f4', 'background:light': '#ffd966', 'background:dark': '#2a4d69' },
    bpmnPoolBorder: {
      none: '#0b0b0b',
      'background:light': '#002699',
      'background:dark': '#d5b296',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnPoolTitleBkg: {
      none: '#fff4dd',
      'primaryColor:light': '#ffd966',
      'primaryColor:dark': '#2a4d69',
      'mainBkg:light': '#ffd966',
      'mainBkg:dark': '#2a4d69',
    },
    bpmnPoolTextColor: {
      none: '#333333',
      'primaryColor:dark': '#ffffff',
      'primaryTextColor:light': '#000000',
      'primaryTextColor:dark': '#2a4d69',
      'mainBkg:dark': '#ffffff',
    },
    bpmnArtifactBkg: {
      none: '#f4f4f4',
      'background:light': '#ffd966',
      'background:dark': '#2a4d69',
    },
    bpmnArtifactBorder: {
      none: '#0b0b0b',
      'background:light': '#002699',
      'background:dark': '#d5b296',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowColor: {
      none: '#0b0b0b',
      'background:light': '#002699',
      'background:dark': '#d5b296',
      'lineColor:light': '#ffd966',
      'lineColor:dark': '#2a4d69',
    },
    bpmnFlowTextColor: {
      none: '#333333',
      'background:dark': '#ffffff',
      'primaryTextColor:light': '#000000',
      'primaryTextColor:dark': '#2a4d69',
    },
  },
};

describe('bpmn colours under one override (D654, D658)', () => {
  describeDiagramOverrides(bpmn.theme, V13);
});
