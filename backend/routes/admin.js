
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-please';
const DEFAULT_USER = process.env.ADMIN_USER || 'admin';
const DEFAULT_PASS = process.env.ADMIN_PASS || 'password';

const STORE_PATH = path.join(__dirname, '..', 'adminStore.json');

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) { /* ignore */ }
  // create default store
  const hashed = bcrypt.hashSync(DEFAULT_PASS, 10);
  const store = { username: DEFAULT_USER, password_hash: hashed };
  try { fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8'); } catch (e) { /* ignore */ }
  return store;
}

function saveStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

// helper middleware to verify token
function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const m = auth.match(/^Bearer\s+(.*)$/i);
  if (!m) return res.status(401).json({ error: 'missing token' });
  const token = m[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.admin = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'invalid token' });
  }
}

// POST /api/admin/login
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });

  const store = loadStore();
  if (username === store.username && bcrypt.compareSync(password, store.password_hash)) {
    const token = jwt.sign({ user: username, role: 'admin' }, JWT_SECRET, { expiresIn: '8h' });
    return res.json({ success: true, token });
  }

  return res.status(401).json({ error: 'invalid credentials' });
});

// POST /api/admin/change-password (protected)
router.post('/change-password', requireAdmin, (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) return res.status(400).json({ error: 'oldPassword and newPassword required' });

  const store = loadStore();
  if (!bcrypt.compareSync(oldPassword, store.password_hash)) {
    return res.status(403).json({ error: 'old password does not match' });
  }

  // update
  const newHash = bcrypt.hashSync(newPassword, 10);
  store.password_hash = newHash;
  saveStore(store);
  return res.json({ success: true });
});

// expose middleware for other route files
router.requireAdmin = requireAdmin;

module.exports = router;
