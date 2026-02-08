const express = require('express');
const router = express.Router();
const db = require('./db');
const { Parser } = require('json2csv');

router.get('/', async (req, res) => {
    try {
        let condition = '';
        let params = [];
        if (req.query.teacher_id) {
            condition = 'WHERE u.id = ?';
            params.push(req.query.teacher_id);
        }

        const query = `
            SELECT 
                u.name, 
                DATE_FORMAT(MIN(a.status_time), '%W') as day_name,
                DATE_FORMAT(a.status_time, '%Y-%m-%d') as attendance_date,
                MAX(CASE WHEN a.action = 'Check-in' THEN DATE_FORMAT(a.status_time, '%h:%i:%s %p') END) as check_in,
                MAX(CASE WHEN a.action = 'Check-out' THEN DATE_FORMAT(a.status_time, '%h:%i:%s %p') END) as check_out
            FROM attendance a
            JOIN users u ON a.teacher_id = u.id
            ${condition}
            GROUP BY u.name, attendance_date
            ORDER BY attendance_date DESC`;

        const [rows] = await db.execute(query, params);

        const fields = ['name', 'day_name', 'attendance_date', 'check_in', 'check_out'];
        const json2csvParser = new Parser({ fields });
        const csv = json2csvParser.parse(rows);

        // THESE HEADERS FORCE THE DOWNLOAD
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=Attendance_Report.csv');
        res.status(200).send(csv);

    } catch (err) {
        res.status(500).send("CSV Error: " + err.message);
    }
});

module.exports = router;