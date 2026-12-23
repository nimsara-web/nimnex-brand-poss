const mongoose = require('mongoose');

const bankAccountSchema = new mongoose.Schema(
  {
    bankName: { type: String, required: true, trim: true },
    accountName: { type: String, required: true, trim: true },
    accountNumber: { type: String, default: '' },
    branch: { type: String, default: '' },
    openingBalance: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BankAccount', bankAccountSchema);
