import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  MarkerType,
  Handle,
  Position,
  type NodeProps,
  type Node,
  type Edge,
} from 'reactflow';
import 'reactflow/dist/style.css';
import type { RcaCause, RcaCauseLink } from '../../types';

export type CauseNodeData = {
  label: string;
  hasIdeas?: boolean;
  isHub?: boolean;
  highlight?: boolean;
  dim?: boolean;
  voteUp?: number;
  voteDown?: number;
};

function CauseNode({ data, selected }: NodeProps<CauseNodeData>) {
  return (
    <div
      style={{
        padding: '8px 12px',
        borderRadius: 8,
        minWidth: 120,
        maxWidth: 220,
        fontSize: 13,
        border: data.isHub ? '2px solid #1890ff' : '1px solid #d9d9d9',
        background: data.hasIdeas ? '#fffbe6' : '#fff',
        boxShadow: selected || data.highlight ? '0 0 0 2px #52c41a' : undefined,
        opacity: data.dim ? 0.35 : 1,
        transition: 'opacity 0.2s, box-shadow 0.2s',
      }}
    >
      <Handle type="target" position={Position.Top} />
      <div style={{ fontWeight: 500 }}>{data.label}</div>
      {(data.voteUp || data.voteDown) ? (
        <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
          👍 {data.voteUp ?? 0} · 👎 {data.voteDown ?? 0}
        </div>
      ) : null}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { cause: CauseNode };

function buildHighlightSet(selectedId: string | null, links: RcaCauseLink[]): Set<string> {
  if (!selectedId) return new Set();
  const s = new Set<string>([selectedId]);
  links.forEach((l) => {
    if (l.fromCauseId === selectedId) s.add(l.toCauseId);
    if (l.toCauseId === selectedId) s.add(l.fromCauseId);
  });
  return s;
}

export interface CauseEffectGraphProps {
  retroId: string;
  problemCardId: string;
  causes: RcaCause[];
  links: RcaCauseLink[];
  selectedCauseId: string | null;
  onSelectCause: (id: string | null) => void;
  onConnectLink: (fromCauseId: string, toCauseId: string) => Promise<void>;
  onPositionCommit: (causeId: string, x: number, y: number) => void;
}

const CauseEffectGraph: React.FC<CauseEffectGraphProps> = ({
  causes,
  links,
  selectedCauseId,
  onSelectCause,
  onConnectLink,
  onPositionCommit,
}) => {
  const highlight = useMemo(() => buildHighlightSet(selectedCauseId, links), [selectedCauseId, links]);
  const posTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  useEffect(() => {
    setNodes(
      causes.map((c) => ({
        id: c._id,
        type: 'cause',
        position: { x: c.position?.x ?? 0, y: c.position?.y ?? 0 },
        data: {
          label: c.text,
          hasIdeas: c.hasIdeas,
          isHub: c.isHub,
          voteUp: c.voteSummary?.up,
          voteDown: c.voteSummary?.down,
          highlight: highlight.has(c._id),
          dim: selectedCauseId ? !highlight.has(c._id) : false,
        },
        selected: c._id === selectedCauseId,
      }))
    );
  }, [causes, setNodes, highlight, selectedCauseId]);

  useEffect(() => {
    setEdges(
      links.map((l) => ({
        id: l._id,
        source: l.fromCauseId,
        target: l.toCauseId,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: selectedCauseId && highlight.has(l.fromCauseId) && highlight.has(l.toCauseId) ? '#52c41a' : '#b8b8b8',
          strokeWidth: selectedCauseId && highlight.has(l.fromCauseId) && highlight.has(l.toCauseId) ? 2 : 1,
        },
      }))
    );
  }, [links, setEdges, highlight, selectedCauseId]);

  const onConnect = useCallback(
    async (params: Connection) => {
      if (!params.source || !params.target) return;
      setEdges((eds) => addEdge({ ...params, markerEnd: { type: MarkerType.ArrowClosed } }, eds));
      try {
        await onConnectLink(params.source, params.target);
      } catch {
        setEdges((eds) => eds.filter((e) => !(e.source === params.source && e.target === params.target)));
      }
    },
    [onConnectLink, setEdges]
  );

  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: Node) => {
      const id = node.id;
      if (posTimers.current[id]) clearTimeout(posTimers.current[id]);
      posTimers.current[id] = setTimeout(() => {
        onPositionCommit(id, node.position.x, node.position.y);
        delete posTimers.current[id];
      }, 400);
    },
    [onPositionCommit]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onSelectCause(node.id === selectedCauseId ? null : node.id);
    },
    [onSelectCause, selectedCauseId]
  );

  return (
    <div style={{ width: '100%', height: 420, border: '1px solid #f0f0f0', borderRadius: 8 }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={onNodeDragStop}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
};

export default CauseEffectGraph;
