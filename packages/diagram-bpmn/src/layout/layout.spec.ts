/**
 * What every BPMN drawing keeps to, whatever is in it: checked on models made at random from a
 * seed, so a failure names the model that shows it. Then what single rules of the layout do.
 */
import { describe, expect, it } from 'vitest';
import type { Rect } from '@mermaid-js/shared/layout';
import { clipSegment } from '@mermaid-js/shared/layout/segment-clip';
import { nonFinite, rectInside, rectsOverlap } from '@mermaid-js/shared/testing/layout-invariants';
import { renderBpmnForTest } from '../render/harness.ts';
import { M } from './metrics.ts';
import { randomModel } from './random-model.ts';
import type { BpmnLayout, Line } from './types.ts';

/** Half a pixel: columns and rows are not rounded. */
const NEAR = 0.5;

const layoutOf = async (body: string): Promise<BpmnLayout> =>
  (await renderBpmnForTest(body.startsWith('bpmn') ? body : `bpmn\n${body}`)).layout;

function rectOf({ frames, shapes }: BpmnLayout, id: string): Rect {
  return [...frames, ...shapes].find((x) => x.element.id === id)!.rect;
}

/** The symbols that overlap, and what is outside the frame it belongs in. */
function misplaced({ shapes, frames }: BpmnLayout): string[] {
  const out: string[] = [];
  const steps = shapes.filter((s) => s.element.type !== 'boundary');
  const all = [...frames, ...steps];
  const bands = frames.filter((f) => f.element.type === 'pool' || f.element.type === 'lane');
  const apart = (list: readonly (typeof all)[number][]): void =>
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1))
        if (rectsOverlap(a.rect, b.rect, NEAR))
          out.push(`${a.element.id} overlaps ${b.element.id}`);
    });
  apart(steps);
  for (const { element } of bands) apart(bands.filter((b) => b.element.parent === element.parent));
  const byId = new Map(all.map((x) => [x.element.id, x]));
  for (const { element, rect } of all) {
    const parent = byId.get(element.parent ?? '');
    if (parent && !rectInside(rect, parent.rect, NEAR))
      out.push(`${element.id} is outside ${parent.element.id}`);
  }
  return out;
}

/** The legs that are not square, and those that run through a symbol they do not join. */
function misrouted({ shapes, lines }: BpmnLayout): string[] {
  const out: string[] = [];
  const legs = ({ flow, points }: Line): void =>
    points.slice(1).forEach((b, i) => {
      const a = points[i]!;
      const d = { x: b.x - a.x, y: b.y - a.y };
      if (d.x !== 0 && d.y !== 0) out.push(`${flow.id} is not square`);
      for (const { element, rect } of shapes) {
        const { x, y, width, height } = rect;
        const sides = { x0: x + 1, y0: y + 1, x1: x + width - 1, y1: y + height - 1 };
        if (element.id !== flow.source && element.id !== flow.target && clipSegment(a, d, sides))
          out.push(`${flow.id} runs through ${element.id}`);
      }
    });
  lines.forEach(legs);
  return out;
}

const broken = (layout: BpmnLayout): string[] => {
  const bad: string[] = [];
  const { width, height, frames, shapes, lines } = layout;
  for (const [name, rects] of Object.entries({ frames, shapes }))
    nonFinite(
      rects.map((r) => r.rect),
      name,
      bad
    );
  nonFinite([width, height, lines.map((l) => l.points)], 'page', bad);
  return [...bad, ...misplaced(layout), ...misrouted(layout)];
};

