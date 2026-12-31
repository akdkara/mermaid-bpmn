---
description: 'Draw BPMN 2.0 process, collaboration and conversation diagrams from text, with pools, lanes, events, gateways and the rules of the notation checked as you write.'
---

# BPMN diagrams (v13.1.0+)

```warning
BPMN diagrams are in beta. Diagrams start with the `bpmn` keyword (`bpmn-beta` also works as an alias), and the syntax may still change in a backwards-incompatible way before it is declared stable.
```

> BPMN (Business Process Model and Notation) is a standard for drawing business processes. It says what each symbol means and which symbols may be joined.

Start a diagram with `bpmn`, then write one statement on each line: the elements, and the flows between them.

```mermaid-example
bpmn LR
  pool customer "Customer"
  pool shop "Shop"
    lane sales "Sales"
      start message placed "Order placed"
      user task check "Check order"
      xor stock "In stock?"
      end message refused "Refused"
    lane warehouse "Warehouse"
      manual task pack "Pack parcel"
      end message shipped "Shipped"
  customer -. order .-> placed
  placed --> check --> stock
  stock -- yes --> pack --> shipped
  stock -- no --> refused default
  refused -.-> customer
```

After the header, `LR`, `RL`, `TB` (or `TD`) and `BT` set the way the flow runs. It is `LR` when you leave it out.

## Elements

An element is what it is, then an id, a label in quotes, and the words that mark it. All but the first can be left out:

```
user task check "Check order" loop
```

Flows use the id. A BPMN keyword, such as `task`, cannot be an id.

**Indentation says what is inside what.** Indent with spaces. Pools, lanes, groups and sub-processes hold other elements, and a boundary event goes under the activity it sits on.

### Pools and lanes

A `pool` is a participant. A `lane` divides a pool, and can be divided by more lanes. A pool with nothing in it is drawn as a closed box. Add `multi-instance` for a participant there are several of. A process needs no pool, and lanes can stand without one. Lanes can also divide a sub-process, indented under it.

### Events

| Write | Meaning | Triggers |
| --- | --- | --- |
| `start` | The process begins | `none`, `message`, `timer`, `conditional`, `signal`, `multiple`, `parallel-multiple` |
| `intermediate` | The flow waits | `message`, `timer`, `conditional`, `link`, `signal`, `multiple`, `parallel-multiple` |
| `throw` | The flow causes something | `none`, `message`, `escalation`, `compensation`, `link`, `signal`, `multiple` |
| `boundary` | Something happens during an activity | `message`, `timer`, `error`, `escalation`, `cancel`, `compensation`, `conditional`, `signal`, `multiple`, `parallel-multiple` |
| `end` | A path ends | `none`, `message`, `error`, `escalation`, `cancel`, `compensation`, `signal`, `terminate`, `multiple` |

The trigger goes after the position: `start timer daily "Every day"`. Without one, `start`, `throw` and `end` are plain events.

A boundary event interrupts its activity. Add `non-interrupting` when the activity goes on.

```mermaid-example
bpmn
  start s "Claim"
  user task review "Review claim"
    boundary timer late "2 days" non-interrupting
    boundary error broken "File unreadable"
  task remind "Remind clerk"
  end done "Reviewed"
  end reminded "Reminded"
  end error failed "Failed"
  s --> review --> done
  late --> remind --> reminded
  broken --> failed
```

### Activities

| Write | Meaning |
| --- | --- |
| `task` | One step. Put `user`, `service`, `send`, `receive`, `manual`, `script` or `rule` before it to say who or what does it |
| `subprocess` | A process of its own. It is drawn open when something is indented under it, and closed when nothing is |
| `transaction` | A sub-process that succeeds or is cancelled as a whole |
| `event subprocess` | A sub-process that its own start event starts. That event can have the triggers `error`, `escalation` and `compensation` too |
| `call` | A process or, after a task type, a task that is defined elsewhere |

