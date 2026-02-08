const express = require('express');
const router = express.Router();
const db = require('./db'); 
const path = require('path');
const pdf = require('html-pdf');
const ejs = require('ejs');

router.get('/', async (req, res) => {
    try {
        // 1. Session Check
        if (!req.session || !req.session.user) {
            return res.status(401).json({ status: 'error', message: 'Unauthorized' });
        }

        // 2. Search Filter & Download Flag
        const teacherSearch = req.query.teacher ? `%${req.query.teacher.trim()}%` : '%';
        
        // IMPORTANT: This flag determines if we send JSON or a PDF file
        const isDownload = req.query.download === 'true';

        // 3. The SQL Query (Matches your "Pretty-print" screenshot keys)
        const sql = `
            SELECT 
                COALESCE(t.name, 'Deleted Teacher') as name, 
                DAYNAME(a.status_time) as day_name,
                DATE_FORMAT(a.status_time, '%Y-%m-%d') as attendance_date,
                MIN(CASE WHEN a.action = 'checkin' THEN DATE_FORMAT(a.status_time, '%r') END) as check_in,
                MAX(CASE WHEN a.action = 'checkout' THEN DATE_FORMAT(a.status_time, '%r') END) as check_out
            FROM attendance a
            LEFT JOIN teachers t ON a.teacher_id = t.id
            WHERE (t.name LIKE ? OR t.name IS NULL)
            GROUP BY 
                a.teacher_id, 
                t.name, 
                attendance_date, 
                day_name
            ORDER BY attendance_date DESC, name ASC
        `;

        const [rows] = await db.query(sql, [teacherSearch]);

        // 4. Handle PDF Download
        if (isDownload) {
            // Ensure this path points to your 'views' folder correctly
            const templatePath = path.join(__dirname, '../views/attendance_pdf.ejs');
            
            ejs.renderFile(templatePath, { 
                data: rows, 
                teacher: req.query.teacher || 'All Faculty',
                generatedAt: new Date().toLocaleString()
            }, (err, html) => {
                if (err) {
                    console.error("EJS Error:", err);
                    return res.status(500).send('Error generating HTML template');
                }

                // PDF options: Landscape is usually better for wide tables
                const options = { 
                    format: 'A4', 
                    orientation: 'landscape', 
                    border: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" } 
                };

                pdf.create(html, options).toBuffer((pdfErr, buffer) => {
                    if (pdfErr) {
                        console.error("PDF Error:", pdfErr);
                        return res.status(500).send('Error generating PDF file');
                    }
                    
                    // Set headers to trigger a browser download
                    res.setHeader('Content-Type', 'application/pdf');
                    res.setHeader('Content-Disposition', 'attachment; filename=Attendance_Report.pdf');
                    res.send(buffer);
                });
            });
        } else {
            // 5. Normal Request: Return JSON (This is what appeared in your screenshot)
            res.json(rows);
        }

    } catch (err) {
        console.error("Daily Report Error:", err);
        res.status(500).json({ status: 'error', message: 'Database failure' });
    }
});

module.exports = router;