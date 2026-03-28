const { User, Achievement } = require('../models');
const mongoose = require('mongoose');

function toPublicUser(doc) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : doc;
  delete obj.password;
  return obj;
}

async function getProfile(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id', errors: [] });
    }
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found', errors: [] });
    }
    return res.status(200).json(toPublicUser(user));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function updateProfile(req, res) {
  try {
    const { id } = req.params;
    const currentUserId = req.user.id;
    if (id !== currentUserId) {
      return res.status(403).json({ message: 'You can only edit your own profile', errors: [] });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id', errors: [] });
    }
    const { name, avatar, settings } = req.body;
    const user = await User.findByIdAndUpdate(
      id,
      { ...(name != null && { name }), ...(avatar != null && { avatar }), ...(settings != null && { settings }) },
      { new: true, runValidators: true }
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found', errors: [] });
    }
    return res.status(200).json(toPublicUser(user));
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(422).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getStats(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id', errors: [] });
    }
    const user = await User.findById(id).select('stats');
    if (!user) {
      return res.status(404).json({ message: 'User not found', errors: [] });
    }
    return res.status(200).json(user.stats || {});
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function getAchievements(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user id', errors: [] });
    }
    const user = await User.findById(id).select('stats.badges');
    if (!user) {
      return res.status(404).json({ message: 'User not found', errors: [] });
    }
    const badgeIds = user.stats?.badges || [];
    const achievements = await Achievement.find({ _id: { $in: badgeIds } });
    return res.status(200).json(achievements);
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  getProfile,
  updateProfile,
  getStats,
  getAchievements,
};
