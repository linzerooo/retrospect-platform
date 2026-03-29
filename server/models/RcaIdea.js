const mongoose = require('mongoose');

const ideaStatusEnum = ['idea', 'will_implement', 'implemented', 'rejected'];

const rcaIdeaSchema = new mongoose.Schema(
  {
    retrospectiveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Retrospective',
      required: true,
      index: true,
    },
    causeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Cause',
      required: true,
    },
    text: { type: String, required: true, trim: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ideaStatusEnum,
      default: 'idea',
    },
  },
  { timestamps: true }
);

rcaIdeaSchema.index({ retrospectiveId: 1, causeId: 1 });

const RcaIdea = mongoose.model('RcaIdea', rcaIdeaSchema);
RcaIdea.STATUSES = ideaStatusEnum;
module.exports = RcaIdea;
