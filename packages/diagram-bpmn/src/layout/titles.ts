/** The room and the place of a title at the page's top inside a frame, in flow coordinates. */
import type { Dir } from '@mermaid-js/core/layout';
import type { MeasuredLabel } from '@mermaid-js/core/text';
import { sideways, type Rect } from '@mermaid-js/shared/layout';
import type { CentredLabel } from './types.ts';

/** `r` made larger by `top` on the page's top side and by `bottom` on its bottom side. */
export function grownDown(r: Rect, dir: Dir, top: number, bottom = 0): Rect {
  const more = top + bottom;
  if (sideways(dir)) return { ...r, y: r.y - top, height: r.height + more };
  // The page's top is where the flow starts in TB, and where it ends in BT.
  return { ...r, x: r.x - (dir === 'TB' ? top : bottom), width: r.width + more };
}

/** `r` made larger by `by` on every side. */
export const grown = (r: Rect, by: number): Rect => ({
  x: r.x - by,
  y: r.y - by,
  width: r.width + 2 * by,
  height: r.height + 2 * by,
});

/** A title at the page's top left inside `r`. */
export function titleIn(r: Rect, label: MeasuredLabel, dir: Dir): CentredLabel {
  const right = 10 + label.width / 2;
  const down = 5 + label.height / 2;
  if (sideways(dir))
    return { label, x: dir === 'LR' ? r.x + right : r.x + r.width - right, y: r.y + down };
  return { label, x: dir === 'TB' ? r.x + down : r.x + r.width - down, y: r.y + right };
}
