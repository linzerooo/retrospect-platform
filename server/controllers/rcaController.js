const mongoose = require('mongoose');
const { Retrospective, Team, Cause, CauseLink, CauseVote, RcaIdea, RcaSuggestion } = require('../models');
const { requestSuggestions } = require('../services/rcaSuggestionService');

function roomName(retroId) {
  return `retro:${retroId}`;
}

function broadcast(io, retroId, event, payload) {
  if (!io) return;
  io.to(roomName(retroId)).emit(event, { ...payload, retroId: String(retroId) });
}

async function ensureRetroMember(req, res, retroId) {
  if (!mongoose.Types.ObjectId.isValid(retroId)) {
    res.status(400).json({ message: 'Invalid retrospective id', errors: [] });
    return null;
  }
  const retro = await Retrospective.findById(retroId);
  if (!retro) {
    res.status(404).json({ message: 'Retrospective not found', errors: [] });
    return null;
  }
  const team = await Team.findById(retro.teamId);
  if (!team) {
    res.status(404).json({ message: 'Team not found', errors: [] });
    return null;
  }
  const userId = req.user.id;
  const isMember =
    team.ownerId?.toString() === userId ||
    (team.memberIds || []).some((m) => m && m.toString() === userId);
  if (!isMember) {
    res.status(403).json({ message: 'Access denied', errors: [] });
    return null;
  }
  return retro;
}

function toPlain(doc) {
  if (!doc) return null;
  const o = doc.toObject ? doc.toObject() : doc;
  if (o._id) o._id = o._id.toString();
  ['retrospectiveId', 'problemCardId', 'authorId', 'fromCauseId', 'toCauseId', 'causeId', 'userId'].forEach((k) => {
    if (o[k] && o[k].toString) o[k] = o[k].toString();
  });
  if (o.createdAt && o.createdAt.toISOString) o.createdAt = o.createdAt.toISOString();
  if (o.updatedAt && o.updatedAt.toISOString) o.updatedAt = o.updatedAt.toISOString();
  return o;
}

