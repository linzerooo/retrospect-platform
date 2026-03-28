const mongoose = require('mongoose');

const conditionSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true },
    threshold: { type: mongoose.Schema.Types.Mixed },
    scope: { type: String, default: '' },
  },
  { _id: false }
);

const achievementSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    icon: {
      type: String,
      default: '',
      trim: true,
    },
    condition: {
      type: conditionSchema,
      required: true,
    },
    xpReward: {
      type: Number,
      default: 0,
    },
    rarity: {
      type: String,
      default: 'common',
      enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Achievement', achievementSchema);
