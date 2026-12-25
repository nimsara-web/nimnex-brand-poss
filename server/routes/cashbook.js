const express = require('express');
const CashSession = require('../models/CashSession');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const BankAccount = require('../models/BankAccount');
const BankTransaction = require('../models/BankTransaction');
const { protect } = require('../middleware/auth');
const { createJournalEntry } = require('../utils/journal');

const router = express.Router();
router.use(protect);

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const dayRange = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return {
    start: new Date(y, m - 1, d, 0, 0, 0, 0),
    end: new Date(y, m - 1, d, 23, 59, 59, 999),
  };
};

// GET /api/cashbook?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  try {
    const date = req.query.date || todayStr();
    let session = await CashSession.findOne({ date });
    if (!session) {
      session = await CashSession.create({ date, openingCash: 0, openedBy: req.user._id });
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
      (session.openingCash || 0) +
      cashReceived -
      cashExpenses -
      (session.withdrawals || 0) -
      (session.cashToBank || 0) +
      (session.bankToCash || 0);

    res.json({
      session: { ...session.toObject(), cashReceived, cashExpenses, expectedClosing },
      sales,
      expenses,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load cashbook', error: err.message });
  }
});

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
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

router.post('/withdraw', async (req, res) => {
  try {
    const date = req.body.date || todayStr();
    const amount = Number(req.body.amount) || 0;
    if (amount <= 0) return res.status(400).json({ message: 'Valid amount required' });

    let session = await CashSession.findOne({ date });
    if (!session) session = await CashSession.create({ date });

    session.withdrawalsList = session.withdrawalsList || [];
    session.withdrawalsList.push({
      amount,
      note: req.body.note || 'Withdrawal',
      date: new Date(),
      createdBy: req.user._id,
    });
    session.withdrawals = (session.withdrawals || 0) + amount;
    await session.save();

    // ✅ Journal: Debit Drawings, Credit Cash
    await createJournalEntry({
      description: `Cash withdrawal — ${req.body.note || 'Withdrawal'}`,
      reference: session._id.toString(),
      refType: 'manual',
      lines: [
        { account: 'Drawings', type: 'debit', amount },
        { account: 'Cash', type: 'credit', amount },
      ],
      userId: req.user._id,
    });

    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed to withdraw', error: err.message });
  }
});

