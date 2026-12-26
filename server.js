const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const JWT_SECRET = process.env.JWT_SECRET || 'wangkaphor-local-development-secret';
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, 'school.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')),
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT,
    date TEXT,
    location TEXT,
    status TEXT DEFAULT 'published',
    image TEXT,
    created_by INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT DEFAULT 'General',
    pinned INTEGER DEFAULT 0,
    status TEXT DEFAULT 'published',
    created_by INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS competitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    deadline TEXT,
    slots INTEGER DEFAULT 1,
    status TEXT DEFAULT 'open',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    competition_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    grade TEXT,
    email TEXT,
    phone TEXT,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event TEXT NOT NULL,
    page TEXT,
    metadata TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS editor_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    title TEXT,
    content TEXT,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (!count) {
  const insert = db.prepare('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)');
  insert.run('Administrator', 'admin@wangkaphor.ac.th', bcrypt.hashSync('admin123', 10), 'admin');
  insert.run('Naree Suksai', 'teacher@wangkaphor.ac.th', bcrypt.hashSync('teacher123', 10), 'teacher');
  insert.run('Student Demo', 'student@wangkaphor.ac.th', bcrypt.hashSync('student123', 10), 'student');
}

if (!db.prepare('SELECT COUNT(*) AS count FROM activities').get().count) {
  const ins = db.prepare('INSERT INTO activities(title,category,description,date,location,status,image) VALUES (?,?,?,?,?,?,?)');
  ins.run('Science Fair 2026', 'Academic', 'Student innovation showcase with experiments and science projects.', '2026-01-18', 'Science Building', 'published', '');
  ins.run('New Year Sports Day', 'Sports', 'Annual inter-house athletics and team competitions.', '2026-02-06', 'School Stadium', 'published', '');
  ins.run('Cultural Festival', 'Arts', 'Music, dance, and traditional arts celebrations.', '2026-03-14', 'Grand Hall', 'published', '');
}

if (!db.prepare('SELECT COUNT(*) AS count FROM announcements').get().count) {
  const ins = db.prepare('INSERT INTO announcements(title,body,category,pinned,status) VALUES (?,?,?,?,?)');
  ins.run('Semester 2 registration', 'Registration for Semester 2 is open. Please submit all required documents before 15 January.', 'Academic', 1, 'published');
  ins.run('Library hours updated', 'The school library will open from 08:00–16:30 Monday through Friday.', 'General', 0, 'published');
  ins.run('School sports day', 'Students should arrive in PE uniform at 07:30 on the event day.', 'Sports', 0, 'published');
}

if (!db.prepare('SELECT COUNT(*) AS count FROM competitions').get().count) {
  const ins = db.prepare('INSERT INTO competitions(title,description,deadline,slots,status) VALUES (?,?,?,?,?)');
  ins.run('National Robotics Challenge', 'Team-based robotics competition for Grades 7–12.', '2026-02-28', 24, 'open');
  ins.run('English Speech Contest', 'Prepared and impromptu public speaking competition.', '2026-02-15', 40, 'open');
  ins.run('Environmental Innovation Award', 'Present practical solutions for school and community sustainability.', '2026-03-10', 30, 'open');
}

if (!db.prepare('SELECT COUNT(*) AS count FROM site_settings').get().count) {
  const ins = db.prepare('INSERT INTO site_settings(key,value) VALUES (?,?)');
  ins.run('school_name', 'Wangkaphor School');
  ins.run('school_tagline', 'Knowledge, Integrity, Excellence');
  ins.run('theme', 'blue');
  ins.run('hero_title', 'Learn with purpose. Lead with character.');
  ins.run('hero_text', 'A caring learning community where every student discovers their strengths and prepares for the future.');
}

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

