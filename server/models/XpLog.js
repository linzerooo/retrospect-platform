const mongoose = require('mongoose');

const xpLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    action: { type: String, required: true },
    retroId: { type: mongoose.Schema.Types.ObjectId, ref: 'Retrospective' },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

xpLogSchema.index({ userId: 1, createdAt: -1 });
xpLogSchema.index({ createdAt: 1 });

module.exports = mongoose.model('XpLog', xpLogSchema);
