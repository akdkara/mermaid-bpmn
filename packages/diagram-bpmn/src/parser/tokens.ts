/** BPMN token kinds. Kinds are plain numbers (TS enums are banned). */
import { FIRST_DIAGRAM_KIND, Kind, kindSet } from '@mermaid-js/core/parser-kit';

const F = FIRST_DIAGRAM_KIND;

export const T = {
  /** The `bpmn` or `bpmn-beta` header. */
  Header: F,
  /** `LR`, `RL`, `TB`, `TD` or `BT`, after the header. */
  Direction: F + 1,
  /** `pool`, `lane` or `group`. */
  Container: F + 2,
  /** `start`, `intermediate`, `throw`, `boundary` or `end`. */
  Position: F + 3,
  /** What an event waits for or sends: `message`, `timer`, … */
  Trigger: F + 4,
  /** `xor`, `and`, `or`, `complex` or `event-gateway`. */
  Gateway: F + 5,
  /** `task`, `subprocess`, `transaction` or `call`. */
  Activity: F + 6,
  /** `user`, `service`, `receive`, `send`, `manual`, `script` or `rule`. */
  TaskType: F + 7,
  /** `event`, before `subprocess`. */
  EventWord: F + 8,
  /** `data`, `data-input`, `data-output`, `data-collection`, `data-store` or `note`. */
  Artifact: F + 9,
  /** `conversation` or `sub-conversation`. */
  Conversation: F + 10,
  /** A marker or switch after an element or a flow: `loop`, `default`, … */
  Modifier: F + 11,
  /** `over`, before the members of a group. */
  Over: F + 12,
  Id: F + 13,
  /** A `"…"` label. */
  String: F + 14,
  /** `[state]`, after a data object. */
  State: F + 15,
  Comma: F + 16,
  /** `-->` or `-- label -->`: a sequence flow. */
  SequenceArrow: F + 17,
  /** `-.->` or `-. label .->`: a message flow. */
  MessageArrow: F + 18,
  /** `...`, `..>` or `<..>`: an association. */
  AssociationArrow: F + 19,
  /** `===`: a conversation link. */
  LinkLine: F + 20,
  /** `title …`, to the end of the line. */
  Title: F + 21,
  /** `accTitle: …`, to the end of the line. */
  AccTitle: F + 22,
  /** `accDescr: …`, or `accDescr { … }` over several lines. */
  AccDescr: F + 23,
} as const;

export const BPMN_TRIVIA = /* @__PURE__ */ kindSet(Kind.Comment, Kind.Directive, Kind.Space);

/** Every keyword, by its text. An id may not be one of them. */
export const WORDS: ReadonlyMap<string, number> = /* @__PURE__ */ new Map<string, number>([
  ...['bpmn', 'bpmn-beta'].map((w) => [w, T.Header] as const),
  ...['LR', 'RL', 'TB', 'TD', 'BT'].map((w) => [w, T.Direction] as const),
  ...['pool', 'lane', 'group'].map((w) => [w, T.Container] as const),
  ...['start', 'intermediate', 'throw', 'boundary', 'end'].map((w) => [w, T.Position] as const),
  ...[
    'none',
    'message',
    'timer',
    'error',
    'escalation',
    'cancel',
    'compensation',
    'conditional',
    'link',
    'signal',
    'terminate',
    'multiple',
    'parallel-multiple',
  ].map((w) => [w, T.Trigger] as const),
  ...['xor', 'and', 'or', 'complex', 'event-gateway'].map((w) => [w, T.Gateway] as const),
  ...['task', 'subprocess', 'transaction', 'call'].map((w) => [w, T.Activity] as const),
  ...['user', 'service', 'receive', 'send', 'manual', 'script', 'rule'].map(
    (w) => [w, T.TaskType] as const
  ),
  ['event', T.EventWord],
  ...['data', 'data-input', 'data-output', 'data-collection', 'data-store', 'note'].map(
    (w) => [w, T.Artifact] as const
  ),
  ...['conversation', 'sub-conversation'].map((w) => [w, T.Conversation] as const),
  ...[
    'loop',
    'multi-instance',
    'multi-instance-sequential',
    'ad-hoc',
    'non-interrupting',
    'instantiate',
    'parallel',
    'default',
    'reply',
  ].map((w) => [w, T.Modifier] as const),
  ['over', T.Over],
]);
