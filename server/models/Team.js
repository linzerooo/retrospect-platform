const mongoose = require('mongoose');
const crypto = require('crypto');

const teamSettingsSchema = new mongoose.Schema(
  {
    defaultTemplate: {
      type: String,
      default: 'starfish',
      enum: ['starfish', '4l', 'start-stop-continue', 'sailboat', 'custom'],
    },
    gamificationEnabled: { type: Boolean, default: true },
    publicTeam: { type: Boolean, default: false },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    memberIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    settings: {
      type: teamSettingsSchema,
      default: () => ({}),
    },
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
      default: function () {
        return crypto.randomBytes(8).toString('hex');
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Team', teamSchema);
