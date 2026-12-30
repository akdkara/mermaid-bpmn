/** Draws the borders with elements inside: pools, lanes, open sub-processes and groups. */
import { rotate } from '@mermaid-js/core/svg';
import { M } from '../layout/metrics.ts';
import type { Frame } from '../layout/types.ts';
import { DASH, type Pen } from './paint.ts';
import { drawMarker } from './glyphs.ts';
import { activityBorder, drawLabel, drawMarkers } from './shapes.ts';

export function drawFrame(pen: Pen, f: Frame): void {
  const { w, c } = pen;
  const { element: e, rect } = f;
  w.open('g', { class: `bpmn-${e.type}`, 'data-id': e.id, 'data-ast': e.ast });
  if (e.kind === 'activity') {
    activityBorder(pen, e, rect, true);
    drawMarkers(pen, e, rect, false);
    drawLabel(pen, f.title, { fill: c.lineText });
  } else if (e.type === 'group') {
    w.outline('group', 'rect', {
      ...rect,
      rx: 8,
      ry: 8,
      fill: 'none',
      stroke: c.artifactStroke,
      'stroke-width': 1.5,
      'stroke-dasharray': DASH.group,
    });
    drawLabel(pen, f.title, { fill: c.lineText, 'font-size': M.smallFont });
  } else drawBanded(pen, f);
  w.close();
}

/** A pool or a lane, with its title in a band. */
function drawBanded(pen: Pen, f: Frame): void {
  const { w, c } = pen;
  const { element: e, rect, band, title } = f;
  const paint = { stroke: c.poolStroke, 'stroke-width': 1.2 };
  w.outline('group', 'rect', { ...rect, fill: c.poolFill, ...paint });
  if (band && title) {
    w.outline('part', 'rect', { ...band, fill: c.bandFill, ...paint });
    const turn = title.turned ? { transform: rotate(-90, title.x, title.y) } : {};
    drawLabel(pen, title, { fill: c.bandText, ...turn });
  }
  if (e.modifiers.includes('multi-instance'))
    drawMarker(pen, 'multi-instance', rect.x + rect.width / 2, rect.y + rect.height - 9, 12, {
      line: c.poolStroke,
      back: c.poolFill,
    });
}