function auth(req, res, next) {
  const token = req.cookies?.token || (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}

function role(...roles) {
  return (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Insufficient permissions' });
}

function rows(sql, params = []) { return db.prepare(sql).all(...params); }
function row(sql, params = []) { return db.prepare(sql).get(...params); }
function run(sql, params = []) { return db.prepare(sql).run(...params); }

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = row('SELECT * FROM users WHERE email = ?', [String(email || '').toLowerCase()]);
  if (!user || !bcrypt.compareSync(password || '', user.password)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (user.status !== 'active') return res.status(403).json({ error: 'Account is inactive' });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email and a 6-character password are required' });
  try {
    const result = run('INSERT INTO users(name,email,password,role,status) VALUES (?,?,?,?,?)',
      [name, String(email).toLowerCase(), bcrypt.hashSync(password, 10), 'student', 'active']);
    res.status(201).json({ id: result.lastInsertRowid });
  } catch {
    res.status(409).json({ error: 'Email is already registered' });
  }
});

app.post('/api/analytics/event', (req, res) => {
  run('INSERT INTO analytics_events(event,page,metadata) VALUES (?,?,?)',
    [req.body.event || 'page_view', req.body.page || '/', JSON.stringify(req.body.metadata || {})]);
  res.status(204).end();
});

app.get('/api/analytics', auth, role('admin', 'teacher'), (req, res) => {
  const today = row("SELECT COUNT(*) AS count FROM analytics_events WHERE date(created_at)=date('now')");
  const week = row("SELECT COUNT(*) AS count FROM analytics_events WHERE created_at >= datetime('now','-7 days')");
  const users = row('SELECT COUNT(*) AS count FROM users');
  const activities = row("SELECT COUNT(*) AS count FROM activities WHERE status='published'");
  const recent = rows('SELECT event,page,created_at FROM analytics_events ORDER BY id DESC LIMIT 10');
  res.json({ today: today.count, week: week.count, users: users.count, activities: activities.count, recent });
});

app.get('/api/activities', (_req, res) => res.json(rows("SELECT * FROM activities WHERE status='published' ORDER BY date ASC")));
app.post('/api/activities', auth, role('admin', 'teacher'), (req, res) => {
  const r = run('INSERT INTO activities(title,category,description,date,location,status,image,created_by) VALUES (?,?,?,?,?,?,?,?)',
    [req.body.title, req.body.category, req.body.description, req.body.date, req.body.location, req.body.status || 'published', req.body.image || '', req.user.id]);
  res.status(201).json(row('SELECT * FROM activities WHERE id=?', [r.lastInsertRowid]));
});
app.put('/api/activities/:id', auth, role('admin', 'teacher'), (req, res) => {
  run("UPDATE activities SET title=?,category=?,description=?,date=?,location=?,status=?,image=? WHERE id=?",
    [req.body.title, req.body.category, req.body.description, req.body.date, req.body.location, req.body.status, req.body.image || '', req.params.id]);
  res.json(row('SELECT * FROM activities WHERE id=?', [req.params.id]));
});
app.delete('/api/activities/:id', auth, role('admin'), (req, res) => {
  run('DELETE FROM activities WHERE id=?', [req.params.id]); res.status(204).end();
});

app.get('/api/announcements', (_req, res) => res.json(rows("SELECT * FROM announcements WHERE status='published' ORDER BY pinned DESC, id DESC")));
app.post('/api/announcements', auth, role('admin', 'teacher'), (req, res) => {
  const r = run('INSERT INTO announcements(title,body,category,pinned,status,created_by) VALUES (?,?,?,?,?,?)',
    [req.body.title, req.body.body, req.body.category || 'General', req.body.pinned ? 1 : 0, req.body.status || 'published', req.user.id]);
  res.status(201).json(row('SELECT * FROM announcements WHERE id=?', [r.lastInsertRowid]));
});
app.put('/api/announcements/:id', auth, role('admin', 'teacher'), (req, res) => {
  run('UPDATE announcements SET title=?,body=?,category=?,pinned=?,status=? WHERE id=?',
    [req.body.title, req.body.body, req.body.category, req.body.pinned ? 1 : 0, req.body.status, req.params.id]);
  res.json(row('SELECT * FROM announcements WHERE id=?', [req.params.id]));
});
app.delete('/api/announcements/:id', auth, role('admin'), (req, res) => {
  run('DELETE FROM announcements WHERE id=?', [req.params.id]); res.status(204).end();
});

app.get('/api/competitions', (_req, res) => res.json(rows('SELECT * FROM competitions ORDER BY deadline ASC')));
app.post('/api/competitions', auth, role('admin', 'teacher'), (req, res) => {
  const r = run('INSERT INTO competitions(title,description,deadline,slots,status) VALUES (?,?,?,?,?)',
    [req.body.title, req.body.description, req.body.deadline, req.body.slots || 1, req.body.status || 'open']);
  res.status(201).json(row('SELECT * FROM competitions WHERE id=?', [r.lastInsertRowid]));
});
app.put('/api/competitions/:id', auth, role('admin', 'teacher'), (req, res) => {
  run('UPDATE competitions SET title=?,description=?,deadline=?,slots=?,status=? WHERE id=?',
    [req.body.title, req.body.description, req.body.deadline, req.body.slots, req.body.status, req.params.id]);
  res.json(row('SELECT * FROM competitions WHERE id=?', [req.params.id]));
});
app.delete('/api/competitions/:id', auth, role('admin'), (req, res) => {
  run('DELETE FROM competitions WHERE id=?', [req.params.id]); res.status(204).end();
});

app.post('/api/competitions/:id/register', (req, res) => {
  const competition = row('SELECT * FROM competitions WHERE id=?', [req.params.id]);
  if (!competition || competition.status !== 'open') return res.status(400).json({ error: 'This competition is not accepting registrations' });
  const r = run('INSERT INTO registrations(competition_id,name,grade,email,phone,status) VALUES (?,?,?,?,?,?)',
    [req.params.id, req.body.name, req.body.grade, req.body.email, req.body.phone, 'pending']);
  res.status(201).json({ id: r.lastInsertRowid });
});
app.get('/api/registrations', auth, role('admin', 'teacher'), (_req, res) =>
  res.json(rows('SELECT r.*,c.title AS competition_title FROM registrations r LEFT JOIN competitions c ON c.id=r.competition_id ORDER BY r.id DESC')));
app.put('/api/registrations/:id/status', auth, role('admin', 'teacher'), (req, res) => {
  run('UPDATE registrations SET status=? WHERE id=?', [req.body.status, req.params.id]);
  res.json(row('SELECT * FROM registrations WHERE id=?', [req.params.id]));
});

app.post('/api/uploads', auth, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  res.status(201).json({ url: `/uploads/${req.file.filename}`, name: req.file.originalname });
});

