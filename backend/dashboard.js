// backend/dashboard.js
const express = require('express');
const router = express.Router();
const path = require('path');

// Dashboard redirect based on role
router.get('/dashboard', (req, res) => {
  if (!req.session.user) {
    // No session → send to login page
    return res.redirect('/login.html');
  }

  // Super admin goes to fixed super-admin dashboard
  if (req.session.user.role === 'super_admin') {
    return res.redirect('/super-admin.html');
  }

  // Admin goes to their custom dashboard builder
  if (req.session.user.role === 'admin') {
    return res.redirect('/admin-builder.html');
  }

  // Default fallback for other roles
  res.status(403).send('❌ Access denied');
});

module.exports = router;
