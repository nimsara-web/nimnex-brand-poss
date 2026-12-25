const express = require('express');
const Expense = require('../models/Expense');
const { protect } = require('../middleware/auth');
const { isNonEmptyString, isPositiveNumber } = require('../utils/validate');
const { createJournalEntry } = require('../utils/journal');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = {};
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    const expenses = await Expense.find(query).sort({ date: -1 });
    res.json(expenses);
  } catch (err) { res.status(500).json({ message: 'Failed', error: err.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { title, amount, category, note, date } = req.body;
    if (!isNonEmptyString(title)) return res.status(400).json({ message: 'Title required' });
    if (!isPositiveNumber(Number(amount))) return res.status(400).json({ message: 'Valid amount required' });
    const e = await Expense.create({
      title: title.trim(), amount: Number(amount), category: category || 'General',
      note: note || '', date: date ? new Date(date) : new Date(), createdBy: req.user._id,
    });

    await createJournalEntry({
      description: `Expense: ${e.title}`,
      reference: e._id.toString(),
      refType: 'expense',
      lines: [
        { account: 'Expenses', type: 'debit', amount: e.amount },
        { account: 'Cash', type: 'credit', amount: e.amount },
      ],
      date: e.date,
      userId: req.user._id,
    });

    res.status(201).json(e);
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ✅ Delete expense + journal reverse
router.delete('/:id', async (req, res) => {
  try {
    const e = await Expense.findById(req.params.id);
    if (!e) return res.status(404).json({ message: 'Not found' });

    await Expense.findByIdAndDelete(req.params.id);

    // Reverse journal
    await createJournalEntry({
      description: `Expense deleted: ${e.title}`,
      reference: e._id.toString(),
      refType: 'refund',
      lines: [
        { account: 'Cash', type: 'debit', amount: e.amount },
        { account: 'Expenses', type: 'credit', amount: e.amount },
      ],
      userId: req.user._id,
    });

    res.json({ message: 'Expense deleted' });
  } catch (err) { res.status(500).json({ message: 'Failed', error: err.message }); }
});

module.exports = router;
