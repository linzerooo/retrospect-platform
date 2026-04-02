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
import type { RcaCause, RcaCauseLink, RcaCategory } from '../../types';

export type CauseNodeData = {
  label: string;
  hasIdeas?: boolean;
  isHub?: boolean;
  highlight?: boolean;
  dim?: boolean;
  voteUp?: number;
  voteDown?: number;
  isProblemRoot?: boolean;
  categories?: RcaCategory[];
};

function CauseNode({ data, selected }: NodeProps<CauseNodeData>) {
  const cats = data.categories || [];
  const singleCat = cats.length === 1 ? cats[0] : null;
  const title = cats.length ? cats.map((c) => c.name).join(', ') : 'Без категории';
  return (
    <div
      title={data.isProblemRoot ? 'Исходная проблема' : `Категории: ${title}`}
      style={{
        padding: '8px 12px',
        borderRadius: 8,
        minWidth: 150,
        maxWidth: 220,
        fontSize: 13,
        border: data.isProblemRoot ? '2px solid #595959' : data.isHub ? '2px solid #1890ff' : '1px solid #d9d9d9',
        background: data.isProblemRoot
          ? '#f5f5f5'
          : singleCat
            ? `${singleCat.color}22`
            : data.hasIdeas
              ? '#fffbe6'
              : '#f8f8f8',
        boxShadow: selected || data.highlight ? '0 0 0 2px #52c41a' : undefined,
        opacity: data.dim ? 0.35 : 1,
        transition: 'opacity 0.2s, box-shadow 0.2s',
      }}
    >
      {data.isProblemRoot ? (
        <>
          {/* Multiple ports for the problem root: convenient many-to-one/one-to-many linking */}
          <Handle id="t-top" type="target" position={Position.Top} style={{ left: '50%' }} />
          <Handle id="t-left" type="target" position={Position.Left} style={{ top: '50%' }} />
          <Handle id="t-right" type="target" position={Position.Right} style={{ top: '50%' }} />
          <Handle id="t-bottom" type="target" position={Position.Bottom} style={{ left: '35%' }} />
          <Handle id="s-top" type="source" position={Position.Top} style={{ left: '35%' }} />
          <Handle id="s-left" type="source" position={Position.Left} style={{ top: '35%' }} />
          <Handle id="s-right" type="source" position={Position.Right} style={{ top: '35%' }} />
          <Handle id="s-bottom" type="source" position={Position.Bottom} style={{ left: '50%' }} />
        </>
      ) : (
        <>
          <Handle type="target" position={Position.Top} />
          <Handle type="source" position={Position.Bottom} />
        </>
      )}
      {data.isProblemRoot && (
        <div style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', color: '#595959', marginBottom: 4 }}>
          Проблема
        </div>
      )}
      <div style={{ fontWeight: 500 }}>{data.label}</div>
      {!data.isProblemRoot && data.hasIdeas && <div style={{ marginTop: 4 }}>💡 Есть идеи</div>}
      {!data.isProblemRoot && cats.length > 1 && (
        <div style={{ marginTop: 6, display: 'flex', gap: 4 }}>
          {cats.slice(0, 6).map((cat) => (
            <span key={cat.id} style={{ width: 12, height: 12, borderRadius: 2, background: cat.color, display: 'inline-block' }} />
          ))}
        </div>
      )}
      {!data.isProblemRoot && (data.voteUp || data.voteDown) ? (
        <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
          👍 {data.voteUp ?? 0} · 👎 {data.voteDown ?? 0}
        </div>
      ) : null}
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
  problemText: string;
  causes: RcaCause[];
  links: RcaCauseLink[];
  categories: RcaCategory[];
  selectedCauseId: string | null;
  onSelectCause: (id: string | null) => void;
  onConnectLink: (fromCauseId: string, toCauseId: string) => Promise<void>;
  onPositionCommit: (causeId: string, x: number, y: number) => void;
}

const CauseEffectGraph: React.FC<CauseEffectGraphProps> = ({
  problemCardId,
  problemText,
  causes,
  links,
  categories,
  selectedCauseId,
  onSelectCause,
  onConnectLink,
  onPositionCommit,
}) => {
  const highlight = useMemo(() => buildHighlightSet(selectedCauseId, links), [selectedCauseId, links]);
  const posTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const categoriesById = useMemo(() => {
    const m = new Map<string, RcaCategory>();
    categories.forEach((c) => m.set(c.id, c));
    return m;
  }, [categories]);

  const hash = (text: string) => {
    let h = 0;
    for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
    return Math.abs(h);
  };

  useEffect(() => {
    const rootNode: Node = {
      id: `problem-${problemCardId}`,
      type: 'cause',
      position: { x: 260, y: 24 },
      data: {
        label: problemText,
        isProblemRoot: true,
        highlight: false,
        dim: false,
      },
      draggable: false,
      selectable: true,
    };

    const sorted = [...causes].sort((a, b) => a._id.localeCompare(b._id));
    const catOrder = categories.map((c) => c.id);
    setNodes(
      [
        rootNode,
        ...sorted.map((c, idx) => {
          const causeCategoryIds = c.categoryIds || [];
          const primary = causeCategoryIds[0];
          const catIdx = primary ? Math.max(0, catOrder.indexOf(primary)) : -1;
          const fallbackX = catIdx >= 0 ? 90 + catIdx * 210 : 90 + (hash(c._id) % 4) * 210;
          const fallbackY = 120 + ((idx + hash(c._id)) % 6) * 85;
          const x = c.position?.x ?? 0;
          const y = c.position?.y ?? 0;
          const pos = x === 0 && y === 0 ? { x: fallbackX, y: fallbackY } : { x, y };
          const nodeCategories = causeCategoryIds
            .map((id) => categoriesById.get(id))
            .filter((x): x is RcaCategory => Boolean(x));
          return ({
          id: c._id,
          type: 'cause',
          position: pos,
          data: {
            label: c.text,
            hasIdeas: c.hasIdeas,
            isHub: c.isHub,
            voteUp: c.voteSummary?.up,
            voteDown: c.voteSummary?.down,
            categories: nodeCategories,
            highlight: highlight.has(c._id),
            dim: selectedCauseId ? !highlight.has(c._id) : false,
          },
          selected: c._id === selectedCauseId,
        });
      }),
      ]
    );
  }, [problemCardId, problemText, causes, categories, categoriesById, setNodes, highlight, selectedCauseId]);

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
    <div style={{ minWidth: '1500px', maxWidth: '2590px', height:'800px', border: '1px solid #f0f0f0', borderRadius: 8 }}>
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
