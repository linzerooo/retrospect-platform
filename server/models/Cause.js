const mongoose = require('mongoose');

const PROCESS_AREAS = [
  'communication',
  'process',
  'tools',
  'people',
  'environment',
  'requirements',
  'other',
];

const CAUSE_TYPES = ['direct', 'contributing', 'root_like', 'other'];

const causeSchema = new mongoose.Schema(
  {
    retrospectiveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Retrospective',
      required: true,
      index: true,
    },
    /** ID карточки-проблемы внутри ретро (cards[]. _id) */
    problemCardId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    text: { type: String, required: true, trim: true },
    depth: { type: Number, default: 0 },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
    /** Категории причины (id из retrospective.categories[]) */
    categoryIds: { type: [String], default: [] },
    processArea: { type: String, enum: PROCESS_AREAS, default: 'other' },
    causeType: { type: String, enum: CAUSE_TYPES, default: 'other' },
  },
  { timestamps: true }
);

causeSchema.index({ retrospectiveId: 1, problemCardId: 1 });

const Cause = mongoose.model('Cause', causeSchema);
Cause.PROCESS_AREAS = PROCESS_AREAS;
Cause.CAUSE_TYPES = CAUSE_TYPES;
module.exports = Cause;
