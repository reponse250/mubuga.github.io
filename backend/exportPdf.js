const express = require('express');
const router = express.Router();
const db = require('./db');
const path = require('path');
const pdf = require('html-pdf');
const ejs = require('ejs');

router.get('/', async (req, res) => {
    let condition = '';
    let params = [];
    if (req.query.teacher_id) {
        condition = 'WHERE u.id = ?';
        params.push(req.query.teacher_id);
    }

    try {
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

        if (rows.length === 0) return res.status(404).send('No records found.');

        // RENDER THE EJS TO PDF
        ejs.renderFile(path.join(__dirname, '../views/attendance_pdf.ejs'), { 
            data: rows, 
            generatedAt: new Date().toLocaleDateString() 
        }, (err, html) => {
            if (err) return res.status(500).send("Rendering Error: " + err.message);

            const options = { format: 'A4' };
            pdf.create(html, options).toBuffer((err, buffer) => {
                if (err) return res.status(500).send("PDF Error: " + err.message);

                // THESE HEADERS FORCE THE DOWNLOAD
                res.setHeader('Content-Type', 'application/pdf');
                res.setHeader('Content-Disposition', 'attachment; filename=Attendance_Report.pdf');
                res.end(buffer); // Use .end() to send the raw buffer
            });
        });
    } catch (err) {
        res.status(500).send("DB Error: " + err.message);
    }
});

module.exports = router;