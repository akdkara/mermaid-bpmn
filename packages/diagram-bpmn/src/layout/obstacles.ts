/** What routes go round: the symbols and title bands, the frames, and the labels. */
import type { Rect } from '@mermaid-js/shared/layout';
import type { Measure } from './measure.ts';
import type { CentredLabel, Frame, Sheet } from './types.ts';

export interface Obstacles {
  /** The box of every symbol, pool and open sub-process, by element id. */
  readonly rects: ReadonlyMap<string, Rect>;
  /** What no route runs through. */
  readonly boxes: readonly Rect[];
  /** Pools and open sub-processes, the outer before the inner, and the number of each by id. */
  readonly zones: readonly Rect[];
  readonly zoneOf: ReadonlyMap<string, number>;
  /** The borders of the frames, each a line: no route runs along one, no label stands on one. */
  readonly borders: readonly Rect[];
  /** What a route avoids where it can. */
  readonly labels: Rect[];
}

const inside = (l: CentredLabel, r: Rect): boolean =>
  l.x >= r.x && l.x <= r.x + r.width && l.y >= r.y && l.y <= r.y + r.height;

/** The four sides of `r`, each a rectangle with no thickness. */
const sidesOf = (r: Rect): Rect[] => [
  { ...r, width: 0 },
  { ...r, height: 0 },
  { ...r, x: r.x + r.width, width: 0 },
  { ...r, y: r.y + r.height, height: 0 },
];

const area = (r: Rect): number => r.width * r.height;

/** Whether a frame keeps the flow of others out: a lane and a group do not. */
const isZone = ({ element }: Frame): boolean => element.type !== 'lane' && element.type !== 'group';

/** `Grid.zone` outside every pool. */
export const OUTSIDE = 0;

export function obstaclesOf({ frames, shapes }: Sheet, m: Measure): Obstacles {
  const zones = frames.filter(isZone).sort((a, b) => area(b.rect) - area(a.rect));
  const titles = frames.filter((f) => !f.band).map((f) => f.title);
  const outside = shapes.map(({ rect, label }) =>
    label && !inside(label, rect) ? label : undefined
  );
  return {
    rects: new Map([...zones, ...shapes].map((x) => [x.element.id, x.rect])),
    boxes: [
      ...shapes.map((s) => s.rect),
      // A closed pool is all band; it is a zone, and its flows end on its border.
      ...frames.flatMap(({ band, rect }) => (band && band.width < rect.width ? [band] : [])),
    ],
    zones: zones.map((z) => z.rect),
    zoneOf: new Map(zones.map((z, i) => [z.element.id, i + 1])),
    borders: frames.flatMap((f) => sidesOf(f.rect)),
    labels: [...titles, ...outside].flatMap((l) => (l ? [m.labelBox(l)] : [])),
  };
}
