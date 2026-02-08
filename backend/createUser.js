const express = require('express');
const router = express.Router();
const db = require('./db'); 
const bcrypt = require('bcrypt');

// =======================
// GET ALL USERS (Fixed for Dashboard Table)
// =======================
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, name, username, role, created_at FROM users ORDER BY created_at DESC');
        // FIX: Return raw array so frontend can map the table rows directly
        res.json(rows); 
    } catch (err) {
        console.error('Fetch Users Error:', err);
        res.status(500).json({ status: 'error', message: 'Failed to fetch users' });
    }
});

// =======================
// CREATE USER
// =======================
router.post('/', async (req, res) => {
    try {
        let { name, username, password, role } = req.body;

        // Validation
        if (!name || !username || !password || !role) {
            return res.status(400).json({ status: 'error', message: 'All fields are required' });
        }

        name = name.trim();
        username = username.trim().toLowerCase(); 

        const allowedRoles = ['super_admin', 'admin', 'teacher'];
        if (!allowedRoles.includes(role)) {
            return res.status(400).json({ status: 'error', message: 'Invalid role' });
        }

        if (password.length < 6) {
            return res.status(400).json({ status: 'error', message: 'Password must be at least 6 characters' });
        }

        // Check if username exists
        const [existing] = await db.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
        if (existing.length > 0) {
            return res.status(409).json({ status: 'error', message: 'Username already exists' });
        }

        // Security: Hash password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        await db.query(
            `INSERT INTO users (name, username, password, role, created_at) VALUES (?, ?, ?, ?, NOW())`,
            [name, username, hashedPassword, role]
        );

        res.json({ status: 'success', message: 'User created successfully' });

    } catch (err) {
        console.error('Create User Error:', err);
        res.status(500).json({ status: 'error', message: 'Server error' });
    }
});

// =======================
// UPDATE PASSWORD (RESET)
// =======================
router.put('/reset-password/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        const { newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ status: 'error', message: 'New password must be at least 6 characters' });
        }

        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

        const [result] = await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'User not found' });
        }

        res.json({ status: 'success', message: 'Password updated successfully' });
    } catch (err) {
        console.error('Update Password Error:', err);
        res.status(500).json({ status: 'error', message: 'Database error' });
    }
});

// =======================
// DELETE USER (Safe Mode)
// =======================
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.params.id;

        // FIX: Prevent Super Admin from deleting themselves
        if (req.session.user && userId == req.session.user.id) {
            return res.status(400).json({ 
                status: 'error', 
                message: 'Action denied: You cannot delete your own account' 
            });
        }

        const [result] = await db.query('DELETE FROM users WHERE id = ?', [userId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'User not found' });
        }

        res.json({ status: 'success', message: 'User deleted successfully' });
    } catch (err) {
        console.error('Delete User Error:', err);
        res.status(500).json({ status: 'error', message: 'Database error' });
    }
});

module.exports = router;