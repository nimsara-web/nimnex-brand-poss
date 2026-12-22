const express = require('express');
const Expense = require('../models/Expense');
const { protect } = require('../middleware/auth');
const { isNonEmptyString, isPositiveNumber } = require('../utils/validate');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  const { from, to } = req.query;
  const query = {};
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) query.date.$lte = new Date(to);
  }
  const expenses = await Expense.find(query).sort({ date: -1 });
  res.json(expenses);
});

router.post('/', async (req, res) => {
  try {
    const { title, amount, category, note, date } = req.body;
    if (!isNonEmptyString(title)) return res.status(400).json({ message: 'Title required' });
    if (!isPositiveNumber(Number(amount))) return res.status(400).json({ message: 'Valid amount required' });
    const e = await Expense.create({
      title: title.trim(),
      amount: Number(amount),
      category: category || 'General',
      note: note || '',
      date: date ? new Date(date) : new Date(),
      createdBy: req.user._id,
    });
    res.status(201).json(e);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  await Expense.findByIdAndDelete(req.params.id);
  res.json({ message: 'Expense deleted' });
});

module.exports = router;
