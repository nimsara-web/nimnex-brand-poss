const express = require('express');
const Category = require('../models/Category');
const { protect } = require('../middleware/auth');
const { isNonEmptyString } = require('../utils/validate');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res) => {
  const cats = await Category.find().sort({ name: 1 });
  res.json(cats);
});

router.post('/', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!isNonEmptyString(name)) return res.status(400).json({ message: 'Name required' });
    const cat = await Category.create({ name: name.trim(), description: description || '' });
    res.status(201).json(cat);
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: 'Category already exists' });
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const cat = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!cat) return res.status(404).json({ message: 'Category not found' });
    res.json(cat);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  await Category.findByIdAndDelete(req.params.id);
  res.json({ message: 'Category deleted' });
});

module.exports = router;
