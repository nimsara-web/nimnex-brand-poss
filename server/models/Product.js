const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    sku: { type: String, default: '', index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    type: { type: String, enum: ['general', 'clothing', 'tech'], default: 'general' },

    purchasePrice: { type: Number, default: 0, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0 },
    lowStockAlert: { type: Number, default: 5 },

    // Clothing
    sizes: [{ type: String }],
    colors: [{ type: String }],

    // Tech
    warranty: { type: String, default: '' },
    serialNumber: { type: String, default: '' },

    // Image: supports URL or base64 (small images)
    imageUrl: { type: String, default: '' },
    imageBase64: { type: String, default: '' },

    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
