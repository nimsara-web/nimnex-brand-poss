const mongoose = require('mongoose');

const purchaseItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    quantity: { type: Number, required: true, min: 1 },
    purchasePrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const supplierPurchaseSchema = new mongoose.Schema(
  {
    purchaseNo: { type: String, required: true, unique: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    supplierName: { type: String, default: '' },
    items: [purchaseItemSchema],
    total: { type: Number, required: true, default: 0 },
    paidAmount: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },
    paymentMethod: { type: String, enum: ['cash', 'bank', 'credit'], default: 'credit' },
    bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', default: null },
    note: { type: String, default: '' },
    date: { type: Date, default: Date.now },
    // ✅ Dedup key — same supplier + total + items within 30s → reject
    dedupKey: { type: String, default: '' },
  },
  { timestamps: true }
);

// ✅ Auto-generate dedupKey before save
supplierPurchaseSchema.pre('save', function (next) {
  if (!this.dedupKey) {
    const itemSig = (this.items || [])
      .map((i) => `${i.product}:${i.quantity}:${i.purchasePrice}`)
      .sort()
      .join('|');
    this.dedupKey = `${this.supplier}|${this.total}|${itemSig}`;
  }
  next();
});

module.exports = mongoose.model('SupplierPurchase', supplierPurchaseSchema);
