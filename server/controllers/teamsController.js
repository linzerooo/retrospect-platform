const { Team, User, Retrospective } = require('../models');
const mongoose = require('mongoose');
const crypto = require('crypto');

function isMemberOrOwner(team, userId) {
  const id = userId?.toString();
  return team.ownerId?.toString() === id || (team.memberIds || []).some((m) => m?.toString() === id);
}

function isOwner(team, userId) {
  return team.ownerId?.toString() === userId?.toString();
}

async function list(req, res) {
  try {
    const userId = req.user.id;
    const teams = await Team.find({
      $or: [{ ownerId: userId }, { memberIds: userId }],
    }).sort({ createdAt: -1 });
    return res.status(200).json(teams);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function create(req, res) {
  try {
    const { name, description, settings } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Team name is required', errors: [] });
    }
    const team = await Team.create({
      name: name.trim(),
      description: description?.trim() || '',
      ownerId: req.user.id,
      memberIds: [req.user.id],
      settings: settings || {},
    });
    await User.findByIdAndUpdate(req.user.id, { $addToSet: { teamIds: team._id } });
    return res.status(201).json(team);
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
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isMemberOrOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Access denied to this team', errors: [] });
    }
    return res.status(200).json(team);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function update(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Only owner can update the team', errors: [] });
    }
    const { name, description, settings } = req.body;
    if (name != null) team.name = name.trim();
    if (description != null) team.description = description.trim();
    if (settings != null) team.settings = { ...team.settings, ...settings };
    await team.save();
    return res.status(200).json(team);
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
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Only owner can delete the team', errors: [] });
    }
    await Team.findByIdAndDelete(id);
    await User.updateMany({}, { $pull: { teamIds: id } });
    return res.status(204).send();
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function generateInvite(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Only owner can generate invite code', errors: [] });
    }
    team.inviteCode = crypto.randomBytes(8).toString('hex');
    await team.save();
    return res.status(200).json({ inviteCode: team.inviteCode });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

/** Вступление в команду только по коду приглашения (без teamId). */
async function joinByInviteCode(req, res) {
  try {
    const { inviteCode } = req.body;
    if (!inviteCode || !String(inviteCode).trim()) {
      return res.status(400).json({ message: 'inviteCode is required', errors: [] });
    }
    const code = String(inviteCode).trim();
    const team = await Team.findOne({ inviteCode: code });
    if (!team) {
      return res.status(404).json({ message: 'Invalid or expired invite code', errors: [] });
    }
    const userId = req.user.id;
    if (team.memberIds.some((m) => m.toString() === userId)) {
      return res.status(200).json(team);
    }
    team.memberIds.push(userId);
    await team.save();
    await User.findByIdAndUpdate(userId, { $addToSet: { teamIds: team._id } });
    return res.status(200).json(team);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function join(req, res) {
  try {
    const { id } = req.params;
    const { inviteCode } = req.body;
    if (!inviteCode) {
      return res.status(400).json({ message: 'inviteCode is required', errors: [] });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (team.inviteCode !== inviteCode) {
      return res.status(400).json({ message: 'Invalid or expired invite code', errors: [] });
    }
    const userId = req.user.id;
    if (team.memberIds.some((m) => m.toString() === userId)) {
      return res.status(200).json(team);
    }
    team.memberIds.push(userId);
    await team.save();
    await User.findByIdAndUpdate(userId, { $addToSet: { teamIds: team._id } });
    return res.status(200).json(team);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function removeMember(req, res) {
  try {
    const { id, userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Only owner can remove members', errors: [] });
    }
    if (team.ownerId.toString() === userId) {
      return res.status(400).json({ message: 'Cannot remove owner', errors: [] });
    }
    team.memberIds = team.memberIds.filter((m) => m.toString() !== userId);
    await team.save();
    await User.findByIdAndUpdate(userId, { $pull: { teamIds: id } });
    return res.status(200).json(team);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function listRetros(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isMemberOrOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Access denied to this team', errors: [] });
    }
    const retros = await Retrospective.find({ teamId: id }).sort({ createdAt: -1 });
    return res.status(200).json(retros);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getAnalytics(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    if (!isMemberOrOwner(team, req.user.id)) {
      return res.status(403).json({ message: 'Access denied to this team', errors: [] });
    }
    const retros = await Retrospective.find({ teamId: id });
    const completed = retros.filter((r) => r.status === 'completed');
    let totalCards = 0;
    let totalActions = 0;
    retros.forEach((r) => {
      totalCards += (r.cards && r.cards.length) || 0;
      totalActions += (r.actionItems && r.actionItems.length) || 0;
    });
    return res.status(200).json({
      totalRetros: retros.length,
      completedRetros: completed.length,
      totalCards,
      totalActions,
    });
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
  generateInvite,
  joinByInviteCode,
  join,
  removeMember,
  listRetros,
  getAnalytics,
};
