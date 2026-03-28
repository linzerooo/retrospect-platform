const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema(
  {
    metric: { type: String, required: true, trim: true },
    target: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const rewardSchema = new mongoose.Schema(
  {
    xp: { type: Number, default: 0 },
    badgeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Achievement' },
  },
  { _id: false }
);

const challengeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    type: {
      type: String,
      enum: ['individual', 'team'],
      default: 'individual',
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    goal: {
      type: goalSchema,
      required: true,
    },
    reward: {
      type: rewardSchema,
      default: () => ({}),
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    progress: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: () => new Map(),
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'completed', 'cancelled'],
      default: 'draft',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Challenge', challengeSchema);
