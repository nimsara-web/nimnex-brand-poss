const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    businessName: { type: String, default: 'NIMNEX BRAND POS' },
    businessPhone: { type: String, default: '' },
    businessEmail: { type: String, default: '' },
    businessAddress: { type: String, default: '' },
    currency: { type: String, default: 'LKR' },
    currencySymbol: { type: String, default: 'Rs' },
    receiptFooter: { type: String, default: 'Thank you for shopping with us!' },
    receiptBrandColor: { type: String, default: '#1e40af' },
    logoBase64: { type: String, default: '' },
    taxRate: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
