const mongoose = require('mongoose');

const journalLineSchema = new mongoose.Schema(
  {
    account: { type: String, required: true }, // e.g. "Cash", "Sales", "Bank"
    type: { type: String, enum: ['debit', 'credit'], required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const journalEntrySchema = new mongoose.Schema(
  {
    entryNo: { type: String, required: true, unique: true },
    date: { type: Date, default: Date.now, index: true },
    description: { type: String, required: true },
    reference: { type: String, default: '' }, // invoice no / purchase no
    refType: { type: String, enum: ['sale', 'purchase', 'expense', 'payment', 'manual', 'refund'], default: 'manual' },
    lines: [journalLineSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JournalEntry', journalEntrySchema);
