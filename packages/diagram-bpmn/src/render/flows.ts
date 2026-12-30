/** Draws the flows: the line, what is at each end of it, and what a sequence flow says at its start. */
import type { Point, RoutePoint } from '@mermaid-js/core/layout';
import type { Attrs, PathData } from '@mermaid-js/core/svg';
import { marker, markerTrim } from '@mermaid-js/shared/svg/arrowheads';
import { routePath, type EdgePath } from '@mermaid-js/shared/svg/route';
import { M } from '../layout/metrics.ts';
import type { Line } from '../layout/types.ts';
import type { FlowKind } from '../model.ts';
import { drawEnvelope } from './glyphs.ts';
import { DASH, type Pen } from './paint.ts';

const CORNER = 6;
/** The arrowheads only BPMN has: the hollow one of a message, the open one of an association. */
const HEAD = { length: 9, half: 4 };
/** The circle a message flow starts in: its radius, and how far its centre is from the symbol. */
const CIRCLE = { r: 3.5, away: 4 };

const STYLE: Readonly<Record<Exclude<FlowKind, 'conversation-link'>, Attrs>> = {
  sequence: {},
  message: { 'stroke-dasharray': DASH.message },
  association: { 'stroke-dasharray': DASH.dotted, 'stroke-linecap': 'round' },
};

/** An end of a line: its tip and the unit vector out of the line there. */
interface Tip extends Point {
  readonly dx: number;
  readonly dy: number;
}

const startOf = (p: EdgePath): Tip => ({ x: p.sx, y: p.sy, dx: p.sdx, dy: p.sdy });
const endOf = (p: EdgePath): Tip => ({ x: p.ex, y: p.ey, dx: p.edx, dy: p.edy });

/** The point `back` along the line from its tip, and `across` to one side of it. */
const from = (t: Tip, back: number, across = 0): Point => ({
  x: t.x - t.dx * back - t.dy * across,
  y: t.y - t.dy * back + t.dx * across,
});

function polyline({ w }: Pen, points: readonly Point[], closed: boolean): PathData {
  const p = w.path();
  points.forEach(({ x, y }, i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  return closed ? p.close().done() : p.done();
}

function drawHead(pen: Pen, t: Tip, hollow: boolean): void {
  const wings = [from(t, HEAD.length, HEAD.half), t, from(t, HEAD.length, -HEAD.half)];
  pen.w.leaf('path', {
    d: polyline(pen, wings, hollow),
    fill: hollow ? pen.c.poolFill : 'none',
    stroke: pen.c.line,
    'stroke-width': 1.3,
    'stroke-linejoin': 'round',
  });
}

/** The slash of a default flow. */
function drawDefault(pen: Pen, t: Tip): void {
  const d = polyline(pen, [from(t, 6, -5), from(t, 12, 5)], false);
  pen.w.leaf('path', { d, fill: 'none', stroke: pen.c.line, 'stroke-width': 1.5 });
}

/** The diamond of a conditional flow. */
function drawCondition(pen: Pen, t: Tip): void {
  const d = polyline(pen, [t, from(t, 8, 4.5), from(t, 16), from(t, 8, -4.5)], true);
  pen.w.leaf('path', { d, fill: pen.c.poolFill, stroke: pen.c.line, 'stroke-width': 1.5 });
}

function drawSequence(pen: Pen, { flow }: Line, path: EdgePath): void {
  marker(pen.w, 'arrow_point', endOf(path), { fill: pen.c.line }, pen.heads);
  if (flow.modifiers.includes('default')) drawDefault(pen, startOf(path));
  if (flow.modifiers.includes('conditional')) drawCondition(pen, startOf(path));
}

function drawMessage(pen: Pen, { flow, envelope }: Line, path: EdgePath): void {
  const { w, c } = pen;
  drawHead(pen, endOf(path), true);
  // Outside the symbol, which is drawn over the line's end.
  const { x: cx, y: cy } = from(startOf(path), CIRCLE.away);
  w.leaf('circle', { cx, cy, r: CIRCLE.r, fill: c.poolFill, stroke: c.line, 'stroke-width': 1.3 });
  if (!envelope) return;
  drawEnvelope(pen, envelope.x, envelope.y, {
    line: c.line,
    back: c.poolFill,
    solid: flow.modifiers.includes('reply'),
  });
}

function drawAssociation(pen: Pen, { flow }: Line, path: EdgePath): void {
  if (flow.arrows !== 'none') drawHead(pen, endOf(path), false);
  if (flow.arrows === 'both') drawHead(pen, startOf(path), false);
}

/** What stands at the ends and on the line of each kind of flow. */
const ENDS = {
  sequence: drawSequence,
  message: drawMessage,
  association: drawAssociation,
} as const;

/** The two lines of a conversation link: a wide one with a narrower one in it. */
function drawDouble({ w, c }: Pen, d: PathData): void {
  w.plainEdge({ d, fill: 'none', stroke: c.line, 'stroke-width': 5 });
  w.leaf('path', { d, fill: 'none', stroke: c.poolFill, 'stroke-width': 2.4 });
}

function drawLine(pen: Pen, line: Line): void {
  const { w, c, heads } = pen;
  const { kind } = line.flow;
  const { points } = line;
  // Every leg runs along x or y, so which way a point is entered changes nothing.
  const route = points.map((p): RoutePoint => ({ ...p, axis: 'h' }));
  const trim = kind === 'sequence' ? markerTrim('arrow_point', heads) : 0;
  const path = routePath(w, route, 'rounded', 0, trim, CORNER);
  if (kind === 'conversation-link') return drawDouble(pen, path.d);
  const paint = { fill: 'none', stroke: c.line, 'stroke-width': 1.4 } as const;
  w.outline('edge', 'path', { d: path.d, ...paint, ...STYLE[kind] });
  ENDS[kind](pen, line, path);
}

export function drawFlow(pen: Pen, line: Line): void {
  const { w, c } = pen;
  const { flow, label } = line;
  w.open('g', { class: `bpmn-flow bpmn-${flow.kind}`, 'data-id': flow.id, 'data-ast': flow.ast });
  drawLine(pen, line);
  if (label) w.label(label.label, label.x, label.y, { fill: c.lineText, 'font-size': M.smallFont });
  w.close();
}
