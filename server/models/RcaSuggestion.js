const mongoose = require('mongoose');

const solutionTypeEnum = ['process_change', 'technical_change', 'people_or_communication_change'];
const impactEnum = ['low', 'medium', 'high'];

const suggestionItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    solutionType: { type: String, enum: solutionTypeEnum, required: true },
    rationale: { type: String, required: true, trim: true },
    expectedImpact: { type: String, enum: impactEnum, required: true },
    risks: { type: [String], default: [] },
    firstStep: { type: String, required: true, trim: true },
    whyNotChosen: { type: [String], default: [] },
  },
  { _id: true }
);

const rcaSuggestionSchema = new mongoose.Schema(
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
      index: true,
    },
    focusCauseChain: { type: [String], default: [] },
    suggestions: { type: [suggestionItemSchema], default: [] },
    provider: { type: String, default: '' },
    model: { type: String, default: '' },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

rcaSuggestionSchema.index({ retrospectiveId: 1, causeId: 1, createdAt: -1 });

module.exports = mongoose.model('RcaSuggestion', rcaSuggestionSchema);

