/**
 * The marks inside BPMN symbols, drawn from the standard's descriptions as plain geometry: event
 * triggers, task types and activity markers. Each is in a square from -10 to 10, scaled to
 * `size` and centred on a point. A `solid` mark is filled, which on an event means it throws.
 */
import type { Paint, PathBuilder } from '@mermaid-js/core/svg';
import { M } from '../layout/metrics.ts';
import type { TaskType, Trigger } from '../model.ts';
import type { Pen } from './paint.ts';

/** How a mark is drawn: its ink, and what is behind it. */
export interface Ink {
  readonly line: Paint;
  readonly back: Paint;
  readonly solid?: boolean;
}

type XY = readonly [number, number];

/** A brush for one mark: points in, scaled path out. */
class Brush {
  private readonly k: number;

  constructor(
    private readonly pen: Pen,
    private readonly x: number,
    private readonly y: number,
    size: number,
    private readonly ink: Ink
  ) {
    this.k = size / 20;
  }

  private path(points: readonly XY[], p: PathBuilder = this.pen.w.path()): PathBuilder {
    points.forEach(([x, y], i) => {
      const at = [this.x + x * this.k, this.y + y * this.k] as const;
      if (i === 0) p.moveTo(...at);
      else p.lineTo(...at);
    });
    return p;
  }

  /** A closed outline: filled with the ink when solid. */
  area(points: readonly XY[], solid = this.ink.solid): this {
    const { line, back } = this.ink;
    this.pen.w.leaf('path', {
      d: this.path(points).close().done(),
      fill: solid ? line : back,
      stroke: line,
      'stroke-width': 1.2,
      'stroke-linejoin': 'round',
    });
    return this;
  }

  /** Open strokes; over a solid mark they are drawn in its background. */
  lines(strokes: readonly (readonly XY[])[], over = false, width = 1.2): this {
    const p = this.pen.w.path();
    for (const s of strokes) this.path(s, p);
    this.pen.w.leaf('path', {
      d: p.done(),
      fill: 'none',
      stroke: over && this.ink.solid ? this.ink.back : this.ink.line,
      'stroke-width': width,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    return this;
  }

  ring(x: number, y: number, r: number, solid = false, width = 1.2): this {
    this.pen.w.leaf('circle', {
      cx: this.x + x * this.k,
      cy: this.y + y * this.k,
      r: r * this.k,
      fill: solid ? this.ink.line : this.ink.back,
      stroke: this.ink.line,
      'stroke-width': width,
    });
    return this;
  }

  /** Part of a circle round (x, y), from one angle to another in degrees, clockwise. */
  arc(x: number, y: number, r: number, from: number, to: number, width = 1.2): this {
    const at = (deg: number): XY => {
      const a = (deg * Math.PI) / 180;
      return [this.x + (x + r * Math.cos(a)) * this.k, this.y + (y + r * Math.sin(a)) * this.k];
    };
    const p = this.pen.w.path().moveTo(...at(from));
    const radius = r * this.k;
    p.arcTo(radius, radius, 0, to - from > 180, true, ...at(to));
    this.pen.w.leaf('path', {
      d: p.done(),
      fill: 'none',
      stroke: this.ink.line,
      'stroke-width': width,
      'stroke-linecap': 'round',
    });
    return this;
  }
}

function regular(sides: number, r: number): XY[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (2 * Math.PI * i) / sides - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)] as const;
  });
}

/** A plus as an outline, its arms `half` thick on each side. */
const plus = (r: number, half: number): XY[] => [
  [-half, -r],
  [half, -r],
  [half, -half],
  [r, -half],
  [r, half],
  [half, half],
  [half, r],
  [-half, r],
  [-half, half],
  [-r, half],
  [-r, -half],
  [-half, -half],
];

function envelope(b: Brush): void {
  const box: XY[] = [
    [-9, -6],
    [9, -6],
    [9, 6],
    [-9, 6],
  ];
  b.area(box).lines(
    [
      [
        [-9, -6],
        [0, 1],
        [9, -6],
      ],
    ],
    true
  );
}

