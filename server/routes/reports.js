const express = require('express');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Product = require('../models/Product');
const BankAccount = require('../models/BankAccount');
const CashSession = require('../models/CashSession');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/dashboard', async (req, res) => {
  try {
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const [todaySales, monthSales, monthExpenses, recentSales, lowStockProducts, allCashSales, allExpenses, bankAccounts, todaySession] =
      await Promise.all([
        Sale.find({ createdAt: { $gte: dayStart }, status: { $ne: 'refunded' } }).lean(),
        Sale.find({ createdAt: { $gte: monthStart }, status: { $ne: 'refunded' } }).lean(),
        Expense.find({ date: { $gte: monthStart } }).lean(),
        Sale.find({ status: { $ne: 'refunded' } }).sort({ createdAt: -1 }).limit(10).lean(),
        Product.find({
          active: true,
          $expr: { $lte: ['$stock', { $ifNull: ['$lowStockAlert', 5] }] },
        }).limit(10).lean(),
        Sale.find({ status: { $ne: 'refunded' }, paymentMethod: 'cash' }).lean(),
        Expense.find().lean(),
        BankAccount.find({ active: true }).lean(),
        CashSession.findOne({ date: todayStr }).lean(),
      ]);

    const dailySales = todaySales.reduce((s, x) => s + (x.grandTotal || 0), 0);
    const monthlySales = monthSales.reduce((s, x) => s + (x.grandTotal || 0), 0);
    const monthlyExpenses = monthExpenses.reduce((s, x) => s + (x.amount || 0), 0);

    let grossProfit = 0;
    for (const sale of monthSales) {
      for (const it of sale.items || []) {
        grossProfit += ((it.price || 0) - (it.purchasePrice || 0)) * (it.quantity || 0);
      }
    }
    grossProfit -= monthSales.reduce((s, x) => s + (x.discountAmount || 0), 0);
    const profit = grossProfit - monthlyExpenses;

    // Cash balance: all cash sales - all expenses - all withdrawals
    const cashIn = allCashSales.reduce((s, x) => s + (x.paidAmount || 0), 0);
    const cashOut = allExpenses.reduce((s, x) => s + (x.amount || 0), 0);
    // Get total withdrawals from all sessions
    const allSessions = await CashSession.find().lean();
    const totalWithdrawals = allSessions.reduce((s, x) => s + (x.withdrawals || 0), 0);
    const totalCashToBank = allSessions.reduce((s, x) => s + (x.cashToBank || 0), 0);
    const totalBankToCash = allSessions.reduce((s, x) => s + (x.bankToCash || 0), 0);
    const cashBalance = cashIn - cashOut - totalWithdrawals - totalCashToBank + totalBankToCash;

    // Bank balance
    const bankBalance = bankAccounts.reduce((s, b) => s + (b.balance || 0), 0);
    const totalAssets = cashBalance + bankBalance;

    res.json({
      dailySales,
      monthlySales,
      profit,
      monthlyExpenses,
      cashBalance,
      bankBalance,
      totalAssets,
      lowStock: lowStockProducts,
      recentSales,
      counts: {
        todayTransactions: todaySales.length,
        monthTransactions: monthSales.length,
      },
      session: todaySession ? {
        openingCash: todaySession.openingCash || 0,
        withdrawals: todaySession.withdrawals || 0,
        cashToBank: todaySession.cashToBank || 0,
        bankToCash: todaySession.bankToCash || 0,
      } : null,
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard', error: err.message });
  }
});

router.get('/sales', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = { status: { $ne: 'refunded' } };
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }
    const sales = await Sale.find(query).sort({ createdAt: -1 }).lean();
    const total = sales.reduce((s, x) => s + (x.grandTotal || 0), 0);
    const paid = sales.reduce((s, x) => s + (x.paidAmount || 0), 0);
    const due = sales.reduce((s, x) => s + (x.balanceDue || 0), 0);
    let cogs = 0, revenue = 0;
    for (const s of sales) {
      for (const it of s.items || []) {
        revenue += it.total || 0;
        cogs += (it.purchasePrice || 0) * (it.quantity || 0);
      }
    }
    res.json({ totalSales: total, totalPaid: paid, totalDue: due, revenue, cogs, grossProfit: revenue - cogs, count: sales.length, sales });
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

router.get('/expenses', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = {};
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    const expenses = await Expense.find(query).sort({ date: -1 }).lean();
    const total = expenses.reduce((s, x) => s + (x.amount || 0), 0);
    res.json({ total, expenses });
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

router.get('/stock', async (req, res) => {
  try {
    const products = await Product.find({ active: true }).populate('category', 'name').lean();
    let totalCostValue = 0, totalRetailValue = 0, totalUnits = 0;
    for (const p of products) {
      totalCostValue += (p.purchasePrice || 0) * (p.stock || 0);
      totalRetailValue += (p.sellingPrice || 0) * (p.stock || 0);
      totalUnits += p.stock || 0;
    }
    res.json({ totalCostValue, totalRetailValue, totalUnits, products });
  } catch (err) {
    res.status(500).json({ message: 'Failed', error: err.message });
  }
});

module.exports = router;
