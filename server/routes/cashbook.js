const express = require('express');
const CashSession = require('../models/CashSession');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// Use LOCAL date (not UTC) so Sri Lanka evening expenses still show
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

// Parse YYYY-MM-DD into LOCAL day range
const dayRange = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  const end = new Date(y, m - 1, d, 23, 59, 59, 999);
  return { start, end };
};

// GET /api/cashbook?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  try {
    const date = req.query.date || todayStr();
    let session = await CashSession.findOne({ date });
    if (!session) {
      session = await CashSession.create({
        date,
        openingCash: 0,
        openedBy: req.user._id,
      });
    }

    const { start, end } = dayRange(date);

    const [sales, expenses] = await Promise.all([
      Sale.find({ createdAt: { $gte: start, $lte: end }, status: { $ne: 'refunded' } }),
      Expense.find({ date: { $gte: start, $lte: end } }),
    ]);

    const cashReceived = sales
      .filter((s) => s.paymentMethod === 'cash')
      .reduce((sum, s) => sum + (s.paidAmount || 0), 0);

    const cashExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const expectedClosing =
      (session.openingCash || 0) + cashReceived - cashExpenses - (session.withdrawals || 0);

    res.json({
      session: {
        ...session.toObject(),
        cashReceived,
        cashExpenses,
        expectedClosing,
      },
      sales,
      expenses,
    });
  } catch (err) {
    console.error('Cashbook error:', err);
    res.status(500).json({ message: 'Failed to load cashbook', error: err.message });
  }
});

// POST /api/cashbook/open
router.post('/open', async (req, res) => {
  try {
    const date = req.body.date || todayStr();
    const openingCash = Number(req.body.openingCash) || 0;
    let session = await CashSession.findOne({ date });
    if (session) {
      session.openingCash = openingCash;
      session.openedBy = req.user._id;
      await session.save();
    } else {
      session = await CashSession.create({ date, openingCash, openedBy: req.user._id });
    }
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save opening cash', error: err.message });
  }
});

// POST /api/cashbook/withdraw
router.post('/withdraw', async (req, res) => {
  try {
    const date = req.body.date || todayStr();
    const amount = Number(req.body.amount) || 0;
    if (amount <= 0) return res.status(400).json({ message: 'Valid amount required' });
    let session = await CashSession.findOne({ date });
    if (!session) session = await CashSession.create({ date });
    session.withdrawals = (session.withdrawals || 0) + amount;
    if (req.body.note) session.note = req.body.note;
    await session.save();
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed to withdraw', error: err.message });
  }
});

// POST /api/cashbook/close
router.post('/close', async (req, res) => {
  try {
    const date = req.body.date || todayStr();
    const actualClosing = Number(req.body.actualClosing);
    if (isNaN(actualClosing)) return res.status(400).json({ message: 'Actual closing required' });
    let session = await CashSession.findOne({ date });
    if (!session) session = await CashSession.create({ date });
    session.actualClosing = actualClosing;
    session.closed = true;
    await session.save();
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed to close shift', error: err.message });
  }
});

module.exports = router;