function clock(b: Brush): void {
  const ticks = Array.from({ length: 12 }, (_, i): XY[] => {
    const a = (Math.PI * i) / 6;
    return [
      [7 * Math.cos(a), 7 * Math.sin(a)],
      [9 * Math.cos(a), 9 * Math.sin(a)],
    ];
  });
  b.ring(0, 0, 9)
    .lines(ticks, false, 0.9)
    .lines([
      [
        [1.5, -6],
        [0, 0],
        [4.5, 1],
      ],
    ]);
}

function form(b: Brush): void {
  const sheet: XY[] = [
    [-7, -9],
    [7, -9],
    [7, 9],
    [-7, 9],
  ];
  b.area(sheet).lines(
    [-5.5, -2, 1.5, 5].map((y): XY[] => [
      [-4.5, y],
      [4.5, y],
    ]),
    true
  );
}

const BOLT: readonly XY[] = [
  [-9, 8],
  [-3.5, -7],
  [2.5, 1],
  [9, -9],
  [4, 8],
  [-2, 0.5],
];
const ARROWHEAD: readonly XY[] = [
  [0, -9],
  [7, 9],
  [0, 2],
  [-7, 9],
];
const LINK: readonly XY[] = [
  [-9, -4],
  [2, -4],
  [2, -8],
  [9, 0],
  [2, 8],
  [2, 4],
  [-9, 4],
];
const TRIANGLE: readonly XY[] = [
  [0, -9],
  [9, 7],
  [-9, 7],
];

/** The cross of a cancel event: a plus turned an eighth. */
const CROSS: readonly XY[] = /* @__PURE__ */ plus(10, 2).map(([x, y]) => [
  (x - y) * Math.SQRT1_2,
  (x + y) * Math.SQRT1_2,
]);

function rewind(b: Brush): void {
  b.area([
    [0, -7],
    [0, 7],
    [-9, 0],
  ]).area([
    [9, -7],
    [9, 7],
    [0, 0],
  ]);
}

const TRIGGERS: Readonly<Record<Exclude<Trigger, 'none'>, (b: Brush) => void>> = {
  message: envelope,
  timer: clock,
  conditional: form,
  error: (b) => b.area(BOLT),
  escalation: (b) => b.area(ARROWHEAD),
  cancel: (b) => b.area(CROSS),
  compensation: rewind,
  link: (b) => b.area(LINK),
  signal: (b) => b.area(TRIANGLE),
  terminate: (b) => b.ring(0, 0, 9, true),
  multiple: (b) => b.area(regular(5, 9.5)),
  'parallel-multiple': (b) => b.area(plus(9.5, 3)),
};

function person(b: Brush): void {
  b.area([
    [-8, 9],
    [-8, 5],
    [-4, 1],
    [4, 1],
    [8, 5],
    [8, 9],
  ]).ring(0, -4, 4.5);
}

