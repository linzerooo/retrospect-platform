const mongoose = require('mongoose');

const statsSchema = new mongoose.Schema(
  {
    level: { type: Number, default: 1 },
    xp: { type: Number, default: 0 },
    badges: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Achievement' }],
    retrospectivesCount: { type: Number, default: 0 },
    cardsCreated: { type: Number, default: 0 },
    votesReceived: { type: Number, default: 0 },
    connectionsCreated: { type: Number, default: 0 },
  },
  { _id: false }
);

const settingsSchema = new mongoose.Schema(
  {
    emailNotifications: { type: Boolean, default: true },
    anonymousByDefault: { type: Boolean, default: false },
    theme: { type: String, default: 'light', enum: ['light', 'dark', 'system'] },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
      type: [String],
      enum: ['user', 'facilitator', 'admin'],
      default: ['user'],
    },
    teamIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team',
      },
    ],
    stats: {
      type: statsSchema,
      default: () => ({}),
    },
    settings: {
      type: settingsSchema,
      default: () => ({}),
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('User', userSchema);
