/** Turns a finished drawing from flow coordinates to the page's (`types.ts`), at its origin. */
import type { Dir, Point } from '@mermaid-js/core/layout';
import { RectUnion, type Rect } from '@mermaid-js/shared/layout';
import { boxAt, boxBetween } from './measure.ts';
import type { CentredLabel, Drawing } from './types.ts';

type Move = (p: Point) => Point;

/** `length` is the drawing's along the flow, which RL and BT count from the other end. */
function turn(dir: Dir, length: number): Move {
  switch (dir) {
    case 'LR':
      return ({ x, y }) => ({ x, y });
    case 'RL':
      return ({ x, y }) => ({ x: length - x, y });
    case 'TB':
      return ({ x, y }) => ({ x: y, y: x });
    case 'BT':
      return ({ x, y }) => ({ x: y, y: length - x });
  }
}

/** The drawing with every point moved. */
function mapped({ frames, shapes, lines }: Drawing, move: Move): Drawing {
  const rect = (r: Rect): Rect =>
    boxBetween(move(r), move({ x: r.x + r.width, y: r.y + r.height }));
  const label = (l: CentredLabel): CentredLabel => ({ ...l, ...move(l) });
  return {
    frames: frames.map((f) => ({
      ...f,
      rect: rect(f.rect),
      ...(f.band && { band: rect(f.band) }),
      ...(f.title && { title: label(f.title) }),
    })),
    shapes: shapes.map((s) => ({
      ...s,
      rect: rect(s.rect),
      ...(s.label && { label: label(s.label) }),
    })),
    lines: lines.map((l) => ({
      ...l,
      points: l.points.map(move),
      ...(l.envelope && { envelope: move(l.envelope) }),
      ...(l.label && { label: label(l.label) }),
    })),
  };
}

/** The box round everything drawn, on the page. A title in a frame never leaves it. */
function bounds({ frames, shapes, lines }: Drawing): Rect {
  const box = new RectUnion();
  for (const { rect } of [...frames, ...shapes]) box.add(rect);
  for (const { points } of lines) for (const p of points) box.add({ ...p, width: 0, height: 0 });
  for (const { label } of [...shapes, ...lines])
    if (label) box.add(boxAt(label.label, label.x, label.y));
  return box.rect();
}

/** The drawing on the page, `pad` from its origin, and its size with `pad` on every side. */
export function onPage(
  drawing: Drawing,
  dir: Dir,
  length: number,
  pad: number
): Drawing & { readonly width: number; readonly height: number } {
  if (drawing.frames.length + drawing.shapes.length === 0)
    return { ...drawing, width: 2 * pad, height: 2 * pad };
  const turned = mapped(drawing, turn(dir, length));
  const { x, y, width, height } = bounds(turned);
  const placed = mapped(turned, (p) => ({ x: p.x - x + pad, y: p.y - y + pad }));
  return { ...placed, width: width + 2 * pad, height: height + 2 * pad };
}