describe('BPMN layout', () => {
  it.each(Array.from({ length: 60 }, (_, i) => i + 1))('keeps its rules on model %i', async (n) => {
    const src = randomModel(n);
    expect(broken(await layoutOf(src)), src).toEqual([]);
  });

  it('keeps the longest way level, and what branches off it beside it', async () => {
    const layout = await layoutOf(
      'start s\ntask a\nxor g\ntask b\nend e\nend x\ns --> a --> g --> b --> e\ng --> x'
    );
    const middle = (id: string): number => {
      const { y, height } = rectOf(layout, id);
      return Math.round(y + height / 2);
    };
    expect(new Set(['s', 'a', 'g', 'b', 'e'].map(middle)).size).toBe(1);
    expect(middle('x')).toBeGreaterThan(middle('g'));
  });

  it('keeps pools and lanes in the order they were written', async () => {
    const layout = await layoutOf(
      'pool p\n  lane l1\n    task a\n  lane l2\n    task b\npool q\n  task c\nb --> a\nc -.-> a'
    );
    const tops = ['p', 'l1', 'l2', 'q'].map((id) => rectOf(layout, id).y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });

  it('divides an open sub-process into its lanes, one under the other', async () => {
    const layout = await layoutOf(
      'subprocess s "Check"\n  lane l1 "Clerk"\n    task a\n  lane l2 "Manager"\n    task b\na --> b'
    );
    const [s, l1, l2, b] = ['s', 'l1', 'l2', 'b'].map((id) => rectOf(layout, id));
    expect(broken(layout)).toEqual([]);
    expect(rectInside(l1!, s!, NEAR) && rectInside(b!, l2!, NEAR)).toBe(true);
    expect(l2!.y).toBeCloseTo(l1!.y + l1!.height);
  });

  it('leaves room for the icon of a task over a name of several lines', async () => {
    const layout = await layoutOf('user task t "Match the payment to the invoice"');
    const { rect, label } = layout.shapes[0]!;
    // The icon ends 20.5 px under the top (`drawActivity`).
    expect(label!.y - label!.label.height / 2 - rect.y).toBeGreaterThanOrEqual(20.5);
  });

  it('makes a pool and every lane in it thick enough for their titles', async () => {
    const long = 'A department with a rather long name that has to wrap';
    const layout = await layoutOf(
      `pool p "${long}"\n  lane outer "${long}"\n    lane a\n      task t\n    lane b\n      task u`
    );
    for (const { rect, band, title } of layout.frames) {
      if (!title || !band) continue;
      expect(title.label.width).toBeLessThanOrEqual(rect.height);
      expect(title.label.height).toBeLessThanOrEqual(band.width);
    }
  });

  it('gives each message on an activity a place of its own', async () => {
    const layout = await layoutOf(
      'pool p\n  task t\npool q\n  receive task a\n  receive task b\nt -.-> a\nt -.-> b'
    );
    const starts = layout.lines.map((l) => l.points[0]!.x);
    expect(new Set(starts).size).toBe(2);
  });

  it('gives each path out of a gateway a side of its own', async () => {
    const layout = await layoutOf('xor g\ntask a\ntask b\ntask c\ng --> a\ng --> b\ng --> c');
    const starts = layout.lines.map(({ points: [p] }) => `${p!.x} ${p!.y}`);
    expect(new Set(starts).size).toBe(3);
  });

  it('does not cross two paths of a gateway that need not cross', async () => {
    const { lines } = await layoutOf(
      'lane one\n  xor g\nlane two\n  task near\nlane three\n  end far\ng -- no --> near\ng -- yes --> far\nnear --> far'
    );
    const path = (id: string) => lines.find((l) => l.flow.label === id)!.points;
    const [no, yes] = [path('no'), path('yes')];
    // The one to the nearer lane leaves downwards, the other ahead.
    expect(no[1]!.x).toBe(no[0]!.x);
    expect(yes[1]!.y).toBe(yes[0]!.y);
  });

  it('puts the label of a path past the part it shares with another', async () => {
    const body = 'start s\ntask a\ntask b\ns -- one --> a\ns -- two --> b';
    const { lines } = await layoutOf(body);
    const [one, two] = lines.map((l) => l.label!);
    expect(Math.hypot(one!.x - two!.x, one!.y - two!.y)).toBeGreaterThan(10);
  });

  it('keeps the label of a message off its envelope', async () => {
    const { lines } = await layoutOf(
      'pool p\n  task a\npool q\n  task b\na -. question .-> b message\nb -. answer .-> a reply'
    );
    for (const { label, envelope } of lines) {
      const { width, height } = label!.label;
      const apart = {
        x: Math.abs(label!.x - envelope!.x) - width / 2,
        y: Math.abs(label!.y - envelope!.y) - height / 2,
      };
      expect(Math.max(apart.x, apart.y)).toBeGreaterThanOrEqual(M.envelope.width / 2);
    }
  });

  it('leaves a line to see before every arrowhead', async () => {
    const { lines } = await layoutOf(
      'lane l\n  task a\n  xor g\n  task b\nlane m\n  task c\n  task d\na --> g --> b\ng --> c --> d\nd --> a'
    );
    for (const { points } of lines) {
      const [from, to] = [points.at(-2)!, points.at(-1)!];
      expect(Math.abs(from.x - to.x) + Math.abs(from.y - to.y)).toBeGreaterThan(20);
    }
  });

  it('gives a conditional path a start of its own, so that its mark is on no other', async () => {
    const { lines } = await layoutOf('task a\ntask b\ntask c\na --> b\na --> c conditional');
    const [one, two] = lines.map(({ points: [p] }) => `${p!.x} ${p!.y}`);
    expect(one).not.toBe(two);
  });

  it('draws every flow when it may not look for routes any more', async () => {
    const src = `bpmn\ntask a\ntask b\ntask c\na --> b --> c\nc --> a`;
    const { layout } = await renderBpmnForTest(src, {
      config: { limits: { maxLayoutWork: 1 } },
    });
    expect(layout.lines).toHaveLength(3);
    for (const { points } of layout.lines) expect(points.length).toBeGreaterThanOrEqual(2);
  });

  it('draws a header alone, and a pool alone', async () => {
    expect((await layoutOf('bpmn')).shapes).toEqual([]);
    expect((await layoutOf('pool p "Shop"')).frames).toHaveLength(1);
  });
});
