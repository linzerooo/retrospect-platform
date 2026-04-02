const mongoose = require('mongoose');

const columnSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const cardSchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
    text: { type: String, required: true },
    columnId: { type: String, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: '' },
    authorAnonymousId: { type: String, default: '' },
    isAnonymous: { type: Boolean, default: false },
    shfCategory: { type: String, default: '' },
    votes: { type: Number, default: 0 },
    voters: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    /** Выбрана как корневая карточка для RCA (одна на ретро) */
    selectedForRca: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const graphSchema = new mongoose.Schema(
  {
    nodes: { type: mongoose.Schema.Types.Mixed, default: [] },
    edges: { type: mongoose.Schema.Types.Mixed, default: [] },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, required: true, match: /^#([0-9a-fA-F]{6})$/ },
    prompts: { type: [String], default: [] },
    orderIndex: { type: Number, default: 0 },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false }
);

const actionItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'done', 'cancelled'],
      default: 'pending',
    },
    linkedCardIds: [{ type: mongoose.Schema.Types.ObjectId }],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const gamificationSchema = new mongoose.Schema(
  {
    xpAwarded: { type: Number, default: 0 },
    badgesUnlocked: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Achievement' }],
  },
  { _id: false }
);

const retrospectiveSettingsSchema = new mongoose.Schema(
  {
    timers: { type: mongoose.Schema.Types.Mixed, default: {} },
    anonymousVoting: { type: Boolean, default: false },
    maxVotesPerUser: { type: Number, default: 5 },
    /** Лимит голосов like/dislike по причинам RCA на участника за ретро */
    rcaMaxCauseVotesPerUser: { type: Number, default: 5 },
    gamificationEnabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const analysisResultsSchema = new mongoose.Schema(
  {
    rootCauses: { type: [mongoose.Schema.Types.Mixed], default: [] },
    cycles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    averagePathLength: { type: Number, default: 0 },
  },
  { _id: false }
);

const retrospectiveSchema = new mongoose.Schema(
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
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    template: {
      type: String,
      enum: ['starfish', '4l', 'start-stop-continue', 'sailboat', 'custom'],
      default: 'starfish',
    },
    status: {
      type: String,
      enum: ['created', 'ideation', 'linking', 'rca_phase', 'analysis', 'completed'],
      default: 'created',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    columns: {
      type: [columnSchema],
      default: [],
    },
    cards: {
      type: [cardSchema],
      default: [],
    },
    categories: {
      type: [categorySchema],
      default: [],
    },
    graph: {
      type: graphSchema,
      default: () => ({}),
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
    gamification: {
      type: gamificationSchema,
      default: () => ({}),
    },
    settings: {
      type: retrospectiveSettingsSchema,
      default: () => ({}),
    },
    completedAt: {
      type: Date,
      default: null,
    },
    analysisResults: {
      type: analysisResultsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Retrospective', retrospectiveSchema);