app.get('/api/settings', (_req, res) => {
  const settings = {};
  rows('SELECT key,value FROM site_settings').forEach(s => settings[s.key] = s.value);
  res.json(settings);
});
app.put('/api/settings', auth, role('admin'), (req, res) => {
  const upsert = db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP');
  for (const [key, value] of Object.entries(req.body)) upsert.run(key, String(value));
  res.json(req.body);
});

app.get('/api/users', auth, role('admin'), (_req, res) =>
  res.json(rows('SELECT id,name,email,role,status,created_at FROM users ORDER BY id DESC')));
app.post('/api/users', auth, role('admin'), (req, res) => {
  try {
    const r = run('INSERT INTO users(name,email,password,role,status) VALUES (?,?,?,?,?)',
      [req.body.name, String(req.body.email).toLowerCase(), bcrypt.hashSync(req.body.password || 'changeme123', 10), req.body.role || 'student', req.body.status || 'active']);
    res.status(201).json(row('SELECT id,name,email,role,status FROM users WHERE id=?', [r.lastInsertRowid]));
  } catch { res.status(409).json({ error: 'Email is already registered' }); }
});
app.put('/api/users/:id', auth, role('admin'), (req, res) => {
  run('UPDATE users SET name=?,email=?,role=?,status=? WHERE id=?',
    [req.body.name, String(req.body.email).toLowerCase(), req.body.role, req.body.status, req.params.id]);
  res.json(row('SELECT id,name,email,role,status FROM users WHERE id=?', [req.params.id]));
});
app.delete('/api/users/:id', auth, role('admin'), (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account' });
  run('DELETE FROM users WHERE id=?', [req.params.id]); res.status(204).end();
});

app.get('/api/editor/pages', auth, role('admin'), (_req, res) => res.json(rows('SELECT * FROM editor_pages ORDER BY name')));
app.put('/api/editor/pages/:name', auth, role('admin'), (req, res) => {
  db.prepare(`INSERT INTO editor_pages(name,title,content,updated_at) VALUES (?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(name) DO UPDATE SET title=excluded.title,content=excluded.content,updated_at=CURRENT_TIMESTAMP`)
    .run(req.params.name, req.body.title || '', JSON.stringify(req.body.content || {}));
  res.json(row('SELECT * FROM editor_pages WHERE name=?', [req.params.name]));
});

app.use(express.static(path.join(__dirname, 'public')));
app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, '0.0.0.0', () => console.log(`Wangkaphor School running at http://0.0.0.0:${PORT}`));
