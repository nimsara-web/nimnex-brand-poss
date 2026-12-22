const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    businessName: { type: String, default: 'NIMNEX BRAND POS' },
    businessPhone: { type: String, default: '' },
    businessEmail: { type: String, default: '' },
    businessAddress: { type: String, default: '' },
    currency: { type: String, default: 'KES' },
    currencySymbol: { type: String, default: 'KSh' },
    receiptFooter: { type: String, default: 'Thank you for shopping with us!' },
    receiptBrandColor: { type: String, default: '#1e40af' },
    logoBase64: { type: String, default: '' }, // store small logos in MongoDB
    taxRate: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
