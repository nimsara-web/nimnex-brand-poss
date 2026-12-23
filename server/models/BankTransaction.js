const mongoose = require('mongoose');

const bankTxSchema = new mongoose.Schema(
  {
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true, index: true },
    type: { type: String, enum: ['deposit', 'withdrawal', 'transfer', 'sale', 'expense', 'purchase'], required: true },
    amount: { type: Number, required: true },
    sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', default: null },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    note: { type: String, default: '' },
    date: { type: Date, default: Date.now, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BankTransaction', bankTxSchema);
