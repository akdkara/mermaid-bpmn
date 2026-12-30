/**
 * The structure of a model: which process each element is part of, its lane, what sits on its
 * border and what is attached to it. The layout places a *unit* at a time: a step of the flow
 * with its boundary events and the artifacts first associated with it.
 */
import type { BpmnArtifact, BpmnContainer, BpmnElement, BpmnModel } from '../model.ts';
import { isStep, processOf } from '../parser/structure.ts';

/** One lane of a process, or the whole of a process without lanes (`lane` undefined). */
export interface LeafLane {
  readonly lane?: BpmnContainer;
  /** The lanes round it, outermost first, itself last. */
  readonly path: readonly BpmnContainer[];
  readonly units: Unit[];
}

export interface Unit {
  readonly element: BpmnElement;
  /** Its boundary events. */
  readonly border: BpmnElement[];
  readonly attached: BpmnArtifact[];
  /** The process inside, when it is an open sub-process. */
  readonly inside?: Process;
  /** The groups round it, outermost first. */
  readonly groups: readonly BpmnContainer[];
}

/** What a pool or an open sub-process holds. */
export interface Process {
  /** The pool; undefined for a sub-process and for a process outside every pool. */
  readonly owner?: BpmnContainer;
  readonly lanes: readonly LeafLane[];
}

export interface Tree {
  /** Pools in source order, and a process outside them where its first element comes. */
  readonly participants: readonly Process[];
  readonly conversations: readonly BpmnElement[];
  readonly byId: ReadonlyMap<string, BpmnElement>;
  /** The unit each step, boundary event and attached artifact is in. */
  readonly unitOf: ReadonlyMap<string, Unit>;
  /** The element an artifact is attached to. */
  readonly hosts: ReadonlyMap<string, string>;
}

class Builder {
  readonly byId = new Map<string, BpmnElement>();
  readonly unitOf = new Map<string, Unit>();
  readonly hosts = new Map<string, string>();
  private readonly kids = new Map<string | undefined, BpmnElement[]>();

  constructor(private readonly model: BpmnModel) {
    for (const e of model.elements) {
      this.byId.set(e.id, e);
      const list = this.kids.get(e.parent);
      if (list) list.push(e);
      else this.kids.set(e.parent, [e]);
    }
    for (const { kind, source, target } of model.flows)
      if (kind === 'association') {
        this.host(source, target);
        this.host(target, source);
      }
  }

  private children(id: string | undefined): readonly BpmnElement[] {
    return this.kids.get(id) ?? [];
  }

  /** The first association of an artifact with a step of its own process says where it stands. */
  private host(artifact: string, other: string): void {
    const a = this.byId.get(artifact);
    const b = this.byId.get(other);
    if (a?.kind !== 'artifact' || !b || !isStep(b) || this.hosts.has(artifact)) return;
    if (processOf(a, this.byId) === processOf(b, this.byId)) this.hosts.set(artifact, other);
  }

  private process(owner: BpmnContainer | undefined, roots: readonly BpmnElement[]): Process {
    const lanes: LeafLane[] = [];
    this.lane(undefined, roots, [], lanes);
    return { ...(owner ? { owner } : {}), lanes };
  }

  /** The leaf lanes under `lane`; what stands beside its lanes gets a band of its own. */
  private lane(
    lane: BpmnContainer | undefined,
    inside: readonly BpmnElement[],
    outer: readonly BpmnContainer[],
    out: LeafLane[]
  ): void {
    const path = lane ? [...outer, lane] : outer;
    const lanes = inside.filter((e): e is BpmnContainer => e.type === 'lane');
    const units: Unit[] = [];
    for (const e of inside) if (e.type !== 'lane') this.unit(e, [], units);
    if (lanes.length === 0 || units.length > 0)
      out.push({ ...(lane ? { lane } : {}), path, units });
    for (const l of lanes) this.lane(l, this.children(l.id), path, out);
  }

  private unit(e: BpmnElement, groups: readonly BpmnContainer[], out: Unit[]): void {
    if (e.kind === 'conversation' || this.hosts.has(e.id)) return;
    const kids = this.children(e.id);
    if (e.kind === 'container') {
      for (const k of kids) this.unit(k, [...groups, e], out);
      return;
    }
    const border = kids.filter((k) => k.type === 'boundary');
    const flow = kids.filter((k) => k.type !== 'boundary');
    const inside = flow.length > 0 ? { inside: this.process(undefined, flow) } : {};
    const unit: Unit = { element: e, border, attached: [], groups, ...inside };
    out.push(unit);
    for (const x of [e, ...border]) this.unitOf.set(x.id, unit);
  }

  private attach(): void {
    for (const [id, host] of this.hosts) {
      const unit = this.unitOf.get(host);
      const artifact = this.byId.get(id);
      if (!unit || artifact?.kind !== 'artifact') continue;
      unit.attached.push(artifact);
      this.unitOf.set(id, unit);
    }
  }

  tree(): Tree {
    const top = this.children(undefined);
    const loose = top.filter((e) => e.type !== 'pool' && e.kind !== 'conversation');
    const participants: Process[] = [];
    for (const e of top) {
      if (e.type === 'pool') participants.push(this.process(e, this.children(e.id)));
      else if (e === loose[0]) participants.push(this.process(undefined, loose));
    }
    this.attach();
    const { byId, unitOf, hosts } = this;
    const conversations = this.model.elements.filter((e) => e.kind === 'conversation');
    return { participants, conversations, byId, unitOf, hosts };
  }
}

export const buildTree = (model: BpmnModel): Tree => new Builder(model).tree();

/** Whether a pool shows nothing of its process. */
export const isClosed = (p: Process): boolean =>
  p.owner !== undefined && p.lanes.every((l) => l.units.length === 0 && !l.lane);
