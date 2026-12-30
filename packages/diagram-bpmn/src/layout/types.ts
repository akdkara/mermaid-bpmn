/**
 * What the layout hands the renderer: boxes, labels and routes in the page's own x and y.
 *
 * Inside the layout everything is in *flow* coordinates: `x` (and a box's `width`) runs along the
 * flow and `y` (and `height`) across it, whatever the direction. `page.ts` turns the finished
 * drawing to LR, RL, TB or BT, so the other files ask for the direction only where the page's top
 * matters: a text does not turn with the flow, and a title is at the top.
 */
import type { MeasuredLabel } from '@mermaid-js/core/text';
import type { Point } from '@mermaid-js/core/layout';
import type { Rect } from '@mermaid-js/shared/layout';
import type { PlacedTitle } from '@mermaid-js/shared/svg/document';
import type { BpmnActivity, BpmnContainer, BpmnElement, BpmnFlow } from '../model.ts';

/** A label centred on a point; `turned` reads from bottom to top. */
export interface CentredLabel extends Point {
  readonly label: MeasuredLabel;
  readonly turned?: boolean;
}

/** A pool, a lane, a group or an open sub-process: a border with others inside. */
export interface Frame {
  readonly element: BpmnContainer | BpmnActivity;
  readonly rect: Rect;
  /** The band a pool or a lane has its title in: all of a pool that shows no process. */
  readonly band?: Rect;
  readonly title?: CentredLabel;
}

/** An element with a symbol of its own. */
export interface Shape {
  readonly element: BpmnElement;
  readonly rect: Rect;
  readonly label?: CentredLabel;
}

export interface Line {
  readonly flow: BpmnFlow;
  /** Corners and ends: every leg but an attached artifact's runs along `x` or `y`. */
  readonly points: readonly Point[];
  readonly label?: CentredLabel;
  /** The middle of a message flow's envelope. */
  readonly envelope?: Point;
}

export interface Drawing {
  readonly frames: readonly Frame[];
  readonly shapes: readonly Shape[];
  readonly lines: readonly Line[];
}

/** What the layout adds shapes and frames to while it places them. */
export interface Sheet {
  readonly frames: Frame[];
  readonly shapes: Shape[];
}

export interface BpmnLayout extends Drawing {
  /** The drawing's own size; the title stands over it. */
  readonly width: number;
  readonly height: number;
  readonly title?: PlacedTitle;
}
