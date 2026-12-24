"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dagre from "dagre";
import {
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AGENT, percent, VERDICT_FIELD } from "@/lib/labels";
import type {
  AgentName,
  DebateState,
  EvidenceNode as Evidence,
} from "@/types/debate";
import EvidenceNodeCard from "./EvidenceNodeCard";

type ClaimData = { claim: string };
type ArgumentData = {
  agent: AgentName;
  round: number;
  thesis: string;
};
type VerdictData = NonNullable<DebateState["verdict"]>;
type GraphNodeData =
  | (ClaimData & Record<string, unknown>)
  | (ArgumentData & Record<string, unknown>)
  | (VerdictData & Record<string, unknown>)
  | (Evidence & Record<string, unknown>);
type GraphNode = Node<GraphNodeData>;

const nodeTypes = {
  evidence: EvidenceNodeCard,
  claim: ({ data }: { data: ClaimData }) => (
    <div className="w-[330px] rounded-md bg-ink p-5 text-ground">
      <Handle type="source" position={Position.Bottom} />
      <div className="text-sm">Claim</div>
      <p className="mt-1 text-lg font-bold leading-snug">{data.claim}</p>
    </div>
  ),
  argument: ({ data }: { data: ArgumentData }) => (
    <div className={`w-[290px] rounded-md border bg-raised p-4 text-ink ${AGENT[data.agent].border}`}>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
      <div className={`font-bold ${AGENT[data.agent].text}`}>
        {AGENT[data.agent].name}, round {data.round + 1}
      </div>
      <p className="mt-1 line-clamp-6 text-sm leading-relaxed">{data.thesis}</p>
    </div>
  ),
  verdict: ({ data }: { data: VerdictData }) => (
    <div className={`w-[380px] rounded-md p-5 text-white ${VERDICT_FIELD[data.overall_rating]}`}>
      <Handle type="target" position={Position.Top} />
      <div className="text-2xl font-extrabold">{data.overall_rating}</div>
      <p>{percent(data.confidence_score)} confidence</p>
    </div>
  ),
};

const AGENT_STROKE: Record<AgentName, string> = {
  prosecutor: "var(--against)",
  defender: "var(--for)",
};

function getGraph(state: DebateState): { nodes: GraphNode[]; edges: Edge[] } {
  const nodes: GraphNode[] = [
    {
      id: "claim",
      type: "claim",
      position: { x: 0, y: 0 },
      data: { claim: state.raw_claim },
    },
  ];
  const edges: Edge[] = [];

  for (const [index, argument] of state.arguments.entries()) {
    const argumentId = `argument-${index}`;
    nodes.push({
      id: argumentId,
      type: "argument",
      position: { x: 0, y: 0 },
      data: {
        agent: argument.agent,
        round: argument.round_num,
        thesis: argument.thesis,
      },
    });
    edges.push({
      id: `claim-${argumentId}`,
      source: "claim",
      target: argumentId,
      style: { stroke: AGENT_STROKE[argument.agent] },
    });
  }

  for (const evidence of Object.values(state.evidence_pool)) {
    nodes.push({
      id: evidence.id,
      type: "evidence",
      position: { x: 0, y: 0 },
      data: { ...evidence },
    });
  }

  const linkedEvidence = new Set<string>();
  state.arguments.forEach((argument, index) => {
    const argumentId = `argument-${index}`;
    for (const evidenceId of argument.supporting_evidence_ids) {
      if (state.evidence_pool[evidenceId]) {
        linkedEvidence.add(evidenceId);
        edges.push({
          id: `${argumentId}-supports-${evidenceId}`,
          source: argumentId,
          target: evidenceId,
          style: { stroke: AGENT_STROKE[argument.agent] },
        });
      }
    }
    if (
      argument.target_evidence_id &&
      state.evidence_pool[argument.target_evidence_id]
    ) {
      linkedEvidence.add(argument.target_evidence_id);
      edges.push({
        id: `${argumentId}-challenges-${argument.target_evidence_id}`,
        source: argumentId,
        target: argument.target_evidence_id,
        animated: true,
        style: {
          stroke: AGENT_STROKE[argument.agent],
          strokeDasharray: "7 5",
          strokeWidth: 2,
        },
        label: "challenges",
        labelStyle: { fill: "var(--ink)", fontSize: 13 },
        labelBgStyle: { fill: "var(--ground)" },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#80868e" },
      });
    }
  });

  for (const evidence of Object.values(state.evidence_pool)) {
    if (!linkedEvidence.has(evidence.id)) {
      edges.push({
        id: `claim-${evidence.id}`,
        source: "claim",
        target: evidence.id,
        style: { stroke: "var(--rule)" },
      });
    }
  }

  if (state.verdict) {
    nodes.push({
      id: "verdict",
      type: "verdict",
      position: { x: 0, y: 0 },
      data: { ...state.verdict },
    });
    const decisiveIds = new Set(state.verdict.decisive_evidence_ids);
    for (const evidence of Object.values(state.evidence_pool)) {
      edges.push({
        id: `${evidence.id}-verdict`,
        source: evidence.id,
        target: "verdict",
        style: {
          stroke: decisiveIds.has(evidence.id) ? "var(--ink)" : "var(--rule)",
          strokeWidth: decisiveIds.has(evidence.id) ? 2 : 1,
        },
      });
    }
    if (Object.keys(state.evidence_pool).length === 0) {
      edges.push({ id: "claim-verdict", source: "claim", target: "verdict" });
    }
  }

  return { nodes, edges };
}

