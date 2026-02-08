const express = require('express');
const router = express.Router();
const db = require('./db');
const path = require('path');
const pdf = require('html-pdf');
const ejs = require('ejs');

router.get('/', async (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ status: 'error', message: 'unauthorized' });
        }

        const month = req.query.month || new Date().toISOString().slice(0, 7);
        const teacher = req.query.teacher ? `%${req.query.teacher.trim()}%` : '%';
        const isDownload = req.query.download === 'true';
        const isCSV = req.query.format === 'csv';

        // Updated SQL: day_name is selected as a priority column
        const sql = `
            SELECT 
                COALESCE(t.name, CONCAT('ID: ', a.teacher_id)) AS name, 
                DAYNAME(a.status_time) as day_name,
                DATE_FORMAT(a.status_time, '%Y-%m-%d') as attendance_date,
                MIN(CASE WHEN a.action = 'checkin' THEN DATE_FORMAT(a.status_time, '%r') END) as check_in,
                MAX(CASE WHEN a.action = 'checkout' THEN DATE_FORMAT(a.status_time, '%r') END) as check_out
            FROM attendance a
            LEFT JOIN teachers t ON a.teacher_id = t.id
            WHERE DATE_FORMAT(a.status_time, '%Y-%m') = ? 
            AND (t.name LIKE ? OR t.name IS NULL)
            GROUP BY 
                a.teacher_id, 
                name, 
                attendance_date,
                day_name
            ORDER BY attendance_date DESC, name ASC
        `;

        const [rows] = await db.query(sql, [month, teacher]);

        // CSV Branch
        if (isCSV) {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=Monthly_Report_${month}.csv`);
            let csvContent = "Teacher,Weekday,Date,Check In,Check Out\n";
            rows.forEach(r => {
                csvContent += `"${r.name}","${r.day_name}","${r.attendance_date}","${r.check_in || '-'}","${r.check_out || 'Still Onsite'}"\n`;
            });
            return res.send(csvContent);
        }

        // PDF Branch
        if (isDownload) {
            const templatePath = path.join(__dirname, '../views/attendance_pdf.ejs');
            const dateParts = month.split("-");
            const dateObj = new Date(dateParts[0], dateParts[1] - 1);
            const formattedMonth = dateObj.toLocaleString('default', { month: 'long', year: 'numeric' });

            ejs.renderFile(templatePath, { 
                data: rows, 
                teacher: req.query.teacher || 'All Faculty',
                generatedAt: `Monthly Report for ${formattedMonth}`
            }, (err, html) => {
                if (err) return res.status(500).send('Error rendering template');

                pdf.create(html, { format: 'A4', orientation: 'landscape', border: '10mm' }).toBuffer((pdfErr, buffer) => {
                    if (pdfErr) return res.status(500).send('Error creating PDF');
                    res.setHeader('Content-Type', 'application/pdf');
                    res.setHeader('Content-Disposition', `attachment; filename=Monthly_Report_${month}.pdf`);
                    res.send(buffer);
                });
            });
        } else {
            // Web Table (JSON) Branch
            res.json({ month, total: rows.length, data: rows });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ status: 'error', message: 'database error' });
    }
});

module.exports = router;