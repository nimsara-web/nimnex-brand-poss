const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    businessName: { type: String, default: 'NIMNEX BRAND POS' },
    businessTagline: { type: String, default: 'WEAR THE DIFFERENCE' },
    businessPhone: { type: String, default: '' },
    businessEmail: { type: String, default: '' },
    businessAddress: { type: String, default: '' },
    businessWebsite: { type: String, default: '' },

    currency: { type: String, default: 'LKR' },
    currencySymbol: { type: String, default: 'Rs.' },

    receiptFooter: { type: String, default: 'Thank you for choosing NIMNEX!' },
    receiptBrandColor: { type: String, default: '#1e40af' },
    invoiceThankYou: { type: String, default: 'Thank You!' },
    invoiceThankYouSub: { type: String, default: 'For shopping with NIMNEX' },

    logoBase64: { type: String, default: '' },
    taxRate: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
