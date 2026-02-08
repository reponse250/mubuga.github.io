// backend/teacher_action.js
const express = require('express');
const router = express.Router();
const db = require('./db'); // mysql2/promise pool

// =======================
// GET ALL TEACHERS
// =======================
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, name FROM teachers ORDER BY name ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).send('Database error');
  }
});

// =======================
// ADD TEACHER
// =======================
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).send('Teacher name required');

    await db.execute(
      'INSERT INTO teachers (name) VALUES (?)',
      [name]
    );

    res.send('success');
  } catch (err) {
    console.error(err);
    res.status(500).send('Database error');
  }
});

// =======================
// DELETE TEACHER
// =======================
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (!id) return res.status(400).send('Teacher ID required');

    await db.execute(
      'DELETE FROM teachers WHERE id = ?',
      [id]
    );

    res.send('success');
  } catch (err) {
    console.error(err);
    res.status(500).send('Database error');
  }
});

module.exports = router;
