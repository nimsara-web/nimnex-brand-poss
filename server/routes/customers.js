const express = require('express');
const Customer = require('../models/Customer');
const Sale = require('../models/Sale');
const { protect } = require('../middleware/auth');
const { isNonEmptyString } = require('../utils/validate');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  const { search } = req.query;
  const query = {};
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }
  const customers = await Customer.find(query).sort({ createdAt: -1 });
  res.json(customers);
});

router.get('/:id', async (req, res) => {
  const c = await Customer.findById(req.params.id);
  if (!c) return res.status(404).json({ message: 'Customer not found' });
  res.json(c);
});

router.get('/:id/sales', async (req, res) => {
  const sales = await Sale.find({ customer: req.params.id }).sort({ createdAt: -1 });
  res.json(sales);
});

router.post('/', async (req, res) => {
  try {
    const { name, phone, email, address } = req.body;
    if (!isNonEmptyString(name)) return res.status(400).json({ message: 'Name required' });
    const c = await Customer.create({
      name: name.trim(),
      phone: phone || '',
      email: email || '',
      address: address || '',
    });
    res.status(201).json(c);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const c = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!c) return res.status(404).json({ message: 'Customer not found' });
    res.json(c);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  await Customer.findByIdAndDelete(req.params.id);
  res.json({ message: 'Customer deleted' });
});

// POST /api/customers/:id/payment — record credit payment
router.post('/:id/payment', async (req, res) => {
  try {
    const { amount } = req.body;
    const a = Number(amount);
    if (!a || a <= 0) return res.status(400).json({ message: 'Valid amount required' });
    const c = await Customer.findById(req.params.id);
    if (!c) return res.status(404).json({ message: 'Customer not found' });

    c.outstandingBalance = Math.max(0, (c.outstandingBalance || 0) - a);
    await c.save();

    const Payment = require('../models/Payment');
    await Payment.create({
      customer: c._id,
      amount: a,
      method: 'cash',
      type: 'credit_payment',
      note: 'Credit payment',
    });
    res.json(c);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
