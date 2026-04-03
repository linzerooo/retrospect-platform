const { Retrospective, Team } = require('../models');
const mongoose = require('mongoose');
const analyticsService = require('../services/analyticsService');
const { getDefaultColumnsForTemplate } = require('../utils/templateColumns');

function getDefaultCategories() {
  return [
    { id: new mongoose.Types.ObjectId().toString(), name: 'Люди', color: '#FF6B6B', prompts: [], orderIndex: 0, isDefault: true },
    { id: new mongoose.Types.ObjectId().toString(), name: 'Процессы', color: '#4A90E2', prompts: [], orderIndex: 1, isDefault: true },
    { id: new mongoose.Types.ObjectId().toString(), name: 'Инструменты', color: '#50E3C2', prompts: [], orderIndex: 2, isDefault: true },
    { id: new mongoose.Types.ObjectId().toString(), name: 'Технологии', color: '#F5A623', prompts: [], orderIndex: 3, isDefault: true },
    { id: new mongoose.Types.ObjectId().toString(), name: 'Другое', color: '#8C8C8C', prompts: [], orderIndex: 4, isDefault: true },
  ];
}

async function getTeamAndRetro(teamId, retroId, userId) {
  const team = await Team.findById(teamId);
  if (!team) return { team: null, retro: null, allowed: false };
  const isMember =
    team.ownerId?.toString() === userId ||
    (team.memberIds || []).some((m) => m?.toString() === userId);
  if (!isMember) return { team, retro: null, allowed: false };
  const retro = await Retrospective.findById(retroId);
  if (!retro || retro.teamId?.toString() !== teamId) return { team, retro: null, allowed: true };
  return { team, retro, allowed: true };
}