// ✅ DELETE withdrawal
router.delete('/withdraw/:sessionId/:withdrawalId', async (req, res) => {
  try {
    const session = await CashSession.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    const withdrawal = session.withdrawalsList.find(
      (w) => w._id.toString() === req.params.withdrawalId
    );
    if (!withdrawal) return res.status(404).json({ message: 'Withdrawal not found' });

    session.withdrawals = Math.max(0, (session.withdrawals || 0) - withdrawal.amount);
    session.withdrawalsList = session.withdrawalsList.filter(
      (w) => w._id.toString() !== req.params.withdrawalId
    );
    await session.save();

    // ✅ Journal reverse: Debit Cash, Credit Drawings
    await createJournalEntry({
      description: `Withdrawal reversed — ${withdrawal.note || ''}`,
      reference: session._id.toString(),
      refType: 'manual',
      lines: [
        { account: 'Cash', type: 'debit', amount: withdrawal.amount },
        { account: 'Drawings', type: 'credit', amount: withdrawal.amount },
      ],
      userId: req.user._id,
    });

    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

/* ============================================================
   ✅ CASH ↔ BANK TRANSFER
   ============================================================ */

// POST /api/cashbook/transfer
// body: { date, direction: 'cash_to_bank' | 'bank_to_cash', amount, bankAccountId, note }
router.post('/transfer', async (req, res) => {
  try {
    const date = req.body.date || todayStr();
    const direction = req.body.direction;
    const amount = Number(req.body.amount) || 0;
    const bankAccountId = req.body.bankAccountId;
    const note = req.body.note || '';

    if (!['cash_to_bank', 'bank_to_cash'].includes(direction)) {
      return res.status(400).json({ message: 'Invalid direction' });
    }
    if (amount <= 0) return res.status(400).json({ message: 'Valid amount required' });
    if (!bankAccountId) return res.status(400).json({ message: 'Bank account required' });

    const bank = await BankAccount.findById(bankAccountId);
    if (!bank) return res.status(404).json({ message: 'Bank account not found' });

    let session = await CashSession.findOne({ date });
    if (!session) session = await CashSession.create({ date });

    // Validate cash availability for cash_to_bank
    if (direction === 'cash_to_bank') {
      const { start, end } = dayRange(date);
      const sales = await Sale.find({ createdAt: { $gte: start, $lte: end }, status: { $ne: 'refunded' } });
      const expenses = await Expense.find({ date: { $gte: start, $lte: end } });
      const cashReceived = sales.filter((s) => s.paymentMethod === 'cash').reduce((s, x) => s + (x.paidAmount || 0), 0);
      const cashExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
      const availableCash =
        (session.openingCash || 0) + cashReceived - cashExpenses - (session.withdrawals || 0) - (session.cashToBank || 0) + (session.bankToCash || 0);

      if (availableCash < amount) {
        return res.status(400).json({
          message: `Insufficient cash. Available: ${availableCash.toFixed(2)}`,
        });
      }

      // Cash → Bank
      session.cashToBank = (session.cashToBank || 0) + amount;
      bank.balance = (bank.balance || 0) + amount;
    } else {
      // Bank → Cash
      if ((bank.balance || 0) < amount) {
        return res.status(400).json({
          message: `Insufficient bank balance. Available: ${(bank.balance || 0).toFixed(2)}`,
        });
      }
      session.bankToCash = (session.bankToCash || 0) + amount;
      bank.balance = (bank.balance || 0) - amount;
    }

    session.transfers = session.transfers || [];
    session.transfers.push({
      direction,
      amount,
      bankAccount: bank._id,
      note,
      date: new Date(),
      createdBy: req.user._id,
    });

    await Promise.all([session.save(), bank.save()]);

    // Bank transaction record
    await BankTransaction.create({
      account: bank._id,
      type: 'transfer',
      amount,
      note: direction === 'cash_to_bank'
        ? `Cash → Bank transfer${note ? ` (${note})` : ''}`
        : `Bank → Cash transfer${note ? ` (${note})` : ''}`,
      createdBy: req.user._id,
    });

    // ✅ Journal entry
    if (direction === 'cash_to_bank') {
      await createJournalEntry({
        description: `Cash → Bank transfer — ${bank.bankName}${note ? ` (${note})` : ''}`,
        reference: session._id.toString(),
        refType: 'manual',
        lines: [
          { account: 'Bank', type: 'debit', amount },
          { account: 'Cash', type: 'credit', amount },
        ],
        userId: req.user._id,
      });
    } else {
      await createJournalEntry({
        description: `Bank → Cash transfer — ${bank.bankName}${note ? ` (${note})` : ''}`,
        reference: session._id.toString(),
        refType: 'manual',
        lines: [
          { account: 'Cash', type: 'debit', amount },
          { account: 'Bank', type: 'credit', amount },
        ],
        userId: req.user._id,
      });
    }

    res.json({ session, bank });
  } catch (err) {
    console.error('Transfer error:', err);
    res.status(500).json({ message: 'Failed to transfer', error: err.message });
  }
});

// ✅ DELETE transfer
router.delete('/transfer/:sessionId/:transferId', async (req, res) => {
  try {
    const session = await CashSession.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    const transfer = session.transfers.find((t) => t._id.toString() === req.params.transferId);
    if (!transfer) return res.status(404).json({ message: 'Transfer not found' });

    const bank = await BankAccount.findById(transfer.bankAccount);

    // Reverse
    if (transfer.direction === 'cash_to_bank') {
      session.cashToBank = Math.max(0, (session.cashToBank || 0) - transfer.amount);
      if (bank) bank.balance = Math.max(0, (bank.balance || 0) - transfer.amount);
    } else {
      session.bankToCash = Math.max(0, (session.bankToCash || 0) - transfer.amount);
      if (bank) bank.balance = (bank.balance || 0) + transfer.amount;
    }

    session.transfers = session.transfers.filter((t) => t._id.toString() !== req.params.transferId);
    await Promise.all([session.save(), bank?.save()]);

    // Reverse journal
    if (transfer.direction === 'cash_to_bank') {
      await createJournalEntry({
        description: `Cash → Bank transfer reversed`,
        reference: session._id.toString(),
        refType: 'manual',
        lines: [
          { account: 'Cash', type: 'debit', amount: transfer.amount },
          { account: 'Bank', type: 'credit', amount: transfer.amount },
        ],
        userId: req.user._id,
      });
    } else {
      await createJournalEntry({
        description: `Bank → Cash transfer reversed`,
        reference: session._id.toString(),
        refType: 'manual',
        lines: [
          { account: 'Bank', type: 'debit', amount: transfer.amount },
          { account: 'Cash', type: 'credit', amount: transfer.amount },
        ],
        userId: req.user._id,
      });
    }

    res.json(session);
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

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
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

module.exports = router;
