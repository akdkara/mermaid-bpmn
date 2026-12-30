/**
 * The BPMN layout: the pools under each other (side by side when the flow runs down), each with
 * its lanes, the conversations between them, then the routes. `types.ts` explains the coordinates.
 *
 * It does not use core's `swimlane` engine, which knows lanes but neither pools nor events on a
 * border, and which bends the main path to balance a lane.
 */
import { unionRects } from '@mermaid-js/shared/layout';
import { placeTitle } from '@mermaid-js/shared/svg/document';
import type { BpmnElement, BpmnModel } from '../model.ts';
import { BandStacker } from './bands.ts';
import { conversationRows } from './conversations.ts';
import { Measure, type BpmnLayoutContext } from './measure.ts';
import { M } from './metrics.ts';
import { onPage } from './page.ts';
import { groupFrame, Placer } from './place.ts';
import { Router } from './route.ts';
import { grown, grownDown } from './titles.ts';
import { buildTree, type Tree } from './tree.ts';
import type { BpmnLayout, Sheet } from './types.ts';

export type { BpmnLayout } from './types.ts';
export type { BpmnLayoutContext } from './measure.ts';

export function layoutBpmn(model: BpmnModel, ctx: BpmnLayoutContext): BpmnLayout {
  const m = new Measure(model.direction, ctx);
  const tree = buildTree(model);
  const { participants } = tree;
  const sheet: Sheet = { frames: [], shapes: [] };

  const placed = new Placer(tree, model.flows, m).place(participants);
  const rows = conversationRows(tree, model.flows, m);
  const length = Math.max(placed.width, ...[...rows.values()].map((r) => r.width));
  const stacker = new BandStacker(participants, length, m, sheet);
  let y = 0;
  const converse = (after: number): void => {
    const row = rows.get(after);
    if (!row) return;
    y += M.poolGap;
    row.emit(sheet, stacker.start, stacker.end, y);
    y += row.height;
  };
  participants.forEach((p, i) => {
    if (i > 0) y += M.poolGap;
    y = stacker.stack(p, placed.processes[i]!, y);
    converse(i);
  });
  if (participants.length === 0) converse(0);
  for (const e of model.elements) spanningGroup(e, sheet, tree, m);

  const lines = new Router(sheet, tree, model.flows, m, ctx.limits.maxLayoutWork).route();
  const page = onPage({ ...sheet, lines }, model.direction, stacker.end, M.padding);
  const title = placeTitle(model.title, page.width, M.titleMargin, ctx, M.titleSize);
  return { ...page, ...(title && { title }) };
}

/**
 * A group that names members with `over`: a border round them, what is attached to them and their
 * labels, wherever they are.
 */
function spanningGroup(e: BpmnElement, sheet: Sheet, { hosts }: Tree, m: Measure): void {
  if (e.kind !== 'container' || !e.over) return;
  const members = new Set(e.over);
  const isIn = ({ id }: BpmnElement): boolean =>
    members.has(id) || members.has(hosts.get(id) ?? '');
  const boxes = [
    ...sheet.frames.filter((f) => isIn(f.element)).map((f) => f.rect),
    ...sheet.shapes
      .filter((s) => isIn(s.element))
      .flatMap((s) => (s.label ? [s.rect, m.labelBox(s.label)] : [s.rect])),
  ].map((r) => grown(r, M.groupPad));
  // Its border may be there already, round the members in its block.
  const own = sheet.frames.findIndex((f) => f.element === e);
  if (own >= 0) boxes.push(...sheet.frames.splice(own, 1).map((f) => f.rect));
  if (boxes.length === 0) return;
  const box = unionRects(boxes);
  sheet.frames.push(groupFrame(e, e.label ? grownDown(box, m.dir, M.frameTitle / 2) : box, m));
}
