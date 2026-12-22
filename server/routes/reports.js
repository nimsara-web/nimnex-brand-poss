const express = require('express');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/reports/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [todaySales, monthSales, monthExpenses, recentSales, lowStockProducts, allCashSales, allExpenses] =
      await Promise.all([
        Sale.find({ createdAt: { $gte: dayStart }, status: { $ne: 'refunded' } }),
        Sale.find({ createdAt: { $gte: monthStart }, status: { $ne: 'refunded' } }),
        Expense.find({ date: { $gte: monthStart } }),
        Sale.find({ status: { $ne: 'refunded' } }).sort({ createdAt: -1 }).limit(10),
        Product.find({
          active: true,
          $expr: { $lte: ['$stock', '$lowStockAlert'] },
        }).limit(10),
        Sale.find({ status: { $ne: 'refunded' }, paymentMethod: 'cash' }),
        Expense.find(),
      ]);

    const dailySales = todaySales.reduce((s, x) => s + (x.grandTotal || 0), 0);
    const monthlySales = monthSales.reduce((s, x) => s + (x.grandTotal || 0), 0);
    const monthlyExpenses = monthExpenses.reduce((s, x) => s + (x.amount || 0), 0);

    // Profit = sum over items (price - purchasePrice) - discount - expenses
    let grossProfit = 0;
    for (const sale of monthSales) {
      for (const it of sale.items) {
        grossProfit += ((it.price || 0) - (it.purchasePrice || 0)) * (it.quantity || 0);
      }
    }
    grossProfit -= monthSales.reduce((s, x) => s + (x.discountAmount || 0), 0);
    const profit = grossProfit - monthlyExpenses;

    // Cash balance (all cash received - all expenses)
    const cashIn = allCashSales.reduce((s, x) => s + (x.paidAmount || 0), 0);
    const cashOut = allExpenses.reduce((s, x) => s + (x.amount || 0), 0);
    const cashBalance = cashIn - cashOut;

    res.json({
      dailySales,
      monthlySales,
      profit,
      monthlyExpenses,
      cashBalance,
      lowStock: lowStockProducts,
      recentSales,
      counts: {
        todayTransactions: todaySales.length,
        monthTransactions: monthSales.length,
      },
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard', error: err.message });
  }
});

// GET /api/reports/sales?from=&to=
router.get('/sales', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = { status: { $ne: 'refunded' } };
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) query.createdAt.$lte = new Date(to);
    }
    const sales = await Sale.find(query).sort({ createdAt: -1 });
    const total = sales.reduce((s, x) => s + x.grandTotal, 0);
    const paid = sales.reduce((s, x) => s + x.paidAmount, 0);
    const due = sales.reduce((s, x) => s + x.balanceDue, 0);
    let cogs = 0;
    let revenue = 0;
    for (const s of sales) {
      for (const it of s.items) {
        revenue += it.total;
        cogs += (it.purchasePrice || 0) * it.quantity;
      }
    }
    res.json({
      totalSales: total,
      totalPaid: paid,
      totalDue: due,
      revenue,
      cogs,
      grossProfit: revenue - cogs,
      count: sales.length,
      sales,
    });
  } catch (err) {
    console.error('Sales report error:', err);
    res.status(500).json({ message: 'Failed to load sales report', error: err.message });
  }
});

// GET /api/reports/expenses?from=&to=
router.get('/expenses', async (req, res) => {
  try {
    const { from, to } = req.query;
    const query = {};
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) query.date.$lte = new Date(to);
    }
    const expenses = await Expense.find(query).sort({ date: -1 });
    const total = expenses.reduce((s, x) => s + x.amount, 0);
    res.json({ total, expenses });
  } catch (err) {
    console.error('Expenses report error:', err);
    res.status(500).json({ message: 'Failed to load expenses report', error: err.message });
  }
});

// GET /api/reports/stock
router.get('/stock', async (req, res) => {
  try {
    const products = await Product.find({ active: true }).populate('category', 'name');
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let totalUnits = 0;
    for (const p of products) {
      totalCostValue += (p.purchasePrice || 0) * p.stock;
      totalRetailValue += (p.sellingPrice || 0) * p.stock;
      totalUnits += p.stock;
    }
    res.json({ totalCostValue, totalRetailValue, totalUnits, products });
  } catch (err) {
    console.error('Stock report error:', err);
    res.status(500).json({ message: 'Failed to load stock report', error: err.message });
  }
});

module.exports = router;
