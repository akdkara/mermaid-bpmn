/** The BPMN diagram's diagnostic codes. */

/** An id is used by two elements. */
export const BPMN_DUPLICATE_ID = 'BPMN_DUPLICATE_ID';
/** A flow or an `over` list names an element that is not there. */
export const BPMN_UNKNOWN_ID = 'BPMN_UNKNOWN_ID';
/** Indentation puts an element where the notation does not allow it. */
export const BPMN_CONTAINMENT = 'BPMN_CONTAINMENT';
/** An event has a trigger its position does not take. */
export const BPMN_TRIGGER = 'BPMN_TRIGGER';
/** A word after an element or a flow that it does not take. */
export const BPMN_MODIFIER = 'BPMN_MODIFIER';
/** A flow joins two elements the notation does not let it join. */
export const BPMN_CONNECTION = 'BPMN_CONNECTION';
/** The model is drawn, but BPMN asks for something it does not have. */
export const BPMN_INCOMPLETE = 'BPMN_INCOMPLETE';
/** A tab in the indentation: its width is not defined, so containment is not either. */
export const BPMN_TAB = 'BPMN_TAB';
