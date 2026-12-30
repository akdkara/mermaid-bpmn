/**
 * The tables of the notation: which trigger an event takes where, and which words an element
 * takes after its name (BPMN 2.0.2 §10.5.4 and the marker lists of §10.3).
 */
import type { BpmnElement, FlowKind, Modifier, Position, Trigger } from '../model.ts';

export const TRIGGERS_AT: Readonly<Record<Position, readonly Trigger[]>> = {
  start: [
    'none',
    'message',
    'timer',
    'conditional',
    'signal',
    'multiple',
    'parallel-multiple',
    'error',
    'escalation',
    'compensation',
  ],
  intermediate: [
    'message',
    'timer',
    'conditional',
    'link',
    'signal',
    'multiple',
    'parallel-multiple',
  ],
  throw: ['none', 'message', 'escalation', 'compensation', 'link', 'signal', 'multiple'],
  boundary: [
    'message',
    'timer',
    'error',
    'escalation',
    'cancel',
    'compensation',
    'conditional',
    'signal',
    'multiple',
    'parallel-multiple',
  ],
  end: [
    'none',
    'message',
    'error',
    'escalation',
    'cancel',
    'compensation',
    'signal',
    'terminate',
    'multiple',
  ],
};

/** Start triggers that only an event sub-process has. */
export const EVENT_SUBPROCESS_ONLY: ReadonlySet<Trigger> = /* @__PURE__ */ new Set<Trigger>([
  'error',
  'escalation',
  'compensation',
]);

/** Triggers that always interrupt. */
export const ALWAYS_INTERRUPTS: ReadonlySet<Trigger> = /* @__PURE__ */ new Set<Trigger>([
  'error',
  'cancel',
  'compensation',
]);

/** The words that repeat an activity: only one of them fits. */
export const REPEATS: readonly Modifier[] = ['loop', 'multi-instance', 'multi-instance-sequential'];
const ACTIVITY: readonly Modifier[] = [...REPEATS, 'compensation'];

/** The words an element takes after its name, by its type; the others take none. */
export const MODIFIERS: Readonly<Partial<Record<BpmnElement['type'], readonly Modifier[]>>> = {
  pool: ['multi-instance'],
  start: ['non-interrupting'],
  boundary: ['non-interrupting'],
  'event-gateway': ['instantiate', 'parallel'],
  task: ACTIVITY,
  call: ACTIVITY,
  transaction: ACTIVITY,
  subprocess: [...ACTIVITY, 'ad-hoc'],
};

/** The words a flow takes after its ends. */
export const FLOW_MODIFIERS: Readonly<Record<FlowKind, readonly Modifier[]>> = {
  sequence: ['default', 'conditional'],
  message: ['message', 'reply'],
  association: [],
  'conversation-link': [],
};

const NAMES: Readonly<Record<string, string>> = {
  xor: 'an exclusive gateway',
  and: 'a parallel gateway',
  or: 'an inclusive gateway',
  complex: 'a complex gateway',
  'event-gateway': 'an event-based gateway',
  task: 'a task',
  subprocess: 'a sub-process',
  transaction: 'a transaction',
  'event-subprocess': 'an event sub-process',
  call: 'a call activity',
  start: 'a start event',
  intermediate: 'an intermediate event',
  throw: 'a throw event',
  boundary: 'a boundary event',
  end: 'an end event',
  data: 'a data object',
  'data-input': 'a data input',
  'data-output': 'a data output',
  'data-collection': 'a data collection',
  'data-store': 'a data store',
  note: 'a note',
  conversation: 'a conversation',
  'sub-conversation': 'a sub-conversation',
  'call-conversation': 'a call conversation',
};

/** What an element is, for a message: `an end event`. */
export const describe = (e: BpmnElement): string => NAMES[e.type] ?? `a ${e.type}`;
