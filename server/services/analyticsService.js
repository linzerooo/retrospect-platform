/**
 * Аналитика графа ретроспективы: корневые причины, циклы, длина цепочек.
 *
 * Входные данные: узлы (карточки) и рёбра (связи). Рёбра ориентированы: source -> target
 * (причина -> следствие или "связано с").
 */

/**
 * Нормализует id узла из ребра (support source/sourceId и target/targetId).
 */
function nodeId(edge, key) {
  const k = key === 'source' ? 'source' : 'target';
  return edge[k] || edge[k + 'Id'] || null;
}

/**
 * Строит множества входящих и исходящих соседей для каждого узла.
 */
function buildDegreeMaps(nodes, edges) {
  const nodeIds = new Set(nodes.map((n) => n.id || n._id?.toString()));
  const inDegree = new Map();
  const outDegree = new Map();
  const inNeighbors = new Map(); // для расчёта глубины: от кого приходят рёбра
  const outNeighbors = new Map();

  nodeIds.forEach((id) => {
    inDegree.set(id, 0);
    outDegree.set(id, 0);
    inNeighbors.set(id, []);
    outNeighbors.set(id, []);
  });

  for (const e of edges) {
    const src = nodeId(e, 'source');
    const tgt = nodeId(e, 'target');
    if (!src || !tgt || !nodeIds.has(src) || !nodeIds.has(tgt)) continue;
    inDegree.set(tgt, (inDegree.get(tgt) || 0) + 1);
    outDegree.set(src, (outDegree.get(src) || 0) + 1);
    inNeighbors.get(tgt).push(src);
    outNeighbors.get(src).push(tgt);
  }

  return { inDegree, outDegree, inNeighbors, outNeighbors, nodeIds };
}

/**
 * Алгоритм 1: Поиск корневых причин (топ узлов по влиянию).
 *
 * Вход:
 *   - nodes: массив узлов { id, ... } (id карточки)
 *   - edges: массив рёбер { source, target } или { sourceId, targetId }
 *   - cardsWithVotes: Map<cardId, number> или объект { [cardId]: votes } — голоса по карточкам
 *   - options: { topK: 10, impactInDegreeWeight: 2, impactVotesWeight: 1.5 }
 *
 * Формула: impactScore = inDegree * impactInDegreeWeight + votes * impactVotesWeight
 * Сортировка: по убыванию (inDegree, затем votes), затем берём топ-K.
 *
 * Выход: массив { nodeId, inDegree, outDegree, votes, impactScore, rank }.
 */
function getRootCauses(nodes, edges, cardsWithVotes = {}, options = {}) {
  const topK = options.topK ?? 10;
  const impactInDegreeWeight = options.impactInDegreeWeight ?? 2;
  const impactVotesWeight = options.impactVotesWeight ?? 1.5;

  const { inDegree, outDegree, nodeIds } = buildDegreeMaps(nodes, edges);
  const votesMap = typeof cardsWithVotes === 'object' && !(cardsWithVotes instanceof Map)
    ? new Map(Object.entries(cardsWithVotes))
    : cardsWithVotes;

  const results = [];
  for (const nid of nodeIds) {
    const inD = inDegree.get(nid) ?? 0;
    const outD = outDegree.get(nid) ?? 0;
    const votes = votesMap.get?.(nid) ?? votesMap.get?.(nid.toString()) ?? 0;
    const impactScore = inD * impactInDegreeWeight + votes * impactVotesWeight;
    results.push({
      nodeId: nid,
      inDegree: inD,
      outDegree: outD,
      votes,
      impactScore,
    });
  }

  results.sort((a, b) => {
    if (b.inDegree !== a.inDegree) return b.inDegree - a.inDegree;
    return (b.votes || 0) - (a.votes || 0);
  });

  return results.slice(0, topK).map((r, i) => ({ ...r, rank: i + 1 }));
}