// Used only until React Flow has measured the rendered cards.
const ESTIMATED_SIZE: Record<string, { width: number; height: number }> = {
  claim: { width: 330, height: 110 },
  argument: { width: 290, height: 220 },
  verdict: { width: 380, height: 100 },
  evidence: { width: 250, height: 120 },
};

function nodeSize(node: GraphNode): { width: number; height: number } {
  const estimate = ESTIMATED_SIZE[node.type ?? "evidence"];
  return {
    width: node.measured?.width ?? estimate.width,
    height: node.measured?.height ?? estimate.height,
  };
}

function layoutNodes(nodes: GraphNode[], edges: Edge[]): GraphNode[] {
  const layout = new dagre.graphlib.Graph();
  layout.setDefaultEdgeLabel(() => ({}));
  layout.setGraph({ rankdir: "TB", nodesep: 36, ranksep: 76, marginx: 24, marginy: 24 });
  nodes.forEach((node) => layout.setNode(node.id, nodeSize(node)));
  edges.forEach((edge) => layout.setEdge(edge.source, edge.target));
  dagre.layout(layout);

  return nodes.map((node) => {
    const point = layout.node(node.id);
    const { width, height } = nodeSize(node);
    return {
      ...node,
      position: { x: point.x - width / 2, y: point.y - height / 2 },
    };
  });
}

interface DebateGraphProps {
  state: DebateState;
  onEvidenceClick: (evidence: Evidence) => void;
}

export default function DebateGraph({
  state,
  onEvidenceClick,
}: DebateGraphProps) {
  const graph = useMemo(
    () => getGraph(state),
    [state],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges);
  const [flow, setFlow] = useState<ReactFlowInstance<GraphNode> | null>(null);

  const lastSizes = useRef("");

  useEffect(() => {
    lastSizes.current = "";
    setNodes((current) => {
      const measured = new Map(current.map((node) => [node.id, node.measured]));
      return layoutNodes(
        graph.nodes.map((node) => ({ ...node, measured: measured.get(node.id) })),
        graph.edges,
      );
    });
    setEdges(graph.edges);
  }, [graph, setEdges, setNodes]);

  // Card heights depend on their text, so lay out again once they are measured.
  // Dragging a card changes no sizes and therefore keeps its new position.
  useEffect(() => {
    if (!flow || nodes.length === 0 || nodes.some((node) => !node.measured?.height)) {
      return;
    }
    const sizes = nodes
      .map((node) => `${node.id}:${node.measured?.width}x${node.measured?.height}`)
      .join("|");
    if (sizes === lastSizes.current) return;
    lastSizes.current = sizes;
    setNodes((current) => layoutNodes(current, graph.edges));
    requestAnimationFrame(() => flow.fitView({ padding: 0.1, duration: 250 }));
  }, [flow, graph, nodes, setNodes]);

  const onNodeClick: NodeMouseHandler<GraphNode> = useCallback(
    (_event, node) => {
      if (node.type === "evidence") onEvidenceClick(node.data as Evidence);
    },
    [onEvidenceClick],
  );

  return (
    <div className="h-[75vh] min-h-[480px] w-full overflow-hidden rounded-lg border border-rule">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onInit={setFlow}
        fitView
        fitViewOptions={{ padding: 0.1 }}
        minZoom={0.1}
        maxZoom={1.5}
        colorMode="system"
        nodesConnectable={false}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
