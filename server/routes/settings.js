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

// GET — හැම user ටම බලන්න පුළුවන්
router.get('/', async (req, res) => {
  const s = await getOrCreate();
  res.json(s);
});

// PUT — ADMIN ට විතරයි
router.put('/', adminOnly, async (req, res) => {
  try {
    let s = await getOrCreate();
    const allowed = [
      'businessName', 'businessTagline', 'businessPhone', 'businessEmail',
      'businessAddress', 'businessWebsite',
      'currency', 'currencySymbol',
      'receiptFooter', 'receiptBrandColor', 'invoiceThankYou', 'invoiceThankYouSub',
      'deliveryCharge', 'deliveryMethodLabel', 'deliverySubLabel', 'deliveryNote',
      'tiktokHandle', 'facebookHandle', 'instagramHandle',
      'logoBase64', 'taxRate',
    ];
    for (const k of allowed) {
      if (req.body[k] !== undefined) s[k] = req.body[k];
    }
    await s.save();
    res.json(s);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save settings', error: err.message });
  }
});

module.exports = router;
