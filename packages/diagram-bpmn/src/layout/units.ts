/**
 * Sizes a unit and lays out its parts round its centre: the symbol, its label, its boundary events
 * on the side after the flow (below in LR), and what is attached to it on the other. An open
 * sub-process is as large as the process in it, so the outside never sees the inside.
 */
import type { Point, Size } from '@mermaid-js/core/layout';
import type { MeasuredLabel } from '@mermaid-js/core/text';
import type { Rect } from '@mermaid-js/shared/layout';
import type { BpmnActivity } from '../model.ts';
import { boxAt, type Measure } from './measure.ts';
import { M } from './metrics.ts';
import { grown, grownDown, titleIn } from './titles.ts';
import type { Unit } from './tree.ts';
import type { CentredLabel, Shape, Sheet } from './types.ts';

/** A process laid out from its own origin. */
export interface PlacedInside extends Size {
  emit(sheet: Sheet, x: number, y: number): void;
}

export interface SizedUnit {
  readonly unit: Unit;
  readonly width: number;
  /** How far it reaches from its centre, before and after across the flow. */
  readonly above: number;
  readonly below: number;
  emit(sheet: Sheet, x: number, y: number): void;
}

/** The parts on one side of a symbol, from the middle of that side; `reach` is how far they go. */
interface Side {
  readonly width: number;
  readonly reach: number;
  readonly shapes: readonly Shape[];
}

const NOTHING: Side = { width: 0, reach: 0, shapes: [] };

const by = <T extends Point>(p: T, x: number, y: number): T => ({ ...p, x: p.x + x, y: p.y + y });

/** A shape with its label, moved. */
const moved = ({ element, rect, label }: Shape, x: number, y: number): Shape => ({
  element,
  rect: by(rect, x, y),
  ...(label && { label: by(label, x, y) }),
});

/** Adds to `sheet` what is on another, moved. */
export function addMoved(sheet: Sheet, { frames, shapes }: Sheet, x: number, y: number): void {
  for (const { element, rect, band, title } of frames)
    sheet.frames.push({
      element,
      rect: by(rect, x, y),
      ...(band && { band: by(band, x, y) }),
      ...(title && { title: by(title, x, y) }),
    });
  sheet.shapes.push(...shapes.map((s) => moved(s, x, y)));
}

export class UnitSizer {
  constructor(
    private readonly m: Measure,
    /** Lays out what is inside an open sub-process. */
    private readonly inside: (unit: Unit) => PlacedInside
  ) {}

  size(unit: Unit): SizedUnit {
    const { element } = unit;
    const { size, inside, beside } = this.m.symbol(element);
    const border = this.border(unit);
    const open = unit.inside && this.open(unit, inside!);
    const symbol = open ?? size;
    const box = boxAt({
      width: Math.max(symbol.width, border.width),
      height: symbol.height,
    });
    const half = box.height / 2;
    // A gateway's label is over it, out of the way of the paths that leave below.
    const over = element.kind === 'gateway';
    const outer = beside && this.outer(beside, over ? -half : half);
    const reach = outer ? outer.reach : 0;
    const attached = this.attached(unit);
    const above = half + (over ? reach : 0);
    const label = inside ? { label: inside, x: 0, y: 0 } : outer?.label;
    const shape: Shape = { element, rect: box, ...(label ? { label } : {}) };
    return {
      unit,
      width: Math.max(box.width, outer?.width ?? 0, attached.width),
      above: above + attached.reach,
      below: half + Math.max(over ? 0 : reach, border.reach),
      emit: (sheet, x, y) => {
        if (open) open.emit(sheet, x + box.x, y + box.y, box);
        else sheet.shapes.push(moved(shape, x, y));
        for (const s of border.shapes) sheet.shapes.push(moved(s, x + box.x, y + half));
        for (const s of attached.shapes) sheet.shapes.push(moved(s, x, y - above));
      },
    };
  }

  /** An open sub-process: the process in it, its title over that and its markers under it. */
  private open(
    unit: Unit,
    title: MeasuredLabel
  ): Size & { emit(sheet: Sheet, x: number, y: number, box: Size): void } {
    const { dir } = this.m;
    const element = unit.element as BpmnActivity;
    const inner = this.inside(unit);
    const markers = element.modifiers.length > 0 ? M.markerRow : 0;
    // Boundary events reach into the border.
    const border = unit.border.length > 0 ? M.event / 2 : 0;
    const content = { x: 0, y: 0, width: inner.width, height: inner.height };
    const room = grownDown(grown(content, M.framePad), dir, M.frameTitle, markers);
    const least = this.m.turn({ width: title.width + 2 * M.framePad, height: 0 });
    return {
      width: Math.max(room.width, least.width),
      height: Math.max(room.height + border, least.height),
      emit: (sheet, x, y, box) => {
        const rect: Rect = { x, y, width: box.width, height: box.height };
        sheet.frames.push({ element, rect, title: titleIn(rect, title, dir) });
        const spareX = (box.width - room.width) / 2;
        const spareY = (box.height - border - room.height) / 2;
        inner.emit(sheet, x + spareX - room.x, y + spareY - room.y);
      },
    };
  }

  /** A label outside the side at `edge`: before the flow when that is negative, else after. */
  private outer(
    label: MeasuredLabel,
    edge: number
  ): { label: CentredLabel; width: number; reach: number } {
    const { width, height } = this.m.turn(label);
    const y = edge + Math.sign(edge) * (M.labelGap + height / 2);
    return { label: { label, x: 0, y }, width, reach: M.labelGap + height };
  }

  /** The boundary events, in a row from the start of the side; each label is beside its event. */
  private border({ border }: Unit): Side {
    if (border.length === 0) return NOTHING;
    const shapes: Shape[] = [];
    let x: number = M.labelGap;
    let reach = M.event / 2;
    for (const element of border) {
      const { size, beside } = this.m.symbol(element);
      const rect = boxAt(size, x + size.width / 2, 0);
      x += size.width;
      if (beside) {
        const text = this.m.turn(beside);
        const label = {
          label: beside,
          x: x + M.labelGap + text.width / 2,
          y: M.labelGap + text.height / 2,
        };
        shapes.push({ element, rect, label });
        x += M.labelGap + text.width;
        reach = Math.max(reach, M.labelGap + text.height);
      } else shapes.push({ element, rect });
      x += M.besideGap;
    }
    return { width: x, reach, shapes };
  }

  /** The artifacts, in a row beyond the side before the flow, each with its label over it. */
  private attached(unit: Unit): Side {
    if (unit.attached.length === 0) return NOTHING;
    const parts = unit.attached.map((element) => {
      const { size, inside, beside } = this.m.symbol(element);
      const outer = beside && this.outer(beside, -size.height);
      const width = Math.max(size.width, outer?.width ?? 0);
      const label = inside ? { label: inside, x: 0, y: -size.height / 2 } : outer?.label;
      const shape = { element, rect: boxAt(size, 0, -size.height / 2), ...(label && { label }) };
      return { shape, width, reach: size.height + (outer?.reach ?? 0) };
    });
    const width = parts.reduce((sum, p) => sum + p.width + M.besideGap, -M.besideGap);
    let x = -width / 2;
    const shapes = parts.map((p) => {
      const at = x + p.width / 2;
      x += p.width + M.besideGap;
      return moved(p.shape, at, -M.artifactGap);
    });
    return { width, reach: M.artifactGap + Math.max(...parts.map((p) => p.reach)), shapes };
  }
}
