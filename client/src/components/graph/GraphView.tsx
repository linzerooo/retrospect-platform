import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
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

const SHF_COLORS: Record<string, string> = {
  Keep: '#52c41a',
  Less: '#faad14',
  More: '#1890ff',
  Start: '#722ed1',
  Stop: '#eb2f96',
};

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  r: number;
  fill: string;
  label: string;
  isRoot: boolean;
}

function truncateLabel(text: string, max = 18): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/**
 * Визуализация графа (D3.js force-directed).
 * Узлы = карточки, рёбра = связи.
 * Цвет узла = SHF-категория, размер = голоса, корневые причины подсвечены.
 * Zoom и pan через D3.zoom.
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
    const el = containerRef.current;
    if (!el || !graph?.nodes?.length) {
      return;
    }

    const rootSet = new Set(rootCauses.map((r) => r.nodeId));
    const cardMap = new Map(cards.map((c) => [c._id, c]));

    const visibleNodes: SimNode[] = [];
    for (const n of graph.nodes) {
      const id = String(n.id);
      const card = cardMap.get(id);
      const shf = card?.shfCategory;
      if (categoryFilter?.length) {
        if (!shf || !categoryFilter.includes(shf)) continue;
      }
      const votes = card?.votes ?? 0;
      const r = 10 + Math.min(votes * 1.8, 22);
      const fill = shf ? SHF_COLORS[shf] ?? '#8c8c8c' : '#bfbfbf';
      visibleNodes.push({
        id,
        r,
        fill,
        label: truncateLabel(card?.text ?? id, 20),
        isRoot: rootSet.has(id),
      });
    }

    const nodeIdSet = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = graph.edges.filter(
      (e) => nodeIdSet.has(String(e.source)) && nodeIdSet.has(String(e.target)),
    );

    const linkData = visibleEdges.map((e) => ({
      source: String(e.source),
      target: String(e.target),
    }));

    el.innerHTML = '';

    if (visibleNodes.length === 0) {
      el.innerHTML = `<div style="padding:16px;color:#999;text-align:center;height:100%;display:flex;align-items:center;justify-content:center;">Нет карточек по выбранному фильтру категорий</div>`;
      return () => {
        el.innerHTML = '';
      };
    }

    const svg = d3
      .select(el)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .attr('role', 'img')
      .attr('aria-label', 'Граф связей карточек');

    const g = svg.append('g');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    svg.call(zoom);

    const simulation = d3
      .forceSimulation<SimNode>(visibleNodes)
      .force(
        'link',
        d3
          .forceLink<SimNode, d3.SimulationLinkDatum<SimNode>>(linkData)
          .id((d) => d.id)
          .distance(88),
      )
      .force('charge', d3.forceManyBody<SimNode>().strength(-180))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<SimNode>().radius((d) => d.r + 4));

    const link = g
      .append('g')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.65)
      .selectAll('line')
      .data(linkData)
      .join('line')
      .attr('stroke-width', 1.5);

    const node = g
      .selectAll<SVGGElement, SimNode>('g.graph-node')
      .data(visibleNodes)
      .join('g')
      .attr('class', 'graph-node')
      .style('cursor', onNodeClick ? 'pointer' : 'default');

    node.append('title').text((d) => cardMap.get(d.id)?.text ?? d.id);

    node
      .append('circle')
      .attr('r', (d) => d.r)
      .attr('fill', (d) => d.fill)
      .attr('stroke', (d) => {
        if (highlightedNodeId === d.id) return '#1677ff';
        if (d.isRoot) return '#ff4d4f';
        return '#fff';
      })
      .attr('stroke-width', (d) => {
        if (highlightedNodeId === d.id) return 4;
        return d.isRoot ? 3 : 1.5;
      })
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick?.(d.id);
      });

    node
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => d.r + 12)
      .attr('font-size', 10)
      .attr('fill', '#434343')
      .style('pointer-events', 'none')
      .text((d) => d.label);

    const xy = (end: string | SimNode) => {
      if (typeof end === 'object' && end !== null) {
        return { x: end.x ?? 0, y: end.y ?? 0 };
      }
      const n = visibleNodes.find((v) => v.id === end);
      return { x: n?.x ?? 0, y: n?.y ?? 0 };
    };

    simulation.on('tick', () => {
      link
        .attr('x1', (d) => xy(d.source as string | SimNode).x)
        .attr('y1', (d) => xy(d.source as string | SimNode).y)
        .attr('x2', (d) => xy(d.target as string | SimNode).x)
        .attr('y2', (d) => xy(d.target as string | SimNode).y);

      node.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    simulation.alpha(1).restart();

    return () => {
      simulation.stop();
      el.innerHTML = '';
    };
  }, [graph, cards, rootCauses, highlightedNodeId, categoryFilter, onNodeClick, width, height]);

  if (!graph?.nodes?.length) {
    return (
      <div
        ref={containerRef}
        style={{
          width,
          height,
          border: '1px solid #d9d9d9',
          borderRadius: 8,
          background: '#fafafa',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#999',
        }}
      >
        Нет узлов для графа
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        width,
        height,
        border: '1px solid #d9d9d9',
        borderRadius: 8,
        background: '#fafafa',
        overflow: 'hidden',
      }}
    />
  );
};

export default GraphView;
