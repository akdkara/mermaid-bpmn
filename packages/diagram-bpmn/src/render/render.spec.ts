import { describe, expect, it } from 'vitest';
import { assertInert } from '@mermaid-js/core/svg';
import { renderBpmnForTest } from './harness.ts';

const draw = async (body: string): Promise<string> =>
  (await renderBpmnForTest(`bpmn\n${body}`)).svg;

/** The markup of the element with this id. */
function part(svg: string, id: string): string {
  const from = svg.indexOf(`data-id="${id}"`);
  expect(from).toBeGreaterThan(0);
  return svg.slice(from, svg.indexOf('</g>', from));
}

const count = (text: string, what: string): number => text.split(what).length - 1;

describe('BPMN renderer', () => {
  it('draws one ring for a start, two for an intermediate and a thick one for an end', async () => {
    const svg = await draw('start s\nthrow m\nend e');
    expect(count(part(svg, 's'), '<circle')).toBe(1);
    expect(count(part(svg, 'm'), '<circle')).toBe(2);
    expect(part(svg, 'e')).toContain('stroke-width="3.5"');
  });

  it('dashes the rings of an event that does not interrupt', async () => {
    const svg = await draw('task t\n  boundary timer a\n  boundary timer b non-interrupting');
    expect(part(svg, 'a')).not.toContain('stroke-dasharray');
    expect(count(part(svg, 'b'), 'stroke-dasharray')).toBe(2);
  });

  it('draws a call thick, a transaction double and an event sub-process dotted', async () => {
    const svg = await draw('call c\ntransaction t\nevent subprocess s');
    expect(part(svg, 'c')).toContain('stroke-width="3.5"');
    expect(count(part(svg, 't'), '<rect')).toBe(2);
    expect(part(svg, 's')).toContain('stroke-dasharray');
  });

  it('dashes a message flow and leaves a sequence flow solid', async () => {
    const svg = await draw('pool p\n  task a\n  task b\npool q\na --> b\na -.-> q');
    expect(part(svg, 'e:a&gt;b')).not.toContain('stroke-dasharray');
    expect(part(svg, 'e:a&gt;q')).toContain('stroke-dasharray');
  });

  it('escapes the text it draws', async () => {
    const svg = await draw('task t "<script>alert(1)</script> & co"');
    expect(svg).not.toContain('<script');
    expect(() => assertInert(svg)).not.toThrow();
  });
});
