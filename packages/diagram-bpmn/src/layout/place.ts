/**
 * Places the units of one or more processes: `layers.ts` gives each its column, the same for
 * every pool, and `rows.ts` its height in its lane. A lane is then as thick as what is in it, and
 * the lanes stand in the order they were written.
 */
import type { Rect } from '@mermaid-js/shared/layout';
import type { BpmnContainer, BpmnElement, BpmnFlow } from '../model.ts';
import { parentOf } from '../parser/structure.ts';
import { BandStacker } from './bands.ts';
import { apart, Columns, type Link } from './columns.ts';
import { layers, type LayerEdge } from './layers.ts';
import type { Measure } from './measure.ts';
import { M } from './metrics.ts';
import { RowPlacer } from './rows.ts';
import { grownDown, titleIn } from './titles.ts';
import type { LeafLane, Process, Tree, Unit } from './tree.ts';
import type { Frame, Sheet } from './types.ts';
import { addMoved, UnitSizer, type PlacedInside, type SizedUnit } from './units.ts';

/** One leaf lane, laid out: how thick its contents are, and they themselves from their top left. */
export interface Band {
  readonly lane: LeafLane;
  readonly height: number;
  emit(sheet: Sheet, x: number, y: number): void;
}

export interface PlacedProcesses {
  /** The bands of each process, in the order given. */
  readonly processes: readonly (readonly Band[])[];
  /** How long the longest band is along the flow. */
  readonly width: number;
}

/** The border of a group, with its title inside. */
export function groupFrame(element: BpmnContainer, rect: Rect, m: Measure): Frame {
  if (!element.label) return { element, rect };
  const title = m.label(element, Infinity, M.smallFont);
  return { element, rect, title: titleIn(rect, title, m.dir) };
}

export class Placer {
  private readonly sizer: UnitSizer;

  constructor(
    private readonly tree: Tree,
    private readonly flows: readonly BpmnFlow[],
    private readonly m: Measure
  ) {
    this.sizer = new UnitSizer(m, (unit) => this.inside(unit));
  }

  /** The process in an open sub-process: one band, or its lanes with their title bands. */
  private inside(unit: Unit): PlacedInside {
    const process = unit.inside!;
    const { processes, width } = this.place([process]);
    const bands = processes[0]!;
    if (process.lanes.every((l) => !l.lane)) return { ...bands[0]!, width };
    const own: Sheet = { frames: [], shapes: [] };
    const stacker = new BandStacker([process], width, this.m, own);
    const height = stacker.stack(process, bands, 0);
    return { width: stacker.end, height, emit: (sheet, x, y) => addMoved(sheet, own, x, y) };
  }

  place(processes: readonly Process[]): PlacedProcesses {
    const units = processes.flatMap((p) => p.lanes.flatMap((l) => l.units));
    const sized = new Map(units.map((u) => [u.element.id, this.sizer.size(u)] as const));
    const { edges, links } = this.ways(sized);
    const columnOf = layers([...sized.keys()], edges);
    const joined = new Set(edges.flatMap((e) => [e.from, e.to]));
    for (const p of processes) for (const lane of p.lanes) apart(lane, joined, columnOf);
    const columns = new Columns(columnOf, sized.values(), links);
    // Only a title over the flow takes room across it.
    const rows = new RowPlacer(columnOf, links, this.m.flat ? M.frameTitle / 2 : 0);
    const band = (lane: LeafLane): Band => {
      const here = lane.units.map((u) => sized.get(u.element.id)!);
      return this.band(lane, here, rows, columns);
    };
    return { processes: processes.map((p) => p.lanes.map(band)), width: columns.length };
  }

  /** The unit at this level that `id` is part of, however deep it is. */
  private unitAt(id: string, here: ReadonlyMap<string, SizedUnit>): string | undefined {
    const { byId, unitOf } = this.tree;
    for (let e: BpmnElement | undefined = byId.get(id); e; e = parentOf(e, byId)) {
      const unit = unitOf.get(e.id)?.element.id;
      if (unit !== undefined && here.has(unit)) return unit;
    }
    return undefined;
  }

  /** The flows between units of this level: all of them for the columns, the ways for the rows. */
  private ways(here: ReadonlyMap<string, SizedUnit>): { edges: LayerEdge[]; links: Link[] } {
    const edges: LayerEdge[] = [];
    const links: Link[] = [];
    for (const f of this.flows) {
      const from = this.unitAt(f.source, here);
      const to = this.unitAt(f.target, here);
      if (from === undefined || to === undefined || from === to) continue;
      const border = this.tree.byId.get(f.source)!.type === 'boundary';
      // The association of a compensation event leads on, as a sequence flow does.
      const leads = f.kind === 'sequence' || (f.kind === 'association' && border);
      edges.push({ from, to, span: leads ? 1 : 0 });
      if (leads) links.push({ from, to, border, label: this.labelLength(f) });
    }
    return { edges, links };
  }

  private labelLength(f: BpmnFlow): number {
    return f.label ? this.m.turn(this.m.label(f, M.flowLabel, M.smallFont)).width : 0;
  }

  private band(
    lane: LeafLane,
    units: readonly SizedUnit[],
    rows: RowPlacer,
    columns: Columns
  ): Band {
    const { m } = this;
    const { heights, groups } = rows.rows(units);
    const placed = units.map((u) => ({
      u,
      x: columns.middle(u),
      y: heights.get(u.unit.element.id)!,
    }));
    const top = Math.min(...placed.map((p) => p.y - p.u.above), ...groups.map((g) => g.top));
    const bottom = Math.max(...placed.map((p) => p.y + p.u.below), ...groups.map((g) => g.bottom));
    if (placed.length === 0) return { lane, height: 0, emit: () => undefined };
    return {
      lane,
      height: bottom - top,
      emit: (sheet, x, y) => {
        for (const g of groups) {
          const box = columns.round(g);
          // Along the flow, the title's room was not kept by the rows.
          const rect = g.group.label && !m.flat ? grownDown(box, m.dir, M.frameTitle / 2) : box;
          const at = { ...rect, x: rect.x + x, y: rect.y + y - top };
          sheet.frames.push(groupFrame(g.group, at, m));
        }
        for (const p of placed) p.u.emit(sheet, p.x + x, p.y + y - top);
      },
    };
  }
}
