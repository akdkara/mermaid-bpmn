/** Draws each element's symbol and its label. */
import type { Attrs } from '@mermaid-js/core/svg';
import type { Rect } from '@mermaid-js/shared/layout';
import { centreX, centreY } from '@mermaid-js/shared/svg/document';
import { M } from '../layout/metrics.ts';
import type { CentredLabel, Shape } from '../layout/types.ts';
import { isSubprocess } from '../parser/structure.ts';
import type { BpmnActivity, BpmnArtifact, BpmnEvent, BpmnGateway, Modifier } from '../model.ts';
import {
  drawGatewayMark,
  drawMarker,
  drawTaskType,
  drawTrigger,
  type Ink,
  type Marker,
} from './glyphs.ts';
import { DASH, type Pen } from './paint.ts';

const MARKER_SIZE = 12;

/** The order the standard's figures draw markers in. */
const MARKS: readonly Modifier[] = [
  'loop',
  'multi-instance',
  'multi-instance-sequential',
  'compensation',
  'ad-hoc',
];

export function drawLabel({ w }: Pen, l: CentredLabel | undefined, attrs: Attrs): void {
  if (l) w.label(l.label, l.x, l.y, attrs);
}

export function drawShape(pen: Pen, s: Shape): void {
  const { w, c } = pen;
  const e = s.element;
  w.open('g', { class: `bpmn-${e.kind} bpmn-${e.type}`, 'data-id': e.id, 'data-ast': e.ast });
  let text: Attrs = { fill: c.lineText, 'font-size': M.smallFont };
  switch (e.kind) {
    case 'event':
      drawEvent(pen, e, s.rect);
      break;
    case 'activity':
      drawActivity(pen, e, s.rect);
      text = { fill: c.text };
      break;
    case 'gateway':
      drawGateway(pen, e, s.rect);
      break;
    case 'artifact':
      drawArtifact(pen, e, s.rect);
      break;
    case 'conversation':
      drawConversation(pen, e.type, s.rect);
      break;
    case 'container':
      break;
  }
  drawLabel(pen, s.label, text);
  w.close();
}

function drawEvent(pen: Pen, e: BpmnEvent, r: Rect): void {
  const { w, c } = pen;
  const [cx, cy] = [centreX(r), centreY(r)];
  const radius = r.width / 2;
  const goesOn = e.modifiers.includes('non-interrupting');
  const dash = goesOn ? DASH.goesOn : undefined;
  const ring = (r1: number, width: number): void =>
    w.outline('node', 'circle', {
      cx,
      cy,
      r: r1,
      fill: c.fill,
      stroke: c.stroke,
      'stroke-width': width,
      'stroke-dasharray': dash,
    });
  if (e.type === 'end') ring(radius - 1.5, 3.5);
  else ring(radius - 0.75, 1.5);
  if (e.type !== 'end' && e.type !== 'start') ring(radius - 4, 1.5);
  const solid = e.type === 'throw' || e.type === 'end';
  drawTrigger(pen, e.trigger, cx, cy, e.type === 'end' ? 19 : 17, {
    line: c.stroke,
    back: c.fill,
    solid,
  });
}

function drawGateway(pen: Pen, e: BpmnGateway, r: Rect): void {
  const { w, c } = pen;
  const [cx, cy] = [centreX(r), centreY(r)];
  w.outline('node', 'polygon', {
    points: [cx, r.y, r.x + r.width, cy, cx, r.y + r.height, r.x, cy],
    fill: c.fill,
    stroke: c.stroke,
    'stroke-width': 1.5,
  });
  const starts = {
    instantiate: e.modifiers.includes('instantiate'),
    parallel: e.modifiers.includes('parallel'),
  };
  drawGatewayMark(pen, e.type, starts, cx, cy, { line: c.stroke, back: c.fill });
}

/** The border of an activity: thick round a call, double round a transaction, dotted round an event sub-process. */
export function activityBorder(pen: Pen, e: BpmnActivity, r: Rect, open: boolean): void {
  const { w, c } = pen;
  w.outline(open ? 'group' : 'node', 'rect', {
    ...r,
    rx: 8,
    ry: 8,
    fill: open ? c.poolFill : c.fill,
    stroke: c.stroke,
    'stroke-width': e.type === 'call' ? 3.5 : 1.5,
    'stroke-dasharray': e.type === 'event-subprocess' ? DASH.dotted : undefined,
    'stroke-linecap': e.type === 'event-subprocess' ? 'round' : undefined,
  });
  if (e.type === 'transaction')
    w.outline('part', 'rect', {
      ...{ x: r.x + 4, y: r.y + 4, width: r.width - 8, height: r.height - 8 },
      rx: 5,
      ry: 5,
      fill: 'none',
      stroke: c.stroke,
      'stroke-width': 1.5,
    });
}

