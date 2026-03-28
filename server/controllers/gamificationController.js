const { Achievement, Challenge, User, Team } = require('../models');
const mongoose = require('mongoose');
const leaderboardService = require('../services/leaderboardService');

async function listAchievements(req, res) {
  try {
    const achievements = await Achievement.find({}).sort({ rarity: 1, name: 1 });
    return res.status(200).json(achievements);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getActiveChallenges(req, res) {
  try {
    const challenges = await Challenge.find({
      status: 'active',
      startDate: { $lte: new Date() },
      endDate: { $gte: new Date() },
    }).sort({ endDate: 1 });
    return res.status(200).json(challenges);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function joinChallenge(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid challenge id', errors: [] });
    }
    const challenge = await Challenge.findById(id);
    if (!challenge) {
      return res.status(404).json({ message: 'Challenge not found', errors: [] });
    }
    if (challenge.status !== 'active') {
      return res.status(400).json({ message: 'Challenge is not active', errors: [] });
    }
    const userId = req.user.id;
    if (challenge.participants.some((p) => p && p.toString() === userId)) {
      return res.status(200).json(challenge);
    }
    challenge.participants.push(userId);
    await challenge.save();
    return res.status(200).json(challenge);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getChallengeProgress(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid challenge id', errors: [] });
    }
    const challenge = await Challenge.findById(id);
    if (!challenge) {
      return res.status(404).json({ message: 'Challenge not found', errors: [] });
    }
    const progress = challenge.progress && challenge.progress instanceof Map
      ? Object.fromEntries(challenge.progress)
      : (challenge.progress || {});
    return res.status(200).json({
      progress,
      goal: challenge.goal,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getLeaderboardGlobal(req, res) {
  try {
    const entries = await leaderboardService.getGlobalLeaderboard({ limit: 100 });
    return res.status(200).json(entries);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getLeaderboardTeam(req, res) {
  try {
    const { teamId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: 'Invalid team id', errors: [] });
    }
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: 'Team not found', errors: [] });
    }
    const memberIds = [team.ownerId, ...(team.memberIds || [])].filter(Boolean);
    const isMember = memberIds.some((m) => m.toString() === req.user.id);
    if (!isMember) {
      return res.status(403).json({ message: 'Access denied to this team', errors: [] });
    }
    const entries = await leaderboardService.getTeamLeaderboard(teamId, { limit: 100 });
    return res.status(200).json(entries);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getLeaderboardSprint(req, res) {
  try {
    const entries = await leaderboardService.getSprintLeaderboard({ days: 30, limit: 100 });
    return res.status(200).json(entries);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  listAchievements,
  getActiveChallenges,
  joinChallenge,
  getChallengeProgress,
  getLeaderboardGlobal,
  getLeaderboardTeam,
  getLeaderboardSprint,
};
