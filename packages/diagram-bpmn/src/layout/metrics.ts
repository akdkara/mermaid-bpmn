/** The layout's lengths, in px. The sizes of symbols follow the proportions of BPMN's figures. */
export const M = {
  /** Text in activities, pools and lanes; every other label; and the diagram's title. */
  fontSize: 14,
  smallFont: 12,
  titleSize: 18,
  titleMargin: 12,
  /** Round the whole drawing. */
  padding: 12,

  event: 36,
  gateway: 50,
  data: { width: 36, height: 48 },
  store: { width: 48, height: 40 },
  conversation: { width: 52, height: 44 },
  /** An activity's least size, its widest text, and the room round the text. */
  taskWidth: 100,
  taskHeight: 64,
  taskText: 130,
  taskPad: 12,
  /** What a task's type icon takes at its top and its markers at its bottom. */
  iconRow: 22,
  markerRow: 18,
  noteText: 160,
  notePad: 8,

  /** The widest a label beside a symbol gets, the widest on a flow, and a label's distance. */
  outerLabel: 110,
  flowLabel: 100,
  labelGap: 4,

  /** The envelope on a message flow. */
  envelope: { width: 24, height: 24 },

  /** Between two units across the flow, and between two columns along it. */
  node: 24,
  rank: 46,
  /** From an artifact to what it is attached to, and between two symbols of one unit. */
  artifactGap: 24,
  besideGap: 14,

  /** A lane's room over and under its units, its least thickness, and its title's band. */
  lanePad: 20,
  laneMin: 70,
  band: 28,
  /** Where the title of a pool or a lane wraps. */
  bandText: 170,
  poolGap: 56,
  /** The thickness of a pool that shows no process. */
  closedPool: 56,

  /** The room inside an open sub-process and inside a group, and what a title takes in them. */
  framePad: 18,
  frameTitle: 26,
  groupPad: 12,

  /**
   * How far a route keeps from a box: across the flow, and along it, where a line has to show
   * between its last bend and its arrowhead.
   */
  clear: 14,
  clearAhead: 23,
} as const;
