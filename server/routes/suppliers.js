const express = require('express');
const Supplier = require('../models/Supplier');
const SupplierPurchase = require('../models/SupplierPurchase');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const BankAccount = require('../models/BankAccount');
const BankTransaction = require('../models/BankTransaction');
const { protect } = require('../middleware/auth');
const { createJournalEntry } = require('../utils/journal');

const router = express.Router();
router.use(protect);

/* ============================================================
   SUPPLIERS
   ============================================================ */

// GET /api/suppliers
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
      ];
    }
    const suppliers = await Supplier.find(query).sort({ createdAt: -1 });
    res.json(suppliers);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load suppliers', error: err.message });
  }
});

// POST /api/suppliers
router.post('/', async (req, res) => {
  try {
    const { name, phone, email, address, company, openingPayable, note } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Name required' });
    }
    const opening = Number(openingPayable) || 0;
    const supplier = await Supplier.create({
      name: String(name).trim(),
      phone: phone || '',
      email: email || '',
      address: address || '',
      company: company || '',
      openingPayable: opening,
      payable: opening,
      note: note || '',
    });

    // ✅ Opening payable journal entry (if > 0)
    if (opening > 0) {
      await createJournalEntry({
        description: `Opening payable — ${supplier.name}`,
        reference: supplier._id.toString(),
        refType: 'manual',
        lines: [
          { account: 'Inventory', type: 'debit', amount: opening },
          { account: 'Accounts Payable', type: 'credit', amount: opening },
        ],
        userId: req.user._id,
      });
    }

    res.status(201).json(supplier);
  } catch (err) {
    res.status(500).json({ message: 'Failed to create supplier', error: err.message });
  }
});

// PUT /api/suppliers/:id
router.put('/:id', async (req, res) => {
  try {
    const s = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!s) return res.status(404).json({ message: 'Supplier not found' });
    res.json(s);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update supplier', error: err.message });
  }
});

// DELETE /api/suppliers/:id
router.delete('/:id', async (req, res) => {
  try {
    await Supplier.findByIdAndDelete(req.params.id);
    res.json({ message: 'Supplier deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete supplier', error: err.message });
  }
});

/* ============================================================
   PURCHASES
   ============================================================ */

// GET /api/suppliers/purchases — all purchases
router.get('/purchases', async (req, res) => {
  try {
    const purchases = await SupplierPurchase.find()
      .sort({ createdAt: -1 })
      .limit(200);
    res.json(purchases);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load purchases', error: err.message });
  }
});

// GET /api/suppliers/:id/purchases — purchases for one supplier
router.get('/:id/purchases', async (req, res) => {
  try {
    const purchases = await SupplierPurchase.find({ supplier: req.params.id })
      .sort({ date: -1 });
    res.json(purchases);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load purchases', error: err.message });
  }
});

