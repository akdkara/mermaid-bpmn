/**
 * BPMN AST (R-PARSE-8, DESIGN §4.2): one node per statement, flat and in source order.
 *
 * | statement              | id                                    |
 * | ---------------------- | ------------------------------------- |
 * | `user task t1 "Check"` | `n:t1`                                |
 * | the k-th unnamed task  | `n:task-k` (counted per keyword)      |
 * | `a --> b`              | `e:a>b`                               |
 * | title, accTitle…       | `title:k`, `accTitle:k`, `accDescr:k` |
 */
import type { AstNode } from '@mermaid-js/core/parser-kit';
import type { DocumentNode } from '@mermaid-js/shared/parser/document';

export interface BpmnElementNode extends AstNode<'Element'> {
  /** The keyword that names the element: `task`, `pool`, `start`… */
  readonly keyword: string;
  readonly name: string;
  readonly label: string;
}

export interface BpmnFlowNode extends AstNode<'Flow'> {
  readonly from: string;
  readonly to: string;
}

export interface BpmnTextNode extends AstNode<'Title' | 'AccTitle' | 'AccDescr'> {
  readonly text: string;
}

export type BpmnStatementNode = BpmnElementNode | BpmnFlowNode | BpmnTextNode;

export type BpmnDocument = DocumentNode<BpmnStatementNode>;
