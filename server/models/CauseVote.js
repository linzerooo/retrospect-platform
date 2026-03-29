const mongoose = require('mongoose');

const causeVoteSchema = new mongoose.Schema(
  {
    causeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Cause',
      required: true,
    },
    retrospectiveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Retrospective',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    value: { type: Number, enum: [1, -1], required: true },
  },
  { timestamps: true }
);

causeVoteSchema.index({ causeId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('CauseVote', causeVoteSchema);
