const express = require('express');
const { protect } = require('../middleware/auth');
const { adminOnly } = require('../middleware/auth');

const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Payment = require('../models/Payment');
const StockMovement = require('../models/StockMovement');
const CashSession = require('../models/CashSession');
const Settings = require('../models/Settings');
const BankAccount = require('../models/BankAccount');
const BankTransaction = require('../models/BankTransaction');
const Supplier = require('../models/Supplier');
const SupplierPurchase = require('../models/SupplierPurchase');
const JournalEntry = require('../models/JournalEntry');

const router = express.Router();
router.use(protect);

// GET /api/backup/export — full JSON download
router.get('/export', async (req, res) => {
  try {
    const [
      users, categories, products, customers, sales, expenses, payments,
      stockMovements, cashSessions, settings, bankAccounts, bankTransactions,
      suppliers, supplierPurchases, journalEntries,
    ] = await Promise.all([
      User.find().select('-password').lean(),
      Category.find().lean(),
      Product.find().lean(),
      Customer.find().lean(),
      Sale.find().lean(),
      Expense.find().lean(),
      Payment.find().lean(),
      StockMovement.find().lean(),
      CashSession.find().lean(),
      Settings.find().lean(),
      BankAccount.find().lean(),
      BankTransaction.find().lean(),
      Supplier.find().lean(),
      SupplierPurchase.find().lean(),
      JournalEntry.find().lean(),
    ]);

    const backup = {
      meta: {
        app: 'NIMNEX BRAND POS',
        version: '3.0',
        exportedAt: new Date().toISOString(),
        exportedBy: req.user.name,
      },
      data: {
        users, categories, products, customers, sales, expenses, payments,
        stockMovements, cashSessions, settings, bankAccounts, bankTransactions,
        suppliers, supplierPurchases, journalEntries,
      },
      counts: {
        users: users.length,
        categories: categories.length,
        products: products.length,
        customers: customers.length,
        sales: sales.length,
        expenses: expenses.length,
        payments: payments.length,
        stockMovements: stockMovements.length,
        cashSessions: cashSessions.length,
        settings: settings.length,
        bankAccounts: bankAccounts.length,
        bankTransactions: bankTransactions.length,
        suppliers: suppliers.length,
        supplierPurchases: supplierPurchases.length,
        journalEntries: journalEntries.length,
      },
    };

    const filename = `nimnex-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    console.error('Backup export error:', err);
    res.status(500).json({ message: 'Backup export failed', error: err.message });
  }
});

// POST /api/backup/import — restore from JSON
router.post('/import', async (req, res) => {
  try {
    const backup = req.body;
    if (!backup || !backup.data) {
      return res.status(400).json({ message: 'Invalid backup file' });
    }
    const d = backup.data;
    const wipe = req.body.wipe !== false; // default wipe=true

    const models = {
      categories: Category,
      products: Product,
      customers: Customer,
      sales: Sale,
      expenses: Expense,
      payments: Payment,
      stockMovements: StockMovement,
      cashSessions: CashSession,
      settings: Settings,
      bankAccounts: BankAccount,
      bankTransactions: BankTransaction,
      suppliers: Supplier,
      supplierPurchases: SupplierPurchase,
      journalEntries: JournalEntry,
    };

    if (wipe) {
      await Promise.all(Object.values(models).map((m) => m.deleteMany({})));
    }

    const results = {};
    for (const [key, Model] of Object.entries(models)) {
      if (!Array.isArray(d[key])) { results[key] = 0; continue; }
      try {
        // Insert one-by-one to preserve _id + skip duplicates
        let inserted = 0;
        for (const item of d[key]) {
          try {
            await Model.create(item);
            inserted++;
          } catch (err) {
            // If duplicate _id, skip
            if (err.code === 11000) continue;
          }
        }
        results[key] = inserted;
      } catch (err) {
        results[key] = `error: ${err.message}`;
      }
    }

    res.json({ message: 'Backup restored', results });
  } catch (err) {
    console.error('Backup import error:', err);
    res.status(500).json({ message: 'Backup import failed', error: err.message });
  }
});

module.exports = router;
