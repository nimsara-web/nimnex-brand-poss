const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    company: { type: String, default: '' },
    openingPayable: { type: Number, default: 0 },
    payable: { type: Number, default: 0 }, // outstanding owed to supplier
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Supplier', supplierSchema);
