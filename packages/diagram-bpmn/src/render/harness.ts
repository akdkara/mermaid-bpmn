/** The shared render harness over the BPMN plugin and its theme table. */
import { createRenderHarness } from '@mermaid-js/shared/testing/render-harness';
import { bpmn } from '../plugin.ts';

export const renderBpmnForTest = createRenderHarness(bpmn);
