const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { isNonEmptyString } = require('../utils/validate');

const router = express.Router();

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

// POST /api/auth/register  (first-time setup; only works if no users exist OR by admin)
router.post('/register', async (req, res) => {
  try {
    const { name, username, password, role } = req.body;
    if (!isNonEmptyString(name) || !isNonEmptyString(username) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Name, username and password are required' });
    }
    const existing = await User.findOne({ username: username.toLowerCase() });
    if (existing) return res.status(400).json({ message: 'Username already exists' });

    const userCount = await User.countDocuments();
    // If users already exist, require auth and admin
    if (userCount > 0) {
      return res.status(403).json({ message: 'Registration disabled. Ask admin to create users.' });
    }

    const user = await User.create({
      name,
      username: username.toLowerCase(),
      password,
      role: role === 'cashier' ? 'cashier' : 'admin',
    });

    res.status(201).json({
      token: signToken(user._id),
      user: { id: user._id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Username and password required' });
    }
    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await user.comparePassword(password);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    res.json({
      token: signToken(user._id),
      user: { id: user._id, name: user.name, username: user.username, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

// GET /api/auth/users (admin only)
router.get('/users', protect, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json(users);
});

// POST /api/auth/users (admin creates cashier/admin)
router.post('/users', protect, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  try {
    const { name, username, password, role } = req.body;
    if (!isNonEmptyString(name) || !isNonEmptyString(username) || !isNonEmptyString(password)) {
      return res.status(400).json({ message: 'Name, username, password required' });
    }
    const existing = await User.findOne({ username: username.toLowerCase() });
    if (existing) return res.status(400).json({ message: 'Username exists' });

    const user = await User.create({
      name,
      username: username.toLowerCase(),
      password,
      role: role === 'admin' ? 'admin' : 'cashier',
    });
    res.status(201).json({
      id: user._id, name: user.name, username: user.username, role: user.role,
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/auth/users/:id (admin)
router.delete('/users/:id', protect, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  if (req.params.id === String(req.user._id)) {
    return res.status(400).json({ message: 'Cannot delete yourself' });
  }
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'User deleted' });
});

module.exports = router;