function normalizePrompts(prompts) {
  if (Array.isArray(prompts)) {
    return prompts.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof prompts === 'string') {
    return prompts
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeCategoryIds(raw, validCategoryIds) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  raw.forEach((x) => {
    const id = String(x);
    if (validCategoryIds.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  });
  return out;
}

function sortedCategories(retro) {
  return [...(retro.categories || [])].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
}

function isProblemNodeId(value) {
  return typeof value === 'string' && value.startsWith('problem-') && mongoose.Types.ObjectId.isValid(value.slice(8));
}

function problemNodeId(problemCardId) {
  return `problem-${String(problemCardId)}`;
}

function normalizeSuggestionDoc(doc) {
  return {
    suggestionSetId: doc._id.toString(),
    focusCauseChain: Array.isArray(doc.focusCauseChain) ? doc.focusCauseChain : [],
    suggestions: (doc.suggestions || []).map((s) => ({
      _id: s._id?.toString?.() || undefined,
      title: String(s.title || ''),
      solutionType: String(s.solutionType || ''),
      rationale: String(s.rationale || ''),
      expectedImpact: String(s.expectedImpact || ''),
      risks: Array.isArray(s.risks) ? s.risks : [],
      firstStep: String(s.firstStep || ''),
      whyNotChosen: Array.isArray(s.whyNotChosen) ? s.whyNotChosen : [],
    })),
  };
}

function buildUndirectedGraph(links) {
  const g = new Map();
  const add = (a, b) => {
    if (!g.has(a)) g.set(a, new Set());
    g.get(a).add(b);
  };
  (links || []).forEach((l) => {
    const from = String(l.fromCauseId);
    const to = String(l.toCauseId);
    add(from, to);
    add(to, from);
  });
  return g;
}

function shortestPath(links, startId, targetId) {
  const graph = buildUndirectedGraph(links);
  const q = [startId];
  const prev = new Map([[startId, null]]);
  while (q.length) {
    const cur = q.shift();
    if (cur === targetId) break;
    const next = graph.get(cur);
    if (!next) continue;
    next.forEach((node) => {
      if (!prev.has(node)) {
        prev.set(node, cur);
        q.push(node);
      }
    });
  }
  if (!prev.has(targetId)) return [];
  const path = [];
  let cur = targetId;
  while (cur != null) {
    path.push(cur);
    cur = prev.get(cur);
  }
  return path.reverse();
}

/** POST /retros/:id/rca/select-problems */
async function selectProblems(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const { problemIds } = req.body || {};
    const ids = Array.isArray(problemIds) ? problemIds.map((x) => String(x)) : [];
    if (ids.length > 1) {
      return res.status(400).json({ message: 'Only 1 problem can be selected for RCA', errors: [] });
    }

    const cardIdSet = new Set((retro.cards || []).map((c) => c._id.toString()));
    for (const pid of ids) {
      if (!mongoose.Types.ObjectId.isValid(pid) || !cardIdSet.has(pid)) {
        return res.status(400).json({ message: `Invalid problem card id: ${pid}`, errors: [] });
      }
    }

    for (const c of retro.cards || []) {
      c.selectedForRca = ids.includes(c._id.toString());
    }
    await retro.save();

    broadcast(io, id, 'rca:problems-selected', { problemIds: ids });

    return res.status(200).json({
      problemIds: ids,
      cards: retro.cards.map((c) => ({
        _id: c._id.toString(),
        selectedForRca: !!c.selectedForRca,
      })),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function buildProblemPayload(retro, problemCard) {
  const retroId = retro._id;
  const problemCardId = problemCard._id;
  const rootNodeId = problemNodeId(problemCardId);
  const causes = await Cause.find({ retrospectiveId: retroId, problemCardId }).lean();
  const causeIds = causes.map((c) => c._id.toString());
  const links = await CauseLink.find({
    retrospectiveId: retroId,
    $or: [{ fromCauseId: { $in: [...causeIds, rootNodeId] } }, { toCauseId: { $in: [...causeIds, rootNodeId] } }],
  }).lean();
  const votes = await CauseVote.find({ retrospectiveId: retroId, causeId: { $in: causeIds } }).lean();
  const ideas = await RcaIdea.find({ retrospectiveId: retroId, causeId: { $in: causeIds } }).lean();

  const voteAgg = {};
  votes.forEach((v) => {
    const cid = v.causeId.toString();
    if (!voteAgg[cid]) voteAgg[cid] = { up: 0, down: 0, byUser: {} };
    if (v.value === 1) voteAgg[cid].up += 1;
    else voteAgg[cid].down += 1;
    voteAgg[cid].byUser[v.userId.toString()] = v.value;
  });

  const outDegree = {};
  links.forEach((l) => {
    const from = l.fromCauseId.toString();
    outDegree[from] = (outDegree[from] || 0) + 1;
  });

  const ideasByCause = {};
  ideas.forEach((idea) => {
    const k = idea.causeId.toString();
    if (!ideasByCause[k]) ideasByCause[k] = [];
    ideasByCause[k].push(toPlain(idea));
  });

  return {
    card: {
      _id: problemCard._id.toString(),
      text: problemCard.text,
      columnId: problemCard.columnId,
      selectedForRca: !!problemCard.selectedForRca,
    },
    causes: causes.map((c) => ({
      ...toPlain(c),
      categoryIds: Array.isArray(c.categoryIds) ? c.categoryIds : [],
      voteSummary: voteAgg[c._id.toString()] || { up: 0, down: 0, byUser: {} },
      outDegree: outDegree[c._id.toString()] || 0,
      isHub: (outDegree[c._id.toString()] || 0) >= 2,
      hasIdeas: (ideasByCause[c._id.toString()] || []).length > 0,
    })),
    links: links.map((l) => toPlain(l)),
    ideasByCause,
  };
}

/** GET /retros/:id/rca/problems */
async function getProblems(req, res) {
  try {
    const { id } = req.params;
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const selected = (retro.cards || []).filter((c) => c.selectedForRca);
    const problems = [];
    for (const card of selected) {
      problems.push(await buildProblemPayload(retro, card));
    }

    const maxVotes = retro.settings?.rcaMaxCauseVotesPerUser ?? 5;
    const userVoteCount = await CauseVote.countDocuments({
      retrospectiveId: retro._id,
      userId: req.user.id,
    });

    return res.status(200).json({
      problems,
      categories: sortedCategories(retro),
      voteSettings: { maxVotesPerUser: maxVotes, userVotesUsed: userVoteCount },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/causes */
async function createCause(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;
    if (retro.status !== 'rca_phase') {
      return res.status(400).json({ message: 'RCA is only allowed in rca_phase', errors: [] });
    }

    const { problemCardId, text, position, depth, processArea, causeType, categoryIds } = req.body || {};
    if (!problemCardId || !text || !String(text).trim()) {
      return res.status(400).json({ message: 'problemCardId and text are required', errors: [] });
    }
    const card = (retro.cards || []).find((c) => c._id.toString() === String(problemCardId));
    if (!card || !card.selectedForRca) {
      return res.status(400).json({ message: 'problemCardId must be a selected RCA problem card', errors: [] });
    }

    const validCategoryIds = new Set((retro.categories || []).map((c) => String(c.id)));
    const normalizedCategoryIds = normalizeCategoryIds(categoryIds, validCategoryIds);

    const doc = await Cause.create({
      retrospectiveId: retro._id,
      problemCardId,
      text: String(text).trim(),
      depth: Number.isFinite(depth) ? depth : 0,
      authorId: req.user.id,
      position: position && typeof position === 'object' ? { x: +position.x || 0, y: +position.y || 0 } : { x: 0, y: 0 },
      categoryIds: normalizedCategoryIds,
      processArea: processArea || 'other',
      causeType: causeType || 'other',
    });

    const plain = toPlain(doc);
    plain.voteSummary = { up: 0, down: 0, byUser: {} };
    plain.outDegree = 0;
    plain.isHub = false;
    plain.hasIdeas = false;

    broadcast(io, id, 'cause:created', { cause: plain });

    return res.status(201).json(plain);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** PUT /retros/:id/rca/causes/:causeId */
async function updateCause(req, res) {
  try {
    const { id, causeId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const c = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id });
    if (!c) return res.status(404).json({ message: 'Cause not found', errors: [] });

    const { text, position, depth, processArea, causeType, categoryIds } = req.body || {};
    if (text !== undefined) c.text = String(text).trim();
    if (position && typeof position === 'object') {
      c.position = { x: +position.x || 0, y: +position.y || 0 };
    }
    if (depth !== undefined) c.depth = Number(depth);
    if (processArea !== undefined) c.processArea = processArea;
    if (causeType !== undefined) c.causeType = causeType;
    if (categoryIds !== undefined) {
      const validCategoryIds = new Set((retro.categories || []).map((cat) => String(cat.id)));
      c.categoryIds = normalizeCategoryIds(categoryIds, validCategoryIds);
    }
    await c.save();

    const plain = toPlain(c);
    broadcast(io, id, 'cause:updated', { cause: plain });
    broadcast(io, id, 'card:categories:updated', { causeId: plain._id, categoryIds: plain.categoryIds || [] });

    return res.status(200).json(plain);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** DELETE /retros/:id/rca/causes/:causeId */
async function deleteCause(req, res) {
  try {
    const { id, causeId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const c = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id });
    if (!c) return res.status(404).json({ message: 'Cause not found', errors: [] });

    await CauseLink.deleteMany({
      $or: [{ fromCauseId: c._id.toString() }, { toCauseId: c._id.toString() }],
    });
    await CauseVote.deleteMany({ causeId: c._id });
    await RcaIdea.deleteMany({ causeId: c._id });
    await c.deleteOne();

    broadcast(io, id, 'cause:deleted', { causeId: c._id.toString() });

    return res.status(200).json({ ok: true, causeId: c._id.toString() });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/cause-links */
async function createCauseLink(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const { fromCauseId, toCauseId } = req.body || {};
    if (!fromCauseId || !toCauseId || fromCauseId === toCauseId) {
      return res.status(400).json({ message: 'fromCauseId and toCauseId are required and must differ', errors: [] });
    }

    const fromId = String(fromCauseId);
    const toId = String(toCauseId);
    const fromIsProblem = isProblemNodeId(fromId);
    const toIsProblem = isProblemNodeId(toId);

    if (fromIsProblem && toIsProblem) {
      return res.status(400).json({ message: 'Cannot link problem root to itself', errors: [] });
    }

    const [a, b] = await Promise.all([
      fromIsProblem ? null : Cause.findOne({ _id: fromId, retrospectiveId: retro._id }),
      toIsProblem ? null : Cause.findOne({ _id: toId, retrospectiveId: retro._id }),
    ]);
    if (!fromIsProblem && !a) {
      return res.status(400).json({ message: 'fromCauseId must belong to this retrospective', errors: [] });
    }
    if (!toIsProblem && !b) {
      return res.status(400).json({ message: 'toCauseId must belong to this retrospective', errors: [] });
    }

    const fromProblemCardId = fromIsProblem ? fromId.slice(8) : a.problemCardId.toString();
    const toProblemCardId = toIsProblem ? toId.slice(8) : b.problemCardId.toString();
    if (fromProblemCardId !== toProblemCardId) {
      return res.status(400).json({ message: 'Links must stay within one RCA problem', errors: [] });
    }
    const hasCard = (retro.cards || []).some((c) => c._id.toString() === fromProblemCardId && c.selectedForRca);
    if (!hasCard) {
      return res.status(400).json({ message: 'Problem root is not selected for RCA', errors: [] });
    }

    let link;
    try {
      link = await CauseLink.create({
        retrospectiveId: retro._id,
        fromCauseId: fromId,
        toCauseId: toId,
      });
    } catch (e) {
      if (e.code === 11000) {
        return res.status(409).json({ message: 'Link already exists', errors: [] });
      }
      throw e;
    }

    const plain = toPlain(link);
    broadcast(io, id, 'link:created', { link: plain });

    return res.status(201).json(plain);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** DELETE /retros/:id/rca/cause-links/:linkId */
async function deleteCauseLink(req, res) {
  try {
    const { id, linkId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const link = await CauseLink.findOne({ _id: linkId, retrospectiveId: retro._id });
    if (!link) return res.status(404).json({ message: 'Link not found', errors: [] });

    await link.deleteOne();
    broadcast(io, id, 'link:deleted', { linkId: link._id.toString() });

    return res.status(200).json({ ok: true, linkId: link._id.toString() });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/cause-votes */
async function setCauseVote(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const { causeId, value } = req.body || {};
    if (!causeId || (value !== 1 && value !== -1)) {
      return res.status(400).json({ message: 'causeId and value (1 or -1) are required', errors: [] });
    }

    const cause = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id });
    if (!cause) return res.status(404).json({ message: 'Cause not found', errors: [] });

    const maxVotes = retro.settings?.rcaMaxCauseVotesPerUser ?? 5;
    const existing = await CauseVote.findOne({ causeId, userId: req.user.id });
    const totalDistinct = await CauseVote.countDocuments({ retrospectiveId: retro._id, userId: req.user.id });

    if (!existing && totalDistinct >= maxVotes) {
      return res.status(400).json({ message: 'RCA vote quota exceeded for this retrospective', errors: [] });
    }

    const vote = await CauseVote.findOneAndUpdate(
      { causeId, userId: req.user.id },
      { $set: { value, retrospectiveId: retro._id } },
      { upsert: true, new: true }
    );

    const allVotes = await CauseVote.find({ causeId }).lean();
    let up = 0;
    let down = 0;
    const byUser = {};
    allVotes.forEach((v) => {
      if (v.value === 1) up += 1;
      else down += 1;
      byUser[v.userId.toString()] = v.value;
    });

    broadcast(io, id, 'vote:changed', {
      causeId: causeId.toString(),
      voteSummary: { up, down, byUser },
    });

    return res.status(200).json(toPlain(vote));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/ideas */
async function createIdea(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const { causeId, text } = req.body || {};
    if (!causeId || !text || !String(text).trim()) {
      return res.status(400).json({ message: 'causeId and text are required', errors: [] });
    }

    const cause = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id });
    if (!cause) return res.status(404).json({ message: 'Cause not found', errors: [] });

    const idea = await RcaIdea.create({
      retrospectiveId: retro._id,
      causeId,
      text: String(text).trim(),
      authorId: req.user.id,
      status: 'idea',
    });

    const plain = toPlain(idea);
    broadcast(io, id, 'idea:created', { idea: plain });

    return res.status(201).json(plain);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** PUT /retros/:id/rca/ideas/:ideaId */
async function updateIdea(req, res) {
  try {
    const { id, ideaId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const idea = await RcaIdea.findOne({ _id: ideaId, retrospectiveId: retro._id });
    if (!idea) return res.status(404).json({ message: 'Idea not found', errors: [] });

    const { text, status } = req.body || {};
    if (text !== undefined) idea.text = String(text).trim();
    if (status !== undefined) idea.status = status;
    await idea.save();

    const plain = toPlain(idea);
    broadcast(io, id, 'idea:updated', { idea: plain });

    return res.status(200).json(plain);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Validation failed', errors: Object.values(err.errors).map((e) => e.message) });
    }
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** GET /retros/:id/categories */
async function getCategories(req, res) {
  try {
    const { id } = req.params;
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;
    return res.status(200).json(sortedCategories(retro));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/categories */
async function createCategory(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const { name, color, prompts, orderIndex } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'name is required', errors: [] });
    }
    const category = {
      id: new mongoose.Types.ObjectId().toString(),
      name: String(name).trim(),
      color: typeof color === 'string' && /^#([0-9a-fA-F]{6})$/.test(color) ? color : '#8C8C8C',
      prompts: normalizePrompts(prompts),
      orderIndex: Number.isFinite(orderIndex) ? Number(orderIndex) : (retro.categories || []).length,
      isDefault: false,
    };
    retro.categories = [...(retro.categories || []), category];
    await retro.save();
    broadcast(io, id, 'category:created', { category });
    return res.status(201).json(category);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** PUT /retros/:id/categories/:categoryId */
async function updateCategory(req, res) {
  try {
    const { id, categoryId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const category = (retro.categories || []).find((c) => String(c.id) === String(categoryId));
    if (!category) return res.status(404).json({ message: 'Category not found', errors: [] });

    const { name, color, prompts, orderIndex } = req.body || {};
    if (name !== undefined) category.name = String(name).trim();
    if (color !== undefined && /^#([0-9a-fA-F]{6})$/.test(String(color))) category.color = String(color);
    if (prompts !== undefined) category.prompts = normalizePrompts(prompts);
    if (orderIndex !== undefined && Number.isFinite(orderIndex)) category.orderIndex = Number(orderIndex);
    await retro.save();

    const plain = {
      id: String(category.id),
      name: String(category.name),
      color: String(category.color),
      prompts: Array.isArray(category.prompts) ? category.prompts : [],
      orderIndex: Number(category.orderIndex || 0),
      isDefault: !!category.isDefault,
    };
    broadcast(io, id, 'category:updated', { category: plain });
    return res.status(200).json(plain);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** DELETE /retros/:id/categories/:categoryId */
async function deleteCategory(req, res) {
  try {
    const { id, categoryId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const prevLen = (retro.categories || []).length;
    retro.categories = (retro.categories || []).filter((c) => String(c.id) !== String(categoryId));
    if (retro.categories.length === prevLen) {
      return res.status(404).json({ message: 'Category not found', errors: [] });
    }
    await retro.save();
    await Cause.updateMany(
      { retrospectiveId: retro._id, categoryIds: String(categoryId) },
      { $pull: { categoryIds: String(categoryId) } }
    );

    broadcast(io, id, 'category:deleted', { categoryId: String(categoryId) });
    return res.status(200).json({ ok: true, categoryId: String(categoryId) });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/causes/:causeId/categories */
async function setCauseCategories(req, res) {
  try {
    const { id, causeId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;
    const cause = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id });
    if (!cause) return res.status(404).json({ message: 'Cause not found', errors: [] });

    const validCategoryIds = new Set((retro.categories || []).map((cat) => String(cat.id)));
    cause.categoryIds = normalizeCategoryIds(req.body?.categoryIds, validCategoryIds);
    await cause.save();

    broadcast(io, id, 'card:categories:updated', { causeId: cause._id.toString(), categoryIds: cause.categoryIds || [] });
    return res.status(200).json({ causeId: cause._id.toString(), categoryIds: cause.categoryIds || [] });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** POST /retros/:id/rca/suggestions */
async function getAiSuggestions(req, res) {
  try {
    const { id } = req.params;
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const rawChain = Array.isArray(req.body?.focusCauseChain) ? req.body.focusCauseChain.map((x) => String(x)) : [];
    if (rawChain.length === 0) {
      return res.status(400).json({ message: 'focusCauseChain must be a non-empty string[]', errors: [] });
    }

    const focusCauseId = rawChain[rawChain.length - 1];
    if (!mongoose.Types.ObjectId.isValid(focusCauseId)) {
      return res.status(400).json({ message: 'focusCauseChain last item must be cause id', errors: [] });
    }

    const focusCause = await Cause.findOne({ _id: focusCauseId, retrospectiveId: retro._id }).lean();
    if (!focusCause) {
      return res.status(400).json({ message: 'focusCauseId does not belong to this retrospective', errors: [] });
    }

    const selectedCards = (retro.cards || []).filter((c) => c.selectedForRca);
    const problemCard =
      selectedCards.find((c) => c._id.toString() === focusCause.problemCardId.toString()) ||
      (retro.cards || []).find((c) => c._id.toString() === focusCause.problemCardId.toString());
    if (!problemCard) {
      return res.status(400).json({ message: 'Problem card for focus cause not found', errors: [] });
    }
    const rootId = problemNodeId(problemCard._id);

    const causes = await Cause.find({
      retrospectiveId: retro._id,
      problemCardId: focusCause.problemCardId,
    }).lean();
    const causeIds = causes.map((c) => c._id.toString());
    const links = await CauseLink.find({
      retrospectiveId: retro._id,
      $or: [{ fromCauseId: { $in: [...causeIds, rootId] } }, { toCauseId: { $in: [...causeIds, rootId] } }],
    }).lean();

    const pathByGraph = shortestPath(links, rootId, focusCauseId);
    const normalizedChain = rawChain.filter((idVal) => idVal === rootId || causeIds.includes(idVal));
    const finalChain = pathByGraph.length > 0 ? pathByGraph : normalizedChain;

    const ideas = await RcaIdea.find({
      retrospectiveId: retro._id,
      causeId: focusCause._id,
    })
      .sort({ createdAt: -1 })
      .lean();
    const votes = await CauseVote.find({ causeId: focusCause._id }).lean();
    const voteSummary = votes.reduce(
      (acc, v) => {
        if (v.value === 1) acc.up += 1;
        else if (v.value === -1) acc.down += 1;
        return acc;
      },
      { up: 0, down: 0 }
    );

    const byId = new Map(causes.map((c) => [c._id.toString(), c]));
    const chainNodes = finalChain
      .map((nodeId) => {
        if (nodeId === rootId) {
          return { id: nodeId, text: problemCard.text, type: 'problem_root' };
        }
        const c = byId.get(nodeId);
        if (!c) return null;
        return {
          id: nodeId,
          text: c.text,
          categoryIds: c.categoryIds || [],
          processArea: c.processArea || 'other',
          causeType: c.causeType || 'other',
        };
      })
      .filter(Boolean);

    const categoriesById = new Map((retro.categories || []).map((c) => [String(c.id), c]));
    const focusCategoryNames = (focusCause.categoryIds || [])
      .map((catId) => categoriesById.get(String(catId))?.name)
      .filter(Boolean);

    const aiPayload = {
      retrospectiveTitle: retro.title,
      focusCauseChain: finalChain,
      mainProblem: { id: problemCard._id.toString(), text: problemCard.text },
      focusCause: {
        id: focusCauseId,
        text: focusCause.text,
        categories: focusCategoryNames,
        votes: voteSummary,
      },
      chainNodes,
      existingIdeasForFocusCause: ideas.map((x) => ({ text: x.text, status: x.status })),
    };

    const suggestions = await requestSuggestions(aiPayload);
    const saved = await RcaSuggestion.create({
      retrospectiveId: retro._id,
      causeId: focusCause._id,
      focusCauseChain: finalChain,
      suggestions,
      provider: process.env.AI_PROVIDER || (String(process.env.AI_API_KEY || '').startsWith('chad-') ? 'chad' : 'openai'),
      model: process.env.AI_MODEL || 'deepseki',
      authorId: req.user?.id,
    });
    return res.status(200).json(normalizeSuggestionDoc(saved));
  } catch (err) {
    return res.status(502).json({ message: err.message || 'AI suggestion failed', errors: [] });
  }
}

/** GET /retros/:id/rca/suggestions/:causeId */
async function getLatestAiSuggestions(req, res) {
  try {
    const { id, causeId } = req.params;
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;
    if (!mongoose.Types.ObjectId.isValid(causeId)) {
      return res.status(400).json({ message: 'Invalid cause id', errors: [] });
    }
    const cause = await Cause.findOne({ _id: causeId, retrospectiveId: retro._id }).lean();
    if (!cause) {
      return res.status(404).json({ message: 'Cause not found', errors: [] });
    }
    const latest = await RcaSuggestion.findOne({
      retrospectiveId: retro._id,
      causeId: cause._id,
    }).sort({ createdAt: -1 });
    if (!latest) {
      return res.status(200).json({ focusCauseChain: [], suggestions: [] });
    }
    return res.status(200).json(normalizeSuggestionDoc(latest));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** PATCH toggle selectedForRca on a card (single selected card) — any member */
async function toggleCardRcaSelection(req, res) {
  try {
    const { id, cardId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const card = (retro.cards || []).find((c) => c._id.toString() === String(cardId));
    if (!card) return res.status(404).json({ message: 'Card not found', errors: [] });

    const nextSelected = !card.selectedForRca;
    const changed = [];
    if (nextSelected) {
      for (const c of retro.cards || []) {
        const cid = c._id.toString();
        const shouldBeSelected = cid === card._id.toString();
        if (!!c.selectedForRca !== shouldBeSelected) {
          c.selectedForRca = shouldBeSelected;
          changed.push({ cardId: cid, selectedForRca: shouldBeSelected });
        }
      }
    } else {
      card.selectedForRca = false;
      changed.push({ cardId: card._id.toString(), selectedForRca: false });
    }
    await retro.save();

    changed.forEach((item) => {
      broadcast(io, id, 'rca:card-selection', {
        cardId: item.cardId,
        selectedForRca: item.selectedForRca,
      });
    });
    broadcast(io, id, 'rca:problems-selected', {
      problemIds: (retro.cards || []).filter((c) => c.selectedForRca).map((c) => c._id.toString()),
    });

    return res.status(200).json({
      cardId: card._id.toString(),
      selectedForRca: !!card.selectedForRca,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  selectProblems,
  getProblems,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  setCauseCategories,
  createCause,
  updateCause,
  deleteCause,
  createCauseLink,
  deleteCauseLink,
  setCauseVote,
  createIdea,
  updateIdea,
  toggleCardRcaSelection,
  getAiSuggestions,
  getLatestAiSuggestions,
};
