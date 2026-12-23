const express = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const StockMovement = require('../models/StockMovement');
const Payment = require('../models/Payment');
const { protect } = require('../middleware/auth');
const { generateInvoiceNo } = require('../utils/invoice');

const router = express.Router();
router.use(protect);

// GET /api/sales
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
    res.status(500).json({ message: 'Failed to load sales', error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Sale not found' });
    res.json(sale);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load sale', error: err.message });
  }
});

// POST /api/sales
router.post('/', async (req, res) => {
  try {
    const {
      items,
      discountType = 'none',
      discountValue = 0,
      paymentMethod = 'cash',
      paidAmount = 0,
      customerId = null,
      customerName = 'Walk-in Customer',
      note = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    // Validate stock
    for (const it of items) {
      if (!it.product) return res.status(400).json({ message: 'Invalid item' });
      const prod = await Product.findById(it.product);
      if (!prod) return res.status(400).json({ message: `Product not found: ${it.name}` });
      if (prod.stock < it.quantity) {
        return res.status(400).json({
          message: `Insufficient stock for ${prod.name} (available: ${prod.stock})`,
        });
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
        product: prod._id,
        name: prod.name,
        sku: prod.sku,
        size: it.size || '',
        color: it.color || '',
        warranty: it.warranty || prod.warranty || '',
        serialNumber: it.serialNumber || '',
        quantity,
        price,
        purchasePrice: prod.purchasePrice || 0,
        total: lineTotal,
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

    // ✅ Customer snapshot
    let customerSnapshot = {
      customerName: customerName || 'Walk-in Customer',
      customerPhone: '',
      customerEmail: '',
      customerAddress: '',
    };
    if (customerId) {
      const cust = await Customer.findById(customerId);
      if (cust) {
        customerSnapshot = {
          customerName: cust.name,
          customerPhone: cust.phone || '',
          customerEmail: cust.email || '',
          customerAddress: cust.address || '',
        };
      }
    }

    const invoiceNo = await generateInvoiceNo();

    const sale = await Sale.create({
      invoiceNo,
      items: processedItems,
      subtotal,
      discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount,
      grandTotal,
      paidAmount: paid,
      balanceDue,
      changeGiven,
      paymentMethod,
      customer: customerId || null,
      ...customerSnapshot,
      note,
      soldBy: req.user._id,
      status: balanceDue > 0 ? 'partial' : 'completed',
    });

    // Deduct stock
    for (const it of processedItems) {
      await Product.findByIdAndUpdate(it.product, { $inc: { stock: -it.quantity } });
      await StockMovement.create({
        product: it.product,
        type: 'sale',
        quantity: -it.quantity,
        reason: `Sale ${invoiceNo}`,
        sale: sale._id,
      });
    }

    // Payment record
    if (paid > 0) {
      await Payment.create({
        sale: sale._id,
        customer: customerId || null,
        amount: paid,
        method: paymentMethod,
        type: 'sale',
      });
    }

    // Credit balance
    if (customerId && balanceDue > 0) {
      await Customer.findByIdAndUpdate(customerId, {
        $inc: { outstandingBalance: balanceDue },
      });
    }

    res.status(201).json(sale);
  } catch (err) {
    console.error('Create sale error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/sales/:id/refund
router.post('/:id/refund', async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Sale not found' });
    if (sale.status === 'refunded') return res.status(400).json({ message: 'Already refunded' });

    sale.status = 'refunded';
    sale.refundedAmount = sale.grandTotal;
    sale.refundedAt = new Date();
    await sale.save();

    for (const it of sale.items) {
      if (it.product) {
        await Product.findByIdAndUpdate(it.product, { $inc: { stock: it.quantity } });
        await StockMovement.create({
          product: it.product,
          type: 'return',
          quantity: it.quantity,
          reason: `Refund ${sale.invoiceNo}`,
          sale: sale._id,
        });
      }
    }

    if (sale.customer && sale.balanceDue > 0) {
      await Customer.findByIdAndUpdate(sale.customer, {
        $inc: { outstandingBalance: -sale.balanceDue },
      });
    }

    res.json(sale);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