async function list(req, res) {
  try {
    const { teamId, status } = req.query;
    const userId = req.user.id;
    const teams = await Team.find({
      $or: [{ ownerId: userId }, { memberIds: userId }],
    }).select('_id');
    const teamIds = teams.map((t) => t._id);
    const filter = { teamId: { $in: teamIds } };
    if (teamId) filter.teamId = teamId;
    if (status) filter.status = status;
    const retros = await Retrospective.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(retros);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function create(req, res) {
  try {
    const { title, teamId, template, settings, description } = req.body;
    if (!title || !teamId) {
      return res.status(400).json({ message: 'title and teamId are required', errors: [] });
    }
    const { team, allowed } = await getTeamAndRetro(teamId, null, req.user.id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied to this team', errors: [] });
    }
    const tpl = template || 'starfish';
    const columns = getDefaultColumnsForTemplate(tpl);
    const retro = await Retrospective.create({
      title: title.trim(),
      description: description ? String(description).trim() : '',
      teamId,
      template: tpl,
      createdBy: req.user.id,
      settings: settings || {},
      columns,
      categories: getDefaultCategories(),
    });
    return res.status(201).json(retro);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getById(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid retro id', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const data = retro.toObject ? retro.toObject() : retro;
    if (!data.columns || data.columns.length === 0) {
      data.columns = getDefaultColumnsForTemplate(data.template || 'starfish');
    }
    if (!Array.isArray(data.categories) || data.categories.length === 0) {
      data.categories = getDefaultCategories();
    }
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function update(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid retro id', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const { title, description, template, status, columns, settings } = req.body;
    if (title != null) retro.title = title.trim();
    if (description != null) retro.description = String(description).trim();
    if (template != null) retro.template = template;
    if (status != null) retro.status = status;
    if (columns != null) retro.columns = columns;
    if (settings != null) retro.settings = { ...retro.settings, ...settings };
    if (status === 'completed') retro.completedAt = retro.completedAt || new Date();
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function remove(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid retro id', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    await Retrospective.findByIdAndDelete(id);
    return res.status(204).send();
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function addCard(req, res) {
  try {
    const { id } = req.params;
    const { text, columnId, authorAnonymousId, shfCategory } = req.body;
    if (!text || !columnId) {
      return res.status(400).json({ message: 'text and columnId are required', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    retro.cards.push({
      text: text.trim(),
      columnId,
      authorId: req.user.id,
      authorAnonymousId: authorAnonymousId || '',
      shfCategory: shfCategory || '',
      votes: 0,
      voters: [],
    });
    await retro.save();
    return res.status(201).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function updateCard(req, res) {
  try {
    const { id, cardId } = req.params;
    const { text, columnId } = req.body;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const card = retro.cards.id(cardId);
    if (!card) {
      return res.status(404).json({ message: 'Card not found', errors: [] });
    }
    if (text != null) card.text = text.trim();
    if (columnId != null) card.columnId = columnId;
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function deleteCard(req, res) {
  try {
    const { id, cardId } = req.params;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const card = retro.cards.id(cardId);
    if (!card) {
      return res.status(404).json({ message: 'Card not found', errors: [] });
    }
    card.deleteOne();
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function addEdge(req, res) {
  try {
    const { id } = req.params;
    const { sourceId, targetId } = req.body;
    if (!sourceId || !targetId) {
      return res.status(400).json({ message: 'sourceId and targetId are required', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const edges = Array.isArray(retro.graph.edges) ? retro.graph.edges : [];
    const edge = { id: new mongoose.Types.ObjectId().toString(), sourceId, targetId };
    edges.push(edge);
    retro.graph = retro.graph || {};
    retro.graph.edges = edges;
    await retro.save();
    return res.status(201).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function deleteEdge(req, res) {
  try {
    const { id, edgeId } = req.params;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const edges = Array.isArray(retro.graph.edges) ? retro.graph.edges : [];
    const filtered = edges.filter((e) => (e.id || e._id) !== edgeId);
    if (filtered.length === edges.length) {
      return res.status(404).json({ message: 'Edge not found', errors: [] });
    }
    retro.graph = retro.graph || {};
    retro.graph.edges = filtered;
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function vote(req, res) {
  try {
    const { id } = req.params;
    const { cardId } = req.body;
    if (!cardId) {
      return res.status(400).json({ message: 'cardId is required', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const card = retro.cards.id(cardId);
    if (!card) {
      return res.status(404).json({ message: 'Card not found', errors: [] });
    }
    const maxVotes = retro.settings?.maxVotesPerUser ?? 5;
    const userVotes = retro.cards.filter((c) =>
      (c.voters || []).some((v) => v && v.toString() === req.user.id)
    ).length;
    if (userVotes >= maxVotes && !card.voters?.some((v) => v && v.toString() === req.user.id)) {
      return res.status(400).json({ message: 'Max votes per user exceeded', errors: [] });
    }
    const alreadyVoted = card.voters?.some((v) => v && v.toString() === req.user.id);
    if (alreadyVoted) {
      card.voters = card.voters.filter((v) => v && v.toString() !== req.user.id);
      card.votes = Math.max(0, (card.votes || 0) - 1);
    } else {
      if (!card.voters) card.voters = [];
      card.voters.push(req.user.id);
      card.votes = (card.votes || 0) + 1;
    }
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function listActions(req, res) {
  try {
    const { id } = req.params;
    const retro = await Retrospective.findById(id).select('actionItems');
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    return res.status(200).json(retro.actionItems || []);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function addAction(req, res) {
  try {
    const { id } = req.params;
    const { text, assignedTo, dueDate, linkedCardIds } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'text is required', errors: [] });
    }
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const normalizedAssignedTo =
      assignedTo === '' || assignedTo === null || assignedTo === undefined ? undefined : assignedTo;
    retro.actionItems.push({
      text: text.trim(),
      assignedTo: normalizedAssignedTo,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      linkedCardIds: linkedCardIds || [],
    });
    await retro.save();
    return res.status(201).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function updateAction(req, res) {
  try {
    const { id, actionId } = req.params;
    const { text, assignedTo, dueDate, status } = req.body;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const action = retro.actionItems.id(actionId);
    if (!action) {
      return res.status(404).json({ message: 'Action item not found', errors: [] });
    }
    if (text != null) action.text = text.trim();
    if (assignedTo !== undefined) {
      action.assignedTo =
        assignedTo === '' || assignedTo === null ? undefined : assignedTo;
    }
    if (dueDate != null) action.dueDate = new Date(dueDate);
    if (status != null) action.status = status;
    action.updatedAt = new Date();
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function deleteAction(req, res) {
  try {
    const { id, actionId } = req.params;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const action = retro.actionItems.id(actionId);
    if (!action) {
      return res.status(404).json({ message: 'Action item not found', errors: [] });
    }
    action.deleteOne();
    await retro.save();
    return res.status(200).json(retro);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getRootCauses(req, res) {
  try {
    const { id } = req.params;
    const retro = await Retrospective.findById(id).select('cards graph analysisResults teamId');
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const nodes = (retro.cards || []).map((c) => ({ id: c._id?.toString() }));
    const edges = Array.isArray(retro.graph?.edges) ? retro.graph.edges : [];
    const cardsWithVotes = {};
    (retro.cards || []).forEach((c) => {
      const cid = c._id?.toString();
      if (cid) cardsWithVotes[cid] = c.votes ?? 0;
    });
    const rootCauses = analyticsService.getRootCauses(nodes, edges, cardsWithVotes, { topK: 10 });
    return res.status(200).json(rootCauses);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getGraph(req, res) {
  try {
    const { id } = req.params;
    const retro = await Retrospective.findById(id).select('graph teamId');
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const graph = retro.graph || { nodes: [], edges: [] };
    return res.status(200).json(graph);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getStats(req, res) {
  try {
    const { id } = req.params;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    const totalCards = (retro.cards && retro.cards.length) || 0;
    const totalVotes = (retro.cards && retro.cards.reduce((s, c) => s + (c.votes || 0), 0)) || 0;
    const edges = retro.graph?.edges || [];
    const totalEdges = Array.isArray(edges) ? edges.length : 0;
    const nodes = (retro.cards || []).map((c) => ({ id: c._id?.toString() }));
    const { averagePathLength } = analyticsService.getChainLengths(nodes, edges);
    return res.status(200).json({
      totalCards,
      totalVotes,
      totalEdges,
      averagePathLength,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function exportPdf(req, res) {
  try {
    const { id } = req.params;
    const retro = await Retrospective.findById(id);
    if (!retro) {
      return res.status(404).json({ message: 'Retrospective not found', errors: [] });
    }
    const { allowed } = await getTeamAndRetro(retro.teamId.toString(), id, req.user.id);
    if (!allowed) {
      return res.status(403).json({ message: 'Access denied', errors: [] });
    }
    // Заглушка: в реальности генерировать PDF (pdfkit и т.д.)
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="retro-${id}.pdf"`);
    return res.status(200).send(Buffer.from('%PDF-1.4 placeholder'));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  list,
  create,
  getById,
  update,
  remove,
  addCard,
  updateCard,
  deleteCard,
  addEdge,
  deleteEdge,
  vote,
  listActions,
  addAction,
  updateAction,
  deleteAction,
  getRootCauses,
  getGraph,
  getStats,
  exportPdf,
};
