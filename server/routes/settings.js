const express = require('express');
const Settings = require('../models/Settings');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const getOrCreate = async () => {
  let s = await Settings.findOne();
  if (!s) s = await Settings.create({});
  return s;
};

// GET — හැම user ටම බලන්න පුළුවන් (receipts වලට ඕන)
router.get('/', async (req, res) => {
  const s = await getOrCreate();
  res.json(s);
});

// PUT — ADMIN ට විතරයි
router.put('/', adminOnly, async (req, res) => {
  let s = await getOrCreate();
  const allowed = [
    'businessName',
    'businessPhone',
    'businessEmail',
    'businessAddress',
    'currency',
    'currencySymbol',
    'receiptFooter',
    'receiptBrandColor',
    'logoBase64',
    'taxRate',
  ];
  for (const k of allowed) {
    if (req.body[k] !== undefined) s[k] = req.body[k];
  }
  await s.save();
  res.json(s);
});

module.exports = router;
