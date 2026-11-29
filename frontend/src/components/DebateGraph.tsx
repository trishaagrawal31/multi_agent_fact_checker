"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dagre from "dagre";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type {
  DebateState,
  EvidenceNode as Evidence,
} from "@/types/debate";
import EvidenceNodeCard from "./EvidenceNodeCard";

type ClaimData = { claim: string; subclaims: string[] };
type ArgumentData = {
  agent: string;
  round: number;
  thesis: string;
  flaw: string | null;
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
    <div className="w-[330px] rounded-2xl border border-indigo-400/70 bg-indigo-950/90 p-5 shadow-xl">
      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-300">
        Claim under review
      </div>
      <p className="mt-2 text-sm font-semibold leading-6 text-white">{data.claim}</p>
      {data.subclaims.length > 0 && (
        <div className="mt-3 border-t border-indigo-400/20 pt-3">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-indigo-300">
            Atomic subclaims
          </div>
          <ul className="space-y-1 text-xs text-indigo-100/80">
            {data.subclaims.map((item, index) => (
              <li key={`${index}-${item}`}>{index + 1}. {item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  ),
  argument: ({ data }: { data: ArgumentData }) => (
    <div
      className={`w-[290px] rounded-xl border p-4 shadow-lg ${
        data.agent === "prosecutor"
          ? "border-rose-500/60 bg-rose-950/70"
          : "border-emerald-500/60 bg-emerald-950/70"
      }`}
    >
      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
        {data.agent} · round {data.round + 1}
      </div>
      <p className="mt-2 text-xs leading-5 text-white">{data.thesis}</p>
      {data.flaw && <p className="mt-2 text-[10px] text-amber-200">{data.flaw}</p>}
    </div>
  ),
  verdict: ({ data }: { data: VerdictData }) => (
    <div className="w-[380px] rounded-2xl border border-violet-400/70 bg-violet-950/90 p-5 shadow-2xl">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">
          Judge verdict
        </span>
        <span className="rounded-full bg-violet-400/15 px-3 py-1 text-xs font-bold text-violet-100">
          {data.overall_rating}
        </span>
      </div>
      <p className="mt-3 text-sm leading-6 text-white">{data.executive_summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-violet-200">
          {Math.round(data.confidence_score * 100)}% confidence
        </span>
        {data.decisive_evidence_ids.map((id) => (
          <span key={id} className="rounded bg-violet-400/15 px-2 py-1 font-mono text-[10px] text-violet-100">
            {id}
          </span>
        ))}
      </div>
    </div>
  ),
};

function getGraph(state: DebateState): { nodes: GraphNode[]; edges: Edge[] } {
  const nodes: GraphNode[] = [
    {
      id: "claim",
      type: "claim",
      position: { x: 0, y: 0 },
      data: { claim: state.raw_claim, subclaims: state.subclaims },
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
        flaw: argument.fallacy_or_flaw,
      },
    });
    edges.push({
      id: `claim-${argumentId}`,
      source: "claim",
      target: argumentId,
      style: { stroke: argument.agent === "prosecutor" ? "#fb7185" : "#34d399" },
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
          style: { stroke: argument.agent === "prosecutor" ? "#fb7185" : "#34d399" },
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
          stroke: argument.agent === "prosecutor" ? "#fb7185" : "#fbbf24",
          strokeDasharray: "7 5",
          strokeWidth: 2,
        },
        label: "challenges",
        labelStyle: { fill: "#fcd34d", fontSize: 10 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#fbbf24" },
      });
    }
  });

  for (const evidence of Object.values(state.evidence_pool)) {
    if (!linkedEvidence.has(evidence.id)) {
      edges.push({
        id: `claim-${evidence.id}`,
        source: "claim",
        target: evidence.id,
        style: { stroke: "#64748b" },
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
          stroke: decisiveIds.has(evidence.id) ? "#a78bfa" : "#475569",
          strokeWidth: decisiveIds.has(evidence.id) ? 2 : 1,
        },
      });
    }
    if (Object.keys(state.evidence_pool).length === 0) {
      edges.push({ id: "claim-verdict", source: "claim", target: "verdict" });
    }
  }

  const layout = new dagre.graphlib.Graph();
  layout.setDefaultEdgeLabel(() => ({}));
  layout.setGraph({ rankdir: "TB", nodesep: 36, ranksep: 76, marginx: 24, marginy: 24 });
  nodes.forEach((node) => {
    const dimensions =
      node.type === "claim"
        ? { width: 330, height: 190 }
        : node.type === "argument"
          ? { width: 290, height: 130 }
          : node.type === "verdict"
            ? { width: 380, height: 200 }
            : { width: 250, height: 150 };
    layout.setNode(node.id, dimensions);
  });
  edges.forEach((edge) => layout.setEdge(edge.source, edge.target));
  dagre.layout(layout);

  const positioned = nodes.map((node) => {
    const point = layout.node(node.id);
    const width = node.type === "claim" ? 330 : node.type === "argument" ? 290 : node.type === "verdict" ? 380 : 250;
    const height = node.type === "claim" ? 190 : node.type === "argument" ? 130 : node.type === "verdict" ? 200 : 150;
    return {
      ...node,
      position: { x: point.x - width / 2, y: point.y - height / 2 },
    };
  });
  return { nodes: positioned, edges };
}

interface DebateGraphProps {
  state: DebateState | null;
  onEvidenceClick: (evidence: Evidence) => void;
}

export default function DebateGraph({
  state,
  onEvidenceClick,
}: DebateGraphProps) {
  const graph = useMemo(
    () => (state ? getGraph(state) : { nodes: [], edges: [] }),
    [state],
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges);
  const [flow, setFlow] = useState<ReactFlowInstance<GraphNode> | null>(null);

  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
    if (flow && graph.nodes.length > 0) {
      requestAnimationFrame(() => flow.fitView({ padding: 0.2, duration: 250 }));
    }
  }, [flow, graph, setEdges, setNodes]);

  const onNodeClick: NodeMouseHandler<GraphNode> = useCallback(
    (_event, node) => {
      if (node.type === "evidence") onEvidenceClick(node.data as Evidence);
    },
    [onEvidenceClick],
  );

  return (
    <div className="h-full min-h-[480px] w-full overflow-hidden rounded-2xl border border-line bg-[#080d18]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onInit={setFlow}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.25}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#253149" gap={24} size={1} />
        <Controls className="!border-line !bg-slate-900 [&>button]:!border-line [&>button]:!fill-slate-200 [&>button]:!bg-slate-900" />
      </ReactFlow>
    </div>
  );
}
