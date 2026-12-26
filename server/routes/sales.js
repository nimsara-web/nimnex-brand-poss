const express = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const StockMovement = require('../models/StockMovement');
const Payment = require('../models/Payment');
const BankAccount = require('../models/BankAccount');
const BankTransaction = require('../models/BankTransaction');
const { protect } = require('../middleware/auth');
const { generateInvoiceNo } = require('../utils/invoice');
const { createJournalEntry } = require('../utils/journal');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  try {
    const { search, from, to, limit } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { invoiceNo: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
      ];
    }
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }
    const sales = await Sale.find(query).sort({ createdAt: -1 }).limit(Number(limit) || 200);
    res.json(sales);
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id).populate('bankAccount', 'bankName accountName');
    if (!sale) return res.status(404).json({ message: 'Sale not found' });
    res.json(sale);
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

/* ============================================================
   CREATE SALE
   ============================================================ */
router.post('/', async (req, res) => {
  try {
    const {
      items, discountType = 'none', discountValue = 0, paymentMethod = 'cash',
      paidAmount = 0, customerId = null, customerName = 'Walk-in Customer',
      bankAccountId = null, note = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    for (const it of items) {
      if (!it.product) return res.status(400).json({ message: 'Invalid item' });
      const prod = await Product.findById(it.product);
      if (!prod) return res.status(400).json({ message: `Product not found: ${it.name}` });
      if (prod.stock < it.quantity) {
        return res.status(400).json({ message: `Insufficient stock for ${prod.name} (available: ${prod.stock})` });
      }
    }

    let subtotal = 0;
    const processedItems = [];
    for (const it of items) {
      const prod = await Product.findById(it.product);
      const price = Number(it.price) || prod.sellingPrice;
      const quantity = Number(it.quantity);
      const lineTotal = price * quantity;
      subtotal += lineTotal;
      processedItems.push({
        product: prod._id, name: prod.name, sku: prod.sku,
        size: it.size || '', color: it.color || '',
        warranty: it.warranty || prod.warranty || '',
        serialNumber: it.serialNumber || '',
        quantity, price, purchasePrice: prod.purchasePrice || 0, total: lineTotal,
      });
    }

    let discountAmount = 0;
    if (discountType === 'percent') discountAmount = (subtotal * Number(discountValue)) / 100;
    else if (discountType === 'fixed') discountAmount = Number(discountValue);
    discountAmount = Math.max(0, Math.min(discountAmount, subtotal));
    const grandTotal = subtotal - discountAmount;
    const paid = Number(paidAmount) || 0;
    const balanceDue = Math.max(0, grandTotal - paid);
    const changeGiven = Math.max(0, paid - grandTotal);

    let customerSnapshot = { customerName: customerName || 'Walk-in Customer', customerPhone: '', customerEmail: '', customerAddress: '' };
    if (customerId) {
      const cust = await Customer.findById(customerId);
      if (cust) customerSnapshot = { customerName: cust.name, customerPhone: cust.phone || '', customerEmail: cust.email || '', customerAddress: cust.address || '' };
    }

    const invoiceNo = await generateInvoiceNo();

    const sale = await Sale.create({
      invoiceNo, items: processedItems, subtotal, discountType,
      discountValue: Number(discountValue) || 0, discountAmount, grandTotal,
      paidAmount: paid, balanceDue, changeGiven, paymentMethod,
      bankAccount: bankAccountId || null, customer: customerId || null,
      ...customerSnapshot, note, soldBy: req.user._id,
      status: balanceDue > 0 ? 'partial' : 'completed',
    });

    for (const it of processedItems) {
      await Product.findByIdAndUpdate(it.product, { $inc: { stock: -it.quantity } });
      await StockMovement.create({
        product: it.product, type: 'sale', quantity: -it.quantity,
        reason: `Sale ${invoiceNo}`, sale: sale._id,
      });
    }

    if (paid > 0) {
      await Payment.create({ sale: sale._id, customer: customerId || null, amount: paid, method: paymentMethod, type: 'sale' });
    }

    if (paymentMethod === 'bank' && bankAccountId && paid > 0) {
      const acc = await BankAccount.findById(bankAccountId);
      if (acc) {
        acc.balance = (acc.balance || 0) + paid;
        await acc.save();
        await BankTransaction.create({
          account: acc._id, type: 'sale', amount: paid, sale: sale._id,
          note: `Sale ${invoiceNo}`, createdBy: req.user._id,
        });
      }
    }

    if (customerId && balanceDue > 0) {
      await Customer.findByIdAndUpdate(customerId, { $inc: { outstandingBalance: balanceDue } });
    }

    const debitAccount =
      paymentMethod === 'bank' ? 'Bank' :
      paymentMethod === 'credit' ? 'Accounts Receivable' : 'Cash';
    const paidPortion = paymentMethod === 'credit' ? 0 : Math.min(paid, grandTotal);
    const journalLines = [];
    if (paidPortion > 0) journalLines.push({ account: debitAccount, type: 'debit', amount: paidPortion });
    if (balanceDue > 0) journalLines.push({ account: 'Accounts Receivable', type: 'debit', amount: balanceDue });
    journalLines.push({ account: 'Sales Revenue', type: 'credit', amount: grandTotal });

    await createJournalEntry({
      description: `Sale ${invoiceNo} — ${customerSnapshot.customerName}`,
      reference: invoiceNo,
      refType: 'sale',
      lines: journalLines,
      date: sale.createdAt,
      userId: req.user._id,
    });

    res.status(201).json(sale);
  } catch (err) {
    console.error('Create sale error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/* ============================================================
   REFUND — only works on non-refunded sales
   ============================================================ */
router.post('/:id/refund', async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Sale not found' });
    if (sale.status === 'refunded') return res.status(400).json({ message: 'Already refunded' });

    sale.status = 'refunded';
    sale.refundedAmount = sale.grandTotal;
    sale.refundedAt = new Date();
    await sale.save();

    // Restore stock
    for (const it of sale.items) {
      if (it.product) {
        await Product.findByIdAndUpdate(it.product, { $inc: { stock: it.quantity } });
        await StockMovement.create({
          product: it.product, type: 'return', quantity: it.quantity,
          reason: `Refund ${sale.invoiceNo}`, sale: sale._id,
        });
      }
    }

    // Reverse bank
    if (sale.paymentMethod === 'bank' && sale.bankAccount && sale.paidAmount > 0) {
      const acc = await BankAccount.findById(sale.bankAccount);
      if (acc) {
        acc.balance = Math.max(0, (acc.balance || 0) - sale.paidAmount);
        await acc.save();
        await BankTransaction.create({
          account: acc._id, type: 'withdrawal', amount: sale.paidAmount,
          sale: sale._id, note: `Refund ${sale.invoiceNo}`, createdBy: req.user._id,
        });
      }
    }

    // Customer balance
    if (sale.customer && sale.balanceDue > 0) {
      await Customer.findByIdAndUpdate(sale.customer, { $inc: { outstandingBalance: -sale.balanceDue } });
    }

    // Journal reverse
    const debitAccount =
      sale.paymentMethod === 'bank' ? 'Bank' :
      sale.paymentMethod === 'credit' ? 'Accounts Receivable' : 'Cash';
    const paidPortion = sale.paymentMethod === 'credit' ? 0 : Math.min(sale.paidAmount, sale.grandTotal);
    const journalLines = [];
    journalLines.push({ account: 'Sales Revenue', type: 'debit', amount: sale.grandTotal });
    if (paidPortion > 0) journalLines.push({ account: debitAccount, type: 'credit', amount: paidPortion });
    if (sale.balanceDue > 0) journalLines.push({ account: 'Accounts Receivable', type: 'credit', amount: sale.balanceDue });

    await createJournalEntry({
      description: `Refund ${sale.invoiceNo}`,
      reference: sale.invoiceNo,
      refType: 'refund',
      lines: journalLines,
      userId: req.user._id,
    });

    res.json(sale);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/* ============================================================
   ✅ DELETE SALE — FIX: refunded sale නම් stock ආයෙත් restore නෑ!
   ============================================================ */
router.delete('/:id', async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Sale not found' });

    // ✅ CRITICAL FIX: only restore stock if sale was NOT already refunded
    if (sale.status !== 'refunded') {
      for (const it of sale.items) {
        if (it.product) {
          await Product.findByIdAndUpdate(it.product, { $inc: { stock: it.quantity } });
          await StockMovement.create({
            product: it.product, type: 'return', quantity: it.quantity,
            reason: `Sale deleted ${sale.invoiceNo}`, sale: sale._id,
          });
        }
      }

      // Reverse bank only if not refunded
      if (sale.paymentMethod === 'bank' && sale.bankAccount && sale.paidAmount > 0) {
        const acc = await BankAccount.findById(sale.bankAccount);
        if (acc) {
          acc.balance = Math.max(0, (acc.balance || 0) - sale.paidAmount);
          await acc.save();
          await BankTransaction.create({
            account: acc._id, type: 'withdrawal', amount: sale.paidAmount,
            sale: sale._id, note: `Sale deleted ${sale.invoiceNo}`, createdBy: req.user._id,
          });
        }
      }

      // Reduce customer outstanding only if not refunded
      if (sale.customer && sale.balanceDue > 0) {
        await Customer.findByIdAndUpdate(sale.customer, { $inc: { outstandingBalance: -sale.balanceDue } });
      }

      // Journal reverse only if not refunded
      const debitAccount =
        sale.paymentMethod === 'bank' ? 'Bank' :
        sale.paymentMethod === 'credit' ? 'Accounts Receivable' : 'Cash';
      const paidPortion = sale.paymentMethod === 'credit' ? 0 : Math.min(sale.paidAmount, sale.grandTotal);
      const journalLines = [];
      journalLines.push({ account: 'Sales Revenue', type: 'debit', amount: sale.grandTotal });
      if (paidPortion > 0) journalLines.push({ account: debitAccount, type: 'credit', amount: paidPortion });
      if (sale.balanceDue > 0) journalLines.push({ account: 'Accounts Receivable', type: 'credit', amount: sale.balanceDue });

      await createJournalEntry({
        description: `Sale deleted ${sale.invoiceNo}`,
        reference: sale.invoiceNo,
        refType: 'refund',
        lines: journalLines,
        userId: req.user._id,
      });
    }

    // Delete payment records (always — clean up)
    await Payment.deleteMany({ sale: sale._id });

    // Delete the sale
    await Sale.findByIdAndDelete(sale._id);

    res.json({
      message: 'Sale deleted',
      invoiceNo: sale.invoiceNo,
      wasRefunded: sale.status === 'refunded',
    });
  } catch (err) {
    console.error('Delete sale error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