/** The markers of an activity, in a row along its bottom. */
export function drawMarkers(pen: Pen, e: BpmnActivity, r: Rect, collapsed: boolean): void {
  const { c } = pen;
  const marks: Marker[] = MARKS.filter((m) => e.modifiers.includes(m)) as Marker[];
  if (collapsed) marks.splice(marks.filter((m) => m !== 'ad-hoc').length, 0, 'collapsed');
  const ink: Ink = { line: c.stroke, back: c.fill };
  const step = MARKER_SIZE + 6;
  const cx = centreX(r);
  const inset = e.type === 'transaction' ? 14 : 10;
  marks.forEach((m, i) => {
    const x = cx + (i - (marks.length - 1) / 2) * step;
    drawMarker(pen, m, x, r.y + r.height - inset, MARKER_SIZE, ink);
  });
}

function drawActivity(pen: Pen, e: BpmnActivity, r: Rect): void {
  activityBorder(pen, e, r, false);
  if (e.task)
    drawTaskType(pen, e.task, r.x + 14, r.y + 13, 15, { line: pen.c.stroke, back: pen.c.fill });
  drawMarkers(pen, e, r, isSubprocess(e));
}

function drawArtifact(pen: Pen, e: BpmnArtifact, r: Rect): void {
  if (e.type === 'note') drawNote(pen, r);
  else if (e.type === 'data-store') drawStore(pen, r);
  else drawData(pen, e, r);
}

function drawNote({ w, c }: Pen, r: Rect): void {
  const d = w
    .path()
    .moveTo(r.x + 10, r.y)
    .lineTo(r.x, r.y)
    .lineTo(r.x, r.y + r.height)
    .lineTo(r.x + 10, r.y + r.height)
    .done();
  w.outline('node', 'path', { d, fill: 'none', stroke: c.artifactStroke, 'stroke-width': 1.5 });
}

function drawStore({ w, c }: Pen, r: Rect): void {
  const paint = { stroke: c.artifactStroke, 'stroke-width': 1.5 };
  const rx = r.width / 2;
  const ry = 6;
  const right = r.x + r.width;
  const top = r.y + ry;
  const bottom = r.y + r.height - ry;
  const body = w
    .path()
    .moveTo(r.x, top)
    .arcTo(rx, ry, 0, false, true, right, top)
    .lineTo(right, bottom)
    .arcTo(rx, ry, 0, false, true, r.x, bottom)
    .close()
    .done();
  w.outline('node', 'path', { d: body, fill: c.artifactFill, ...paint });
  const rims = w.path();
  for (const y of [top, top + 4.5, top + 9])
    rims.moveTo(r.x, y).arcTo(rx, ry, 0, false, false, right, y);
  w.outline('divider', 'path', { d: rims.done(), fill: 'none', ...paint });
}

function drawData(pen: Pen, e: BpmnArtifact, r: Rect): void {
  const { w, c } = pen;
  const fold = 11;
  const right = r.x + r.width;
  const paint = { stroke: c.artifactStroke, 'stroke-width': 1.5 };
  const sheet = w
    .path()
    .moveTo(r.x, r.y)
    .lineTo(right - fold, r.y)
    .lineTo(right, r.y + fold)
    .lineTo(right, r.y + r.height)
    .lineTo(r.x, r.y + r.height)
    .close()
    .done();
  w.outline('node', 'path', {
    d: sheet,
    fill: c.artifactFill,
    ...paint,
    'stroke-linejoin': 'round',
  });
  const corner = w
    .path()
    .moveTo(right - fold, r.y)
    .lineTo(right - fold, r.y + fold)
    .lineTo(right, r.y + fold)
    .done();
  w.outline('divider', 'path', { d: corner, fill: 'none', ...paint, 'stroke-linejoin': 'round' });
  const ink = { line: c.artifactStroke, back: c.artifactFill };
  if (e.type === 'data-input' || e.type === 'data-output')
    drawTrigger(pen, 'link', r.x + 11, r.y + 11, 14, { ...ink, solid: e.type === 'data-output' });
  if (e.type === 'data-collection')
    drawMarker(pen, 'multi-instance', r.x + r.width / 2, r.y + r.height - 8, 11, ink);
}

function drawConversation(pen: Pen, type: string, r: Rect): void {
  const { w, c } = pen;
  const cy = r.y + r.height / 2;
  const slant = r.width / 4;
  const right = r.x + r.width;
  const bottom = r.y + r.height;
  w.outline('node', 'polygon', {
    points: [
      ...[r.x, cy, r.x + slant, r.y, right - slant, r.y],
      ...[right, cy, right - slant, bottom, r.x + slant, bottom],
    ],
    fill: c.fill,
    stroke: c.stroke,
    'stroke-width': type === 'call-conversation' ? 3.5 : 1.5,
  });
  if (type === 'sub-conversation')
    drawMarker(pen, 'collapsed', r.x + r.width / 2, bottom - 9, MARKER_SIZE, {
      line: c.stroke,
      back: c.fill,
    });
}
