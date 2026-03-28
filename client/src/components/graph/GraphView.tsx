import React, { useEffect, useRef } from 'react';
import type { GraphData, RetroCard, RootCause } from '../../types';

export interface GraphViewProps {
  graph: GraphData;
  cards: RetroCard[];
  rootCauses?: RootCause[];
  highlightedNodeId?: string | null;
  categoryFilter?: string[];
  onNodeClick?: (nodeId: string) => void;
  width?: number;
  height?: number;
}

/**
 * Визуализация графа (D3.js force-directed).
 * Узлы = карточки, рёбра = связи.
 * Цвет узла = SHF-категория, размер = голоса, корневые причины подсвечены.
 * Zoom и pan через D3.zoom (реализация при подключении d3).
 */
const GraphView: React.FC<GraphViewProps> = ({
  graph,
  cards,
  rootCauses = [],
  highlightedNodeId,
  categoryFilter,
  onNodeClick,
  width = 800,
  height = 500,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !graph) return;
    const rootSet = new Set(rootCauses.map((r) => r.nodeId));
    const cardMap = new Map(cards.map((c) => [c._id, c]));
    // TODO: при подключении d3 — инициализация force simulation, узлы с радиусом по votes,
    // цвет по shfCategory, красная обводка для rootCauses, zoom/pan, фильтр по categoryFilter
    // Пример: import * as d3 from 'd3'; ... d3.forceSimulation(nodes).force('link', d3.forceLink(edges))...
  }, [graph, cards, rootCauses, highlightedNodeId, categoryFilter]);

  return (
    <div
      ref={containerRef}
      style={{
        width,
        height,
        border: '1px solid #d9d9d9',
        borderRadius: 8,
        background: '#fafafa',
      }}
    >
      <div style={{ padding: 16, color: '#999' }}>
        Граф (D3): {graph?.nodes?.length ?? 0} узлов, {graph?.edges?.length ?? 0} связей. Подключите d3 для
        визуализации.
      </div>
    </div>
  );
};

export default GraphView;
