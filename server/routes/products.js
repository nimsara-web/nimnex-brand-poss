const express = require('express');
const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');
const { protect } = require('../middleware/auth');
const { isNonEmptyString, isPositiveNumber } = require('../utils/validate');

const router = express.Router();
router.use(protect);

// GET /api/products?search=&category=&type=
router.get('/', async (req, res) => {
  const { search, category, type, lowStock } = req.query;
  const query = { active: true };
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { sku: { $regex: search, $options: 'i' } },
      { serialNumber: { $regex: search, $options: 'i' } },
    ];
  }
  if (category) query.category = category;
  if (type) query.type = type;
  if (lowStock === 'true') {
    query.$expr = { $lte: ['$stock', '$lowStockAlert'] };
  }
  const products = await Product.find(query)
    .populate('category', 'name')
    .sort({ createdAt: -1 });
  res.json(products);
});

router.get('/:id', async (req, res) => {
  const p = await Product.findById(req.params.id).populate('category', 'name');
  if (!p) return res.status(404).json({ message: 'Product not found' });
  res.json(p);
});

router.post('/', async (req, res) => {
  try {
    const b = req.body || {};
    if (!isNonEmptyString(b.name)) return res.status(400).json({ message: 'Name required' });
    if (!isPositiveNumber(Number(b.sellingPrice))) {
      return res.status(400).json({ message: 'Valid selling price required' });
    }
    const product = await Product.create({
      name: b.name.trim(),
      sku: b.sku || '',
      category: b.category || null,
      type: b.type || 'general',
      purchasePrice: Number(b.purchasePrice) || 0,
      sellingPrice: Number(b.sellingPrice),
      stock: Number(b.stock) || 0,
      lowStockAlert: Number(b.lowStockAlert) || 5,
      sizes: Array.isArray(b.sizes) ? b.sizes : [],
      colors: Array.isArray(b.colors) ? b.colors : [],
      warranty: b.warranty || '',
      serialNumber: b.serialNumber || '',
      imageUrl: b.imageUrl || '',
      imageBase64: b.imageBase64 || '',
    });

    if (product.stock > 0) {
      await StockMovement.create({
        product: product._id,
        type: 'in',
        quantity: product.stock,
        reason: 'Initial stock',
      });
    }
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const old = await Product.findById(req.params.id);
    if (!old) return res.status(404).json({ message: 'Product not found' });

    const b = req.body || {};
    const update = {
      name: b.name ?? old.name,
      sku: b.sku ?? old.sku,
      category: b.category ?? old.category,
      type: b.type ?? old.type,
      purchasePrice: b.purchasePrice !== undefined ? Number(b.purchasePrice) : old.purchasePrice,
      sellingPrice: b.sellingPrice !== undefined ? Number(b.sellingPrice) : old.sellingPrice,
      lowStockAlert: b.lowStockAlert !== undefined ? Number(b.lowStockAlert) : old.lowStockAlert,
      sizes: b.sizes ?? old.sizes,
      colors: b.colors ?? old.colors,
      warranty: b.warranty ?? old.warranty,
      serialNumber: b.serialNumber ?? old.serialNumber,
      imageUrl: b.imageUrl ?? old.imageUrl,
      imageBase64: b.imageBase64 ?? old.imageBase64,
    };

    if (b.stock !== undefined) {
      const newStock = Number(b.stock);
      if (newStock !== old.stock) {
        update.stock = newStock;
        await StockMovement.create({
          product: old._id,
          type: 'adjust',
          quantity: newStock - old.stock,
          reason: 'Manual adjustment',
        });
      }
    }

    const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  await Product.findByIdAndUpdate(req.params.id, { active: false });
  res.json({ message: 'Product archived' });
});

module.exports = router;
