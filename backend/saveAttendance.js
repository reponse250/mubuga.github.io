// backend/saveAttendance.js
const express = require('express');
const router = express.Router();
const db = require('./db'); // mysql2/promise connection

router.post('/', async (req, res) => {
  const { teacher_id, action } = req.body;

  // Validation
  if (!teacher_id || !action) {
    return res.status(400).send('Missing fields');
  }

  if (!['checkin', 'checkout'].includes(action)) {
    return res.status(400).send('Invalid action');
  }

  try {
    if (action === 'checkin') {
      await db.execute(
        `INSERT INTO attendance (teacher_id, date, day, check_in)
         VALUES (?, CURDATE(), DAYNAME(CURDATE()), CURTIME())
         ON DUPLICATE KEY UPDATE check_in = check_in`,
        [teacher_id]
      );
    }

    if (action === 'checkout') {
      const [result] = await db.execute(
        `UPDATE attendance
         SET check_out = CURTIME()
         WHERE teacher_id = ?
           AND date = CURDATE()
           AND check_out IS NULL
         LIMIT 1`,
        [teacher_id]
      );

      if (result.affectedRows === 0) {
        return res.status(400).send('Already checked out or not checked in');
      }
    }

    res.send('success');
  } catch (err) {
    console.error('Attendance error:', err);
    res.status(500).send('Error saving attendance');
  }
});

module.exports = router;
