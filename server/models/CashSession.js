const mongoose = require('mongoose');

const withdrawalSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true },
    note: { type: String, default: '' },
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true }
);

const transferSchema = new mongoose.Schema(
  {
    direction: { type: String, enum: ['cash_to_bank', 'bank_to_cash'], required: true },
    amount: { type: Number, required: true },
    bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true },
    note: { type: String, default: '' },
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true }
);

const cashSessionSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true },
    openingCash: { type: Number, default: 0 },
    cashReceived: { type: Number, default: 0 },
    cashExpenses: { type: Number, default: 0 },
    withdrawals: { type: Number, default: 0 },
    withdrawalsList: [withdrawalSchema],
    cashToBank: { type: Number, default: 0 },
    bankToCash: { type: Number, default: 0 },
    transfers: [transferSchema],
    expectedClosing: { type: Number, default: 0 },
    actualClosing: { type: Number, default: null },
    closed: { type: Boolean, default: false },
    note: { type: String, default: '' },
    openedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CashSession', cashSessionSchema);