// POST /api/suppliers/purchases — create purchase + stock + bank + journal
router.post('/purchases', async (req, res) => {
  try {
    const {
      supplierId,
      items,
      paidAmount = 0,
      paymentMethod = 'credit',
      bankAccountId,
      note = '',
    } = req.body;

    if (!supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Supplier and items required' });
    }

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

    // Process items
    let total = 0;
    const processed = [];
    for (const it of items) {
      const prod = await Product.findById(it.product);
      if (!prod) return res.status(400).json({ message: `Product not found: ${it.name}` });
      const qty = Number(it.quantity);
      const price = Number(it.purchasePrice);
      if (!qty || qty <= 0) return res.status(400).json({ message: `Invalid quantity for ${prod.name}` });
      if (isNaN(price) || price < 0) return res.status(400).json({ message: `Invalid price for ${prod.name}` });
      const lineTotal = qty * price;
      total += lineTotal;
      processed.push({
        product: prod._id,
        name: prod.name,
        quantity: qty,
        purchasePrice: price,
        total: lineTotal,
      });
    }

    const paid = Number(paidAmount) || 0;
    const balanceDue = Math.max(0, total - paid);

    // Generate purchase number
    const count = await SupplierPurchase.countDocuments();
    const now = new Date();
    const purchaseNo = `PUR-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${String(count + 1).padStart(4, '0')}`;

    const purchase = await SupplierPurchase.create({
      purchaseNo,
      supplier: supplier._id,
      supplierName: supplier.name,
      items: processed,
      total,
      paidAmount: paid,
      balanceDue,
      paymentMethod,
      bankAccount: paymentMethod === 'bank' ? bankAccountId || null : null,
      note: note || '',
    });

    // Update product stock + purchase price
    for (const it of processed) {
      await Product.findByIdAndUpdate(it.product, {
        $inc: { stock: it.quantity },
        $set: { purchasePrice: it.purchasePrice },
      });
      await StockMovement.create({
        product: it.product,
        type: 'in',
        quantity: it.quantity,
        reason: `Purchase ${purchaseNo}`,
      });
    }

    // Update supplier payable
    if (balanceDue > 0) {
      supplier.payable = (supplier.payable || 0) + balanceDue;
      await supplier.save();
    }

    // Bank deduction if paid by bank
    if (paymentMethod === 'bank' && bankAccountId && paid > 0) {
      const acc = await BankAccount.findById(bankAccountId);
      if (acc) {
        if ((acc.balance || 0) < paid) {
          return res.status(400).json({ message: 'Insufficient bank balance' });
        }
        acc.balance = (acc.balance || 0) - paid;
        await acc.save();
        await BankTransaction.create({
          account: acc._id,
          type: 'purchase',
          amount: paid,
          supplier: supplier._id,
          note: `Purchase ${purchaseNo}`,
          createdBy: req.user._id,
        });
      }
    }

    // ✅ JOURNAL ENTRY
    // Debit: Inventory (total)
    // Credit: Cash / Bank (paid portion) + Accounts Payable (balance due)
    const paidPortion = Math.min(paid, total);
    const journalLines = [];
    journalLines.push({ account: 'Inventory', type: 'debit', amount: total });

    if (paidPortion > 0) {
      const creditAccount = paymentMethod === 'bank' ? 'Bank' : 'Cash';
      journalLines.push({ account: creditAccount, type: 'credit', amount: paidPortion });
    }
    if (balanceDue > 0) {
      journalLines.push({ account: 'Accounts Payable', type: 'credit', amount: balanceDue });
    }

    await createJournalEntry({
      description: `Purchase ${purchaseNo} — ${supplier.name}`,
      reference: purchaseNo,
      refType: 'purchase',
      lines: journalLines,
      date: purchase.date,
      userId: req.user._id,
    });

    res.status(201).json(purchase);
  } catch (err) {
    console.error('Purchase error:', err);
    res.status(500).json({ message: 'Failed to create purchase', error: err.message });
  }
});

/* ============================================================
   SUPPLIER PAYMENT
   ============================================================ */

// POST /api/suppliers/:id/payment
router.post('/:id/payment', async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid amount required' });
    }

    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

    if (amount > (supplier.payable || 0)) {
      return res.status(400).json({
        message: `Amount exceeds payable (${supplier.payable || 0})`,
      });
    }

    supplier.payable = Math.max(0, (supplier.payable || 0) - amount);
    await supplier.save();

    // Bank deduction if paid by bank
    let creditAccount = 'Cash';
    if (req.body.bankAccountId) {
      const acc = await BankAccount.findById(req.body.bankAccountId);
      if (acc) {
        if ((acc.balance || 0) < amount) {
          return res.status(400).json({ message: 'Insufficient bank balance' });
        }
        acc.balance = (acc.balance || 0) - amount;
        await acc.save();
        await BankTransaction.create({
          account: acc._id,
          type: 'withdrawal',
          amount,
          supplier: supplier._id,
          note: `Supplier payment — ${supplier.name}`,
          createdBy: req.user._id,
        });
        creditAccount = 'Bank';
      }
    }

    // ✅ JOURNAL ENTRY
    // Debit: Accounts Payable (reduces liability)
    // Credit: Cash / Bank (money out)
    await createJournalEntry({
      description: `Supplier payment — ${supplier.name}`,
      reference: supplier._id.toString(),
      refType: 'payment',
      lines: [
        { account: 'Accounts Payable', type: 'debit', amount },
        { account: creditAccount, type: 'credit', amount },
      ],
      userId: req.user._id,
    });

    res.json(supplier);
  } catch (err) {
    console.error('Supplier payment error:', err);
    res.status(500).json({ message: 'Failed to record payment', error: err.message });
  }
});

module.exports = router;
