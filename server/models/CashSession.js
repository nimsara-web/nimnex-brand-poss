const mongoose = require('mongoose');

const cashSessionSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true }, // YYYY-MM-DD
    openingCash: { type: Number, default: 0 },
    cashReceived: { type: Number, default: 0 },
    cashExpenses: { type: Number, default: 0 },
    withdrawals: { type: Number, default: 0 },
    expectedClosing: { type: Number, default: 0 },
    actualClosing: { type: Number, default: null },
    closed: { type: Boolean, default: false },
    note: { type: String, default: '' },
    openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashSession', cashSessionSchema);
