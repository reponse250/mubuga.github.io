const express = require('express');
const router = express.Router();
const db = require('./db');

// Save admin interface layout
router.post('/save', async (req, res) => {
  const user = req.session.user;
  const { layout } = req.body;

  if (!user || user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });

  try {
    // Save layout JSON as string
    await db.query('INSERT INTO admin_layout (user_id, layout) VALUES (?, ?) ON DUPLICATE KEY UPDATE layout=?', 
      [user.id, JSON.stringify(layout), JSON.stringify(layout)]);
    res.json({ message: 'Layout saved' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get admin interface layout
router.get('/layout', async (req, res) => {
  const user = req.session.user;
  if (!user || user.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });

  try {
    const [rows] = await db.query('SELECT layout FROM admin_layout WHERE user_id=?', [user.id]);
    if (rows.length) return res.json({ layout: JSON.parse(rows[0].layout) });
    res.json({ layout: [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
