const mongoose = require('mongoose');
const { Retrospective, Team, User, Cause, CauseLink, CauseVote, RcaIdea } = require('../models');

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

async function isFacilitator(retro, userId) {
  if (retro.createdBy && retro.createdBy.toString() === userId) return true;
  const user = await User.findById(userId).select('role').lean();
  return user && Array.isArray(user.role) && (user.role.includes('facilitator') || user.role.includes('admin'));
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

/** POST /retros/:id/rca/select-problems */
async function selectProblems(req, res) {
  try {
    const { id } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const can = await isFacilitator(retro, req.user.id);
    if (!can) {
      return res.status(403).json({ message: 'Only facilitator can select RCA problems', errors: [] });
    }

    const { problemIds } = req.body || {};
    const ids = Array.isArray(problemIds) ? problemIds.map((x) => String(x)) : [];
    if (ids.length > 2) {
      return res.status(400).json({ message: 'At most 2 problems can be selected for RCA', errors: [] });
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
  const causes = await Cause.find({ retrospectiveId: retroId, problemCardId }).lean();
  const causeIds = causes.map((c) => c._id);
  const links = await CauseLink.find({
    retrospectiveId: retroId,
    $or: [{ fromCauseId: { $in: causeIds } }, { toCauseId: { $in: causeIds } }],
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

    const { problemCardId, text, position, depth, processArea, causeType } = req.body || {};
    if (!problemCardId || !text || !String(text).trim()) {
      return res.status(400).json({ message: 'problemCardId and text are required', errors: [] });
    }
    const card = (retro.cards || []).find((c) => c._id.toString() === String(problemCardId));
    if (!card || !card.selectedForRca) {
      return res.status(400).json({ message: 'problemCardId must be a selected RCA problem card', errors: [] });
    }

    const doc = await Cause.create({
      retrospectiveId: retro._id,
      problemCardId,
      text: String(text).trim(),
      depth: Number.isFinite(depth) ? depth : 0,
      authorId: req.user.id,
      position: position && typeof position === 'object' ? { x: +position.x || 0, y: +position.y || 0 } : { x: 0, y: 0 },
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

    const { text, position, depth, processArea, causeType } = req.body || {};
    if (text !== undefined) c.text = String(text).trim();
    if (position && typeof position === 'object') {
      c.position = { x: +position.x || 0, y: +position.y || 0 };
    }
    if (depth !== undefined) c.depth = Number(depth);
    if (processArea !== undefined) c.processArea = processArea;
    if (causeType !== undefined) c.causeType = causeType;
    await c.save();

    const plain = toPlain(c);
    broadcast(io, id, 'cause:updated', { cause: plain });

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
      $or: [{ fromCauseId: c._id }, { toCauseId: c._id }],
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

    const [a, b] = await Promise.all([
      Cause.findOne({ _id: fromCauseId, retrospectiveId: retro._id }),
      Cause.findOne({ _id: toCauseId, retrospectiveId: retro._id }),
    ]);
    if (!a || !b) {
      return res.status(400).json({ message: 'Both causes must belong to this retrospective', errors: [] });
    }
    if (a.problemCardId.toString() !== b.problemCardId.toString()) {
      return res.status(400).json({ message: 'Causes must belong to the same problem', errors: [] });
    }

    let link;
    try {
      link = await CauseLink.create({
        retrospectiveId: retro._id,
        fromCauseId,
        toCauseId,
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

/** PATCH toggle selectedForRca on a card (max 2) — any member */
async function toggleCardRcaSelection(req, res) {
  try {
    const { id, cardId } = req.params;
    const io = req.app.get('io');
    const retro = await ensureRetroMember(req, res, id);
    if (!retro) return;

    const card = (retro.cards || []).find((c) => c._id.toString() === String(cardId));
    if (!card) return res.status(404).json({ message: 'Card not found', errors: [] });

    const selectedCount = (retro.cards || []).filter((c) => c.selectedForRca).length;
    if (!card.selectedForRca && selectedCount >= 2) {
      return res.status(400).json({ message: 'At most 2 cards can be selected for RCA', errors: [] });
    }

    card.selectedForRca = !card.selectedForRca;
    await retro.save();

    broadcast(io, id, 'rca:card-selection', {
      cardId: card._id.toString(),
      selectedForRca: card.selectedForRca,
    });

    return res.status(200).json({
      cardId: card._id.toString(),
      selectedForRca: card.selectedForRca,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  selectProblems,
  getProblems,
  createCause,
  updateCause,
  deleteCause,
  createCauseLink,
  deleteCauseLink,
  setCauseVote,
  createIdea,
  updateIdea,
  toggleCardRcaSelection,
};