/**
 * Алгоритм 2: Обнаружение циклов в ориентированном графе (DFS).
 *
 * Вход:
 *   - nodes: массив { id }
 *   - edges: массив { source, target } (или sourceId/targetId)
 *
 * Шаги:
 *   1. Строим список смежности (исходящие рёбра).
 *   2. Для каждого непосещённого узла запускаем DFS.
 *   3. В DFS ведём stack (путь от корня). Если встречаем узел из stack — цикл.
 *   4. Восстанавливаем цикл по индексам в stack и возвращаем список циклов.
 *
 * Выход: массив циклов, каждый цикл — массив id узлов (порядок по циклу).
 */
function findCycles(nodes, edges) {
  const nodeIds = new Set(nodes.map((n) => n.id || n._id?.toString()));
  const adj = new Map();
  nodeIds.forEach((id) => adj.set(id, []));
  for (const e of edges) {
    const src = nodeId(e, 'source');
    const tgt = nodeId(e, 'target');
    if (src && tgt && nodeIds.has(src) && nodeIds.has(tgt)) adj.get(src).push(tgt);
  }

  const cycles = [];
  const visited = new Set();
  const stack = [];
  const stackIndex = new Map();

  function dfs(u) {
    visited.add(u);
    stackIndex.set(u, stack.length);
    stack.push(u);

    for (const v of adj.get(u) || []) {
      if (!visited.has(v)) {
        dfs(v);
      } else if (stackIndex.has(v)) {
        const start = stackIndex.get(v);
        cycles.push(stack.slice(start).concat(v));
      }
    }

    stackIndex.delete(u);
    stack.pop();
  }

  for (const nid of nodeIds) {
    if (!visited.has(nid)) dfs(nid);
  }

  return cycles;
}

/**
 * Алгоритм 3: Расчёт длины цепочек (глубина узла от «корней»).
 *
 * Корень: узел с in-degree = 0 (в него не входит ни одно ребро).
 * Глубина узла = 1 + max(глубина всех родителей). У корней глубина = 0.
 *
 * Вход: nodes, edges (те же форматы).
 * Выход: { depths: Map<nodeId, number>, averagePathLength: number, maxDepth: number }.
 */
function getChainLengths(nodes, edges) {
  const { inDegree, inNeighbors, nodeIds } = buildDegreeMaps(nodes, edges);
  const depths = new Map();
  const computing = new Set();

  function getDepth(nid) {
    if (depths.has(nid)) return depths.get(nid);
    if (computing.has(nid)) {
      depths.set(nid, 0);
      return 0;
    }
    computing.add(nid);
    const parents = inNeighbors.get(nid) || [];
    if (parents.length === 0) {
      depths.set(nid, 0);
      computing.delete(nid);
      return 0;
    }
    let maxParentDepth = -1;
    for (const p of parents) {
      const d = getDepth(p);
      if (d > maxParentDepth) maxParentDepth = d;
    }
    const depth = 1 + maxParentDepth;
    depths.set(nid, depth);
    computing.delete(nid);
    return depth;
  }

  for (const nid of nodeIds) {
    getDepth(nid);
  }

  const values = [...depths.values()];
  const sum = values.reduce((a, b) => a + b, 0);
  const averagePathLength = values.length ? sum / values.length : 0;
  const maxDepth = values.length ? Math.max(...values) : 0;

  return {
    depths: Object.fromEntries(depths),
    averagePathLength: Math.round(averagePathLength * 100) / 100,
    maxDepth,
  };
}

/**
 * Полный анализ графа: корневые причины + циклы + длины цепочек.
 */
function analyzeGraph(nodes, edges, cardsWithVotes = {}, options = {}) {
  const rootCauses = getRootCauses(nodes, edges, cardsWithVotes, options);
  const cycles = findCycles(nodes, edges);
  const { depths, averagePathLength, maxDepth } = getChainLengths(nodes, edges);
  return {
    rootCauses,
    cycles,
    depths,
    averagePathLength,
    maxDepth,
  };
}

module.exports = {
  getRootCauses,
  findCycles,
  getChainLengths,
  analyzeGraph,
  buildDegreeMaps,
};
