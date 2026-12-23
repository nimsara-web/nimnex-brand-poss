const express = require('express');
const JournalEntry = require('../models/JournalEntry');
const { protect } = require('../middleware/auth');
const { createJournalEntry } = require('../utils/journal');

const router = express.Router();
router.use(protect);

// List entries
router.get('/', async (req, res) => {
  try {
    const { from, to, search, refType } = req.query;
    const query = {};
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    if (refType) query.refType = refType;
    if (search) {
      query.$or = [
        { entryNo: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { reference: { $regex: search, $options: 'i' } },
      ];
    }
    const entries = await JournalEntry.find(query).sort({ date: -1, createdAt: -1 }).limit(500);
    res.json(entries);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load journal', error: err.message });
  }
});

// Trial balance
router.get('/trial-balance', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = {};
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    const entries = await JournalEntry.find(query).lean();

    const balances = {}; // { account: { debit, credit } }
    for (const e of entries) {
      for (const l of e.lines || []) {
        if (!balances[l.account]) balances[l.account] = { debit: 0, credit: 0 };
        balances[l.account][l.type] += l.amount || 0;
      }
    }

    const rows = Object.keys(balances).map((acc) => {
      const b = balances[acc];
      const net = b.debit - b.credit;
      return {
        account: acc,
        debit: b.debit,
        credit: b.credit,
        balance: Math.abs(net),
        side: net >= 0 ? 'Dr' : 'Cr',
      };
    });

    const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.credit, 0);

    res.json({ rows, totalDebit, totalCredit });
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

// Manual entry
router.post('/', async (req, res) => {
  try {
    const { description, reference, lines, date } = req.body;
    if (!description || !Array.isArray(lines) || lines.length < 2) {
      return res.status(400).json({ message: 'Description and at least 2 lines required' });
    }
    // Validate balance
    const debitSum = lines.filter((l) => l.type === 'debit').reduce((s, l) => s + Number(l.amount || 0), 0);
    const creditSum = lines.filter((l) => l.type === 'credit').reduce((s, l) => s + Number(l.amount || 0), 0);
    if (Math.abs(debitSum - creditSum) > 0.01) {
      return res.status(400).json({ message: `Not balanced — Debit ${debitSum}, Credit ${creditSum}` });
    }
    const entry = await createJournalEntry({
      description, reference, refType: 'manual', lines, date, userId: req.user._id,
    });
    res.status(201).json(entry);
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

// Delete manual entry
router.delete('/:id', async (req, res) => {
  try {
    const entry = await JournalEntry.findById(req.params.id);
    if (!entry) return res.status(404).json({ message: 'Not found' });
    if (entry.refType !== 'manual') return res.status(400).json({ message: 'Only manual entries can be deleted' });
    await JournalEntry.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

module.exports = router;