These words mark an activity: `loop`, `multi-instance` (all at once), `multi-instance-sequential` (one after the other), `compensation`, and `ad-hoc` on a sub-process.

### Gateways

| Write | Meaning |
| --- | --- |
| `xor` | One path |
| `and` | Every path |
| `or` | One path or more |
| `complex` | A rule of its own |
| `event-gateway` | The path whose event happens first. Add `instantiate` when it starts the process, and `parallel` when it waits for all of them |

### Data and notes

`data`, `data-input`, `data-output`, `data-collection`, `data-store` and `note` stand beside the element they are first associated with. A state goes in brackets: `data invoice "Invoice" [paid]`.

### Groups

A `group` is a border with no effect on the flow. Indent its members, or name them when they are in different lanes or pools:

```
group risk "Risk check" over advise, score
```

## Flows

| Write | Draws | Joins |
| --- | --- | --- |
| `a --> b` or `a -- label --> b` | A sequence flow | Steps in one pool |
| `a -.-> b` or `a -. label .-> b` | A message flow | Two pools, or elements in them |
| `a ... b`, `a ..> b` or `a <..> b` | An association | An element and a note or data |
| `a === b` | A conversation link | A pool and a conversation |

Flows can be chained: `a --> b --> c`. These words go after a flow on a line of its own:

- `default`: the path taken when no other condition holds.
- `conditional`: a path out of an activity that is taken on a condition.
- `message` and `reply`: draw an envelope on a message flow, open for a message that starts an exchange and filled for its reply.

## Conversations

A `conversation`, a `sub-conversation` or a `call conversation` joins pools.

```mermaid-example
bpmn
  pool buyer "Buyer"
  pool seller "Seller"
  conversation order "Order"
  sub-conversation returns "Returns"
  buyer === order
  order === seller
  buyer === returns
  returns === seller
```

## Rules

Mermaid checks the diagram against the rules of BPMN 2.0.2, and says what to change. This text is an error, since a sequence flow does not leave its pool:

```
bpmn
  pool shop "Shop"
    task pack "Pack"
  pool carrier "Carrier"
    task drive "Deliver"
  pack --> drive
```

The rules that are broken most often:

| Instead of | Write |
| --- | --- |
| A sequence flow between two pools | A message flow: `a -.-> b` |
| A message flow inside one pool | A sequence flow: `a --> b` |
| A flow into a start event or out of an end event | A flow to or from an intermediate event, or none |
| `boundary timer late` on its own | The same line, indented under the activity it sits on |
| `task end` | Another id, such as `task end1`, since `end` is a keyword |
| A line indented with a tab | The same line, indented with spaces |

A process that is only unfinished, such as one with a start event and no end event, is still drawn, with a warning.

## What it covers

The diagram draws the notation that BPMN 2.0.2 lists for _process modeling conformance_: process, collaboration and conversation diagrams. Choreography diagrams, which the standard makes a separate and optional part, are not supported. Neither is reading or writing BPMN XML, and nothing is executed.

## Theme variables

| Variable | What it colors |
| --- | --- |
| `bpmnElementBkg`, `bpmnElementBorder`, `bpmnTextColor` | Events, activities and gateways |
| `bpmnPoolBkg`, `bpmnPoolBorder` | Pools, lanes and open sub-processes |
| `bpmnPoolTitleBkg`, `bpmnPoolTextColor` | The titles of pools and lanes |
| `bpmnArtifactBkg`, `bpmnArtifactBorder` | Data, notes and groups |
| `bpmnFlowColor`, `bpmnFlowTextColor` | Flows, and the labels outside symbols |

## Configuration

Put these under `bpmn`:

| Setting | What it does | Default |
| --- | --- | --- |
| `useMaxWidth` | Shrinks the diagram to the width it is given. With `false` it keeps its own size | `true` |
| `theme` | The theme for BPMN diagrams alone | not set |
| `markdownAlwaysOn` | Reads every label as Markdown, not only a markdown string (``"`…`"``) | not set |