function gear(b: Brush): void {
  const teeth = Array.from({ length: 32 }, (_, i): XY => {
    const r = i % 4 < 2 ? 9 : 6.5;
    const a = (2 * Math.PI * (i + 0.5)) / 32;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  b.area(teeth).ring(0, 0, 3);
}

function hand(b: Brush): void {
  b.area([
    [-9, -1],
    [-3, -7],
    [2, -7],
    [0, -4],
    [8, -4],
    [9, -2.5],
    [8, -1],
    [9, 0.5],
    [8, 2],
    [8, 3.5],
    [7, 5],
    [6, 6.5],
    [-5, 7],
    [-9, 5],
  ]).lines([
    [
      [1, -1],
      [8, -1],
    ],
    [
      [1, 2],
      [8, 2],
    ],
    [
      [1, 5],
      [7, 5],
    ],
  ]);
}

function scroll(b: Brush): void {
  b.area([
    [-5, -9],
    [8, -9],
    [4, -3],
    [8, 3],
    [5, 9],
    [-8, 9],
    [-4, 3],
    [-8, -3],
  ]).lines(
    [-5.5, -2, 2, 5.5].map((y): XY[] => [
      [-3, y],
      [3, y],
    ])
  );
}

function table(b: Brush): void {
  const box: XY[] = [
    [-9, -7],
    [9, -7],
    [9, 7],
    [-9, 7],
  ];
  const head: XY[] = [
    [-9, -7],
    [9, -7],
    [9, -3],
    [-9, -3],
  ];
  b.area(box)
    .area(head, true)
    .lines([
      [
        [-9, 2],
        [9, 2],
      ],
      [
        [-3, -3],
        [-3, 7],
      ],
    ]);
}

const TASKS: Readonly<Record<Exclude<TaskType, 'send' | 'receive'>, (b: Brush) => void>> = {
  user: person,
  service: gear,
  manual: hand,
  script: scroll,
  rule: table,
};

/** The marks along the bottom of an activity. */
export type Marker =
  | 'collapsed'
  | 'loop'
  | 'multi-instance'
  | 'multi-instance-sequential'
  | 'ad-hoc'
  | 'compensation';

const bars = (across: boolean): readonly (readonly XY[])[] =>
  [-5, 0, 5].map((v): XY[] =>
    across
      ? [
          [-8, v],
          [8, v],
        ]
      : [
          [v, -8],
          [v, 8],
        ]
  );

function tilde(b: Brush): void {
  b.lines(
    [
      [
        [-8, 2],
        [-6, -1.5],
        [-3.5, -2.5],
        [0, 0],
        [3.5, 2.5],
        [6, 1.5],
        [8, -2],
      ],
    ],
    false,
    2.4
  );
}

const MARKERS: Readonly<Record<Marker, (b: Brush) => void>> = {
  collapsed: (b) =>
    b
      .area(
        [
          [-9, -9],
          [9, -9],
          [9, 9],
          [-9, 9],
        ],
        false
      )
      .lines([
        [
          [-5.5, 0],
          [5.5, 0],
        ],
        [
          [0, -5.5],
          [0, 5.5],
        ],
      ]),
  loop: (b) =>
    b.arc(0, -0.5, 7.5, 130, 410, 1.5).lines(
      [
        [
          [-9.5, 6.5],
          [-4.5, 5.5],
          [-5.5, 0.5],
        ],
      ],
      false,
      1.5
    ),
  'multi-instance': (b) => b.lines(bars(false), false, 2),
  'multi-instance-sequential': (b) => b.lines(bars(true), false, 2),
  'ad-hoc': tilde,
  compensation: rewind,
};

export function drawTrigger(
  pen: Pen,
  t: Trigger,
  x: number,
  y: number,
  size: number,
  ink: Ink
): void {
  if (t !== 'none') TRIGGERS[t](new Brush(pen, x, y, size, ink));
}

export function drawTaskType(
  pen: Pen,
  t: TaskType,
  x: number,
  y: number,
  size: number,
  ink: Ink
): void {
  if (t === 'send' || t === 'receive')
    envelope(new Brush(pen, x, y, size, { ...ink, solid: t === 'send' }));
  else TASKS[t](new Brush(pen, x, y, size, ink));
}

export function drawMarker(
  pen: Pen,
  t: Marker,
  x: number,
  y: number,
  size: number,
  ink: Ink
): void {
  MARKERS[t](new Brush(pen, x, y, size, ink));
}

/** An envelope: white for a message that starts an exchange, solid for the reply. */
export function drawEnvelope(pen: Pen, x: number, y: number, ink: Ink): void {
  envelope(new Brush(pen, x, y, M.envelope.width, ink));
}

/** The mark in a gateway: X, plus, O, an asterisk, or an event in one or two rings. */
export function drawGatewayMark(
  pen: Pen,
  type: string,
  starts: { readonly instantiate: boolean; readonly parallel: boolean },
  x: number,
  y: number,
  ink: Ink
): void {
  const b = new Brush(pen, x, y, 24, ink);
  const d = 5.5;
  const saltire: XY[][] = [
    [
      [-d, -d],
      [d, d],
    ],
    [
      [d, -d],
      [-d, d],
    ],
  ];
  const upright: XY[][] = [
    [
      [0, -8],
      [0, 8],
    ],
    [
      [-8, 0],
      [8, 0],
    ],
  ];
  if (type === 'xor') b.lines(saltire, false, 3);
  else if (type === 'and') b.lines(upright, false, 3);
  else if (type === 'or') b.ring(0, 0, 8, false, 2.5);
  else if (type === 'complex') b.lines([...saltire, ...upright], false, 2.5);
  else {
    b.ring(0, 0, 10.5);
    if (!starts.instantiate) b.ring(0, 0, 8.5);
    if (starts.parallel) b.area(plus(5.5, 1.8));
    else b.area(regular(5, 5.5));
  }
}
