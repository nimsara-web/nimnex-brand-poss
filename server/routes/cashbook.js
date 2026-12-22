const express = require('express');
const CashSession = require('../models/CashSession');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

// GET /api/cashbook?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  const date = req.query.date || todayStr();
  let session = await CashSession.findOne({ date });
  if (!session) {
    session = await CashSession.create({
      date,
      openingCash: 0,
      openedBy: req.user._id,
    });
  }

  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(`${date}T23:59:59.999Z`);

  const sales = await Sale.find({
    createdAt: { $gte: dayStart, $lte: dayEnd },
    status: { $ne: 'refunded' },
  });
  const cashReceived = sales
    .filter((s) => s.paymentMethod === 'cash')
    .reduce((sum, s) => sum + (s.paidAmount || 0), 0);

  const expenses = await Expense.find({ date: { $gte: dayStart, $lte: dayEnd } });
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
});

// POST /api/cashbook/open  { date, openingCash }
router.post('/open', async (req, res) => {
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
});

// POST /api/cashbook/withdraw  { date, amount, note }
router.post('/withdraw', async (req, res) => {
  const date = req.body.date || todayStr();
  const amount = Number(req.body.amount) || 0;
  if (amount <= 0) return res.status(400).json({ message: 'Valid amount required' });
  let session = await CashSession.findOne({ date });
  if (!session) session = await CashSession.create({ date });
  session.withdrawals = (session.withdrawals || 0) + amount;
  if (req.body.note) session.note = req.body.note;
  await session.save();
  res.json(session);
});

// POST /api/cashbook/close  { date, actualClosing }
router.post('/close', async (req, res) => {
  const date = req.body.date || todayStr();
  const actualClosing = Number(req.body.actualClosing);
  if (isNaN(actualClosing)) return res.status(400).json({ message: 'Actual closing required' });
  let session = await CashSession.findOne({ date });
  if (!session) session = await CashSession.create({ date });
  session.actualClosing = actualClosing;
  session.closed = true;
  await session.save();
  res.json(session);
});

module.exports = router;
