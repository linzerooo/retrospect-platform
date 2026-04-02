const mongoose = require('mongoose');

const causeLinkSchema = new mongoose.Schema(
  {
    retrospectiveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Retrospective',
      required: true,
      index: true,
    },
    fromCauseId: {
      type: String,
      required: true,
    },
    toCauseId: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

causeLinkSchema.index({ retrospectiveId: 1, fromCauseId: 1, toCauseId: 1 }, { unique: true });

module.exports = mongoose.model('CauseLink', causeLinkSchema);
