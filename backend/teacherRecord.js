const express = require('express');
const router = express.Router();
const db = require('./db');

// GET /attendance-report?teacher=NAME
router.get('/', async (req, res) => {
    // 1. SESSION CHECK
    // Unified with your login logic (admin or super_admin)
    if (!req.session || !req.session.user || !['admin', 'super_admin'].includes(req.session.user.role)) {
        return res.status(401).json({ error: 'unauthorized' });
    }

    const teacherName = req.query.teacher;
    if (!teacherName) {
        return res.status(400).json({ error: 'No teacher selected' });
    }

    try {
        // 2. FETCH TEACHER
        const [teachers] = await db.query(
            'SELECT id, name FROM teachers WHERE name LIKE ? LIMIT 1',
            [`%${teacherName.trim()}%`]
        );

        if (teachers.length === 0) {
            return res.status(404).json({ error: 'Teacher not found in records' });
        }

        const teacher = teachers[0];

        // 3. FETCH ATTENDANCE RECORDS (Aggregated into single rows per day)
        // This query groups check-in and check-out times for the same day into one row
        const sql = `
            SELECT 
                DAYNAME(status_time) as day, 
                DATE_FORMAT(status_time, '%Y-%m-%d') as date,
                MIN(CASE WHEN action = 'checkin' THEN DATE_FORMAT(status_time, '%r') END) as check_in,
                MAX(CASE WHEN action = 'checkout' THEN DATE_FORMAT(status_time, '%r') END) as check_out
            FROM attendance
            WHERE teacher_id = ?
            GROUP BY date, day
            ORDER BY date DESC
        `;

        const [records] = await db.query(sql, [teacher.id]);

        // 4. SEND CLEAN JSON RESPONSE
        res.json({
            status: 'success',
            teacher: teacher,
            records: records
        });

    } catch (err) {
        console.error("Detailed Report Error:", err);
        res.status(500).json({ error: 'Database processing error' });
    }
});

module.exports = router;