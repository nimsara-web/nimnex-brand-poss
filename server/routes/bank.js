const express = require('express');
const BankAccount = require('../models/BankAccount');
const BankTransaction = require('../models/BankTransaction');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/bank — list all accounts with totals
router.get('/', async (req, res) => {
  try {
    const accounts = await BankAccount.find({ active: true }).sort({ createdAt: -1 });
    const totalBalance = accounts.reduce((s, a) => s + (a.balance || 0), 0);
    res.json({ accounts, totalBalance });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load bank accounts', error: err.message });
  }
});

// POST /api/bank — create account
router.post('/', async (req, res) => {
  try {
    const { bankName, accountName, accountNumber, branch, openingBalance, note } = req.body;
    if (!bankName || !accountName) return res.status(400).json({ message: 'Bank name and account name required' });
    const acc = await BankAccount.create({
      bankName: bankName.trim(),
      accountName: accountName.trim(),
      accountNumber: accountNumber || '',
      branch: branch || '',
      openingBalance: Number(openingBalance) || 0,
      balance: Number(openingBalance) || 0,
      note: note || '',
    });
    if (Number(openingBalance) > 0) {
      await BankTransaction.create({
        account: acc._id,
        type: 'deposit',
        amount: Number(openingBalance),
        note: 'Opening balance',
        createdBy: req.user._id,
      });
    }
    res.status(201).json(acc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to create account', error: err.message });
  }
});

// PUT /api/bank/:id
router.put('/:id', async (req, res) => {
  try {
    const { bankName, accountName, accountNumber, branch, note } = req.body;
    const acc = await BankAccount.findByIdAndUpdate(
      req.params.id,
      { bankName, accountName, accountNumber, branch, note },
      { new: true }
    );
    if (!acc) return res.status(404).json({ message: 'Account not found' });
    res.json(acc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to update', error: err.message });
  }
});

// DELETE /api/bank/:id
router.delete('/:id', async (req, res) => {
  try {
    await BankAccount.findByIdAndUpdate(req.params.id, { active: false });
    res.json({ message: 'Account archived' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete', error: err.message });
  }
});

// GET /api/bank/:id/transactions
router.get('/:id/transactions', async (req, res) => {
  try {
    const txs = await BankTransaction.find({ account: req.params.id }).sort({ date: -1 }).limit(200);
    res.json(txs);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load transactions', error: err.message });
  }
});

// POST /api/bank/:id/deposit
router.post('/:id/deposit', async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0) return res.status(400).json({ message: 'Valid amount required' });
    const acc = await BankAccount.findById(req.params.id);
    if (!acc) return res.status(404).json({ message: 'Account not found' });

    acc.balance = (acc.balance || 0) + amount;
    await acc.save();

    const tx = await BankTransaction.create({
      account: acc._id,
      type: 'deposit',
      amount,
      note: req.body.note || 'Deposit',
      createdBy: req.user._id,
    });
    res.json({ account: acc, transaction: tx });
  } catch (err) {
    res.status(500).json({ message: 'Deposit failed', error: err.message });
  }
});

// POST /api/bank/:id/withdraw
router.post('/:id/withdraw', async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0) return res.status(400).json({ message: 'Valid amount required' });
    const acc = await BankAccount.findById(req.params.id);
    if (!acc) return res.status(404).json({ message: 'Account not found' });
    if ((acc.balance || 0) < amount) return res.status(400).json({ message: 'Insufficient balance' });

    acc.balance = (acc.balance || 0) - amount;
    await acc.save();

    const tx = await BankTransaction.create({
      account: acc._id,
      type: 'withdrawal',
      amount,
      note: req.body.note || 'Withdrawal',
      createdBy: req.user._id,
    });
    res.json({ account: acc, transaction: tx });
  } catch (err) {
    res.status(500).json({ message: 'Withdrawal failed', error: err.message });
  }
});

module.exports = router;
