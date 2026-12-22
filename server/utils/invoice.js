const Sale = require('../models/Sale');

const generateInvoiceNo = async () => {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const prefix = `INV-${y}${m}${d}`;

  const last = await Sale.findOne({ invoiceNo: new RegExp(`^${prefix}`) })
    .sort({ invoiceNo: -1 })
    .lean();

  let seq = 1;
  if (last) {
    const parts = last.invoiceNo.split('-');
    const lastSeq = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastSeq)) seq = lastSeq + 1;
  }
  return `${prefix}-${String(seq).padStart(4, '0')}`;
};

module.exports = { generateInvoiceNo };
