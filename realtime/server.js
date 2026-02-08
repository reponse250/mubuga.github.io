require('dotenv').config();

const express = require('express');
const app = express();
const http = require('http').createServer(app);
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const bcrypt = require('bcrypt');

// =======================
// DATABASE & ROUTERS
// =======================
const db = require('../backend/db');
const teacherRouter = require('../backend/teachers');
const attendanceReport = require('../backend/attendanceReport');
const monthlyReport = require('../backend/monthlyReport');
const userManagement = require('../backend/createUser'); // New User Management Router

// =======================
// MIDDLEWARE & VIEW ENGINE
// =======================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(cors({
  origin: true,
  credentials: true
}));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

// =======================
// SESSION STORE
// =======================
const sessionStore = new MySQLStore({}, db);

const sessionMiddleware = session({
  name: 'smartschool.sid',
  secret: process.env.SESSION_SECRET || 'supersecret123',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, 
    sameSite: 'lax',
    secure: false 
  }
});

app.use(sessionMiddleware);

// =======================
// STATIC FILES
// =======================
app.use(express.static(path.join(__dirname, '../public'))); 

// =======================
// AUTH MIDDLEWARE
// =======================
// Redirect updated from /login.html → /
const requireLogin = (req, res, next) => {
  if (!req.session || !req.session.user) {
    if (req.xhr || (req.headers.accept && req.headers.accept.indexOf('json') > -1)) {
        return res.status(401).json({ status: 'error', message: 'Not logged in' });
    }
    return res.redirect('/'); // ← only change
  }
  next();
};

// Only allows Super Admin access
const requireSuperAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== 'super_admin') {
    return res.status(403).json({ status: 'error', message: 'Access denied: Super Admin only' });
  }
  next();
};

// =======================
// ROUTES
// =======================

// User Management (Create/Delete Users) - Requires Login AND Super Admin role
app.use('/users', requireLogin, requireSuperAdmin, userManagement);

// Teacher Management
app.use('/teachers', requireLogin, teacherRouter);

// Daily Reports & Daily PDF exports
app.use('/attendance-report', requireLogin, attendanceReport); 
app.use('/export-pdf', requireLogin, attendanceReport); 

// Monthly Reports (Handles JSON, PDF, and CSV)
app.use('/monthly-report', requireLogin, monthlyReport);

// =======================
// LOGIN / LOGOUT
// =======================
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ status: 'error', message: 'Missing fields' });

    const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username.toLowerCase().trim()]);
    if (!rows.length) return res.status(400).json({ status: 'error', message: 'Invalid credentials' });

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ status: 'error', message: 'Invalid credentials' });

    req.session.user = { id: user.id, name: user.name, role: user.role };
    req.session.save((err) => {
      if (err) return res.status(500).json({ status: 'error', message: 'Session save failed' });
      res.json({ status: 'success', role: user.role, name: user.name });
    });
  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ status: 'error', message: 'Server error' });
  }
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('smartschool.sid');
    res.json({ status: 'success' });
  });
});

// =======================
// ATTENDANCE API
// =======================
app.post('/save-attendance', requireLogin, async (req, res) => {
  try {
    const { teacher_id, action } = req.body;
    await db.query(
      'INSERT INTO attendance (teacher_id, action, status_time) VALUES (?, ?, NOW())',
      [teacher_id, action]
    );
    res.json({ status: 'success' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Database failure' });
  }
});

// =======================
// SOCKET.IO (REAL-TIME)
// =======================
const io = new Server(http, {
  cors: { origin: true, credentials: true }
});

io.use((socket, next) => sessionMiddleware(socket.request, {}, next));

io.on('connection', socket => {
  const user = socket.request.session?.user;
  if (!user) return socket.disconnect();

  socket.on('attendance:sync', data => {
    io.emit('attendance:update', data);
  });
});

// =======================
// START SERVER
// =======================
const PORT = process.env.PORT || 3000;
http.listen(PORT, () =>
  console.log(`🚀 SmartSchool Server running at http://localhost:${PORT}`)
);
