const express = require('express'), helmet = require('helmet'), rateLimit = require('express-rate-limit');
const Database = require('better-sqlite3'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser'), { z } = require('zod'), path = require('path'), crypto = require('crypto');

const PROD = process.env.NODE_ENV === 'production';
const SECRET = process.env.JWT_SECRET || (console.warn('تحذير: JWT_SECRET غير مضبوط، هيتم استخدام مفتاح مؤقت'), crypto.randomBytes(32).toString('hex'));
const db = new Database(process.env.DB || 'data.db');
db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'farmer', created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), type TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, desc TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', soil REAL, temp REAL, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS schedule(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), canal TEXT NOT NULL, date TEXT NOT NULL, slot TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(canal, date, slot));
CREATE INDEX IF NOT EXISTS ix_rep ON reports(status, type, id);`);

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'], // الصفحة الأصلية فيها سكريبت inline
  styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
  fontSrc: ['https://fonts.gstatic.com'],
  imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
  connectSrc: ["'self'", 'https:'],
  objectSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"]
} } }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

const lim = (min, n) => rateLimit({ windowMs: min * 60000, limit: n, standardHeaders: true, legacyHeaders: false, message: { error: 'طلبات كتير، جرّب بعد شوية' } });
app.use('/api', lim(1, 120));
// حماية CSRF: الطلبات المغيّرة للبيانات لازم تحمل هيدر مخصص (المتصفح ميبعتوش من موقع تاني) + SameSite=Strict
app.use('/api', (req, res, next) => req.method === 'GET' || req.get('x-requested-with') === 'fetch' ? next() : res.status(403).json({ error: 'طلب مرفوض' }));

const bad = (res, p) => res.status(400).json({ error: p.error.issues[0].message || 'بيانات غير صحيحة' });
const sign = u => jwt.sign({ id: u.id, role: u.role, name: u.name }, SECRET, { expiresIn: '7d' });
const setCookie = (res, u) => res.cookie('t', sign(u), { httpOnly: true, sameSite: 'strict', secure: PROD, maxAge: 7 * 864e5 });
const readUser = req => { try { return jwt.verify(req.cookies.t, SECRET) } catch { return null } };
const need = roles => (req, res, next) => {
  const u = readUser(req);
  if (!u) return res.status(401).json({ error: 'سجّل الدخول أولًا' });
  if (roles && !roles.includes(u.role)) return res.status(403).json({ error: 'غير مسموح لك بالعملية دي' });
  req.u = u; next();
};

// ---------- Auth ----------
const reg = z.object({
  name: z.string().trim().min(2, 'الاسم قصير').max(60),
  email: z.string().trim().toLowerCase().email('بريد غير صحيح').max(120),
  password: z.string().min(8, 'كلمة السر 8 أحرف على الأقل').max(100),
  code: z.string().max(64).optional()
});
const DUMMY = bcrypt.hashSync('dummy-password', 12);
app.post('/api/auth/register', lim(15, 10), (req, res) => {
  const p = reg.safeParse(req.body); if (!p.success) return bad(res, p);
  const { name, email, password, code } = p.data;
  const role = process.env.ENGINEER_CODE && code === process.env.ENGINEER_CODE ? 'engineer' : 'farmer';
  try {
    const r = db.prepare('INSERT INTO users(name,email,pass,role) VALUES(?,?,?,?)').run(name, email, bcrypt.hashSync(password, 12), role);
    const u = { id: r.lastInsertRowid, role, name }; setCookie(res, u); res.status(201).json({ user: { name, role } });
  } catch { res.status(409).json({ error: 'البريد ده مسجّل قبل كده' }) }
});
app.post('/api/auth/login', lim(15, 10), (req, res) => {
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(120), password: z.string().min(1).max(100) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'بيانات غير صحيحة' });
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(p.data.email);
  const ok = bcrypt.compareSync(p.data.password, u ? u.pass : DUMMY); // نفس الزمن سواء المستخدم موجود أو لا
  if (!u || !ok) return res.status(401).json({ error: 'البريد أو كلمة السر غلط' });
  setCookie(res, u); res.json({ user: { name: u.name, role: u.role } });
});
app.post('/api/auth/logout', (req, res) => { res.clearCookie('t'); res.json({ ok: true }) });
app.get('/api/auth/me', (req, res) => { const u = readUser(req); res.json({ user: u ? { name: u.name, role: u.role } : null }) });

// ---------- Reports ----------
const rep = z.object({
  type: z.enum(['blocked', 'low', 'theft', 'pollution']),
  lat: z.number().min(21.5).max(32), lng: z.number().min(24.5).max(37),
  desc: z.string().trim().max(500).default(''),
  soil: z.number().min(0).max(1).nullish(), temp: z.number().min(-10).max(60).nullish()
});
app.get('/api/reports', (req, res) => {
  const q = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['open', 'progress', 'resolved']).optional(), type: z.enum(['blocked', 'low', 'theft', 'pollution']).optional() }).safeParse(req.query);
  if (!q.success) return bad(res, q);
  const { page, limit, status, type } = q.data, w = [], a = [];
  if (status) { w.push('r.status=?'); a.push(status) } if (type) { w.push('r.type=?'); a.push(type) }
  const W = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const total = db.prepare(`SELECT COUNT(*) n FROM reports r ${W}`).get(...a).n;
  const items = db.prepare(`SELECT r.id,r.type,r.lat,r.lng,r.desc,r.status,r.soil,r.temp,r.created,u.name FROM reports r JOIN users u ON u.id=r.user_id ${W} ORDER BY r.id DESC LIMIT ? OFFSET ?`).all(...a, limit, (page - 1) * limit);
  res.json({ items, page, total });
});
app.post('/api/reports', need(), lim(10, 30), (req, res) => {
  const p = rep.safeParse(req.body); if (!p.success) return bad(res, p);
  const d = p.data, r = db.prepare('INSERT INTO reports(user_id,type,lat,lng,desc,soil,temp) VALUES(?,?,?,?,?,?,?)').run(req.u.id, d.type, d.lat, d.lng, d.desc, d.soil ?? null, d.temp ?? null);
  res.status(201).json({ id: r.lastInsertRowid });
});
app.patch('/api/reports/:id', need(['engineer']), (req, res) => {
  const p = z.object({ status: z.enum(['open', 'progress', 'resolved']) }).safeParse(req.body), id = Number(req.params.id);
  if (!p.success || !Number.isInteger(id)) return res.status(400).json({ error: 'بيانات غير صحيحة' });
  const r = db.prepare('UPDATE reports SET status=? WHERE id=?').run(p.data.status, id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'البلاغ مش موجود' });
});

// ---------- Schedule (أدوار الري) ----------
const sch = z.object({ canal: z.string().trim().min(2).max(60), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), slot: z.enum(['morning', 'evening']) });
app.get('/api/schedule', need(), (req, res) => {
  const eng = req.u.role === 'engineer';
  res.json({ items: db.prepare(`SELECT s.id,s.canal,s.date,s.slot,u.name FROM schedule s JOIN users u ON u.id=s.user_id ${eng ? '' : 'WHERE s.user_id=?'} ORDER BY s.date DESC LIMIT 50`).all(...(eng ? [] : [req.u.id])) });
});
app.post('/api/schedule', need(), lim(10, 30), (req, res) => {
  const p = sch.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'بيانات الحجز غير صحيحة' });
  if (p.data.date < new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'التاريخ لازم يكون النهارده أو بعده' });
  try { db.prepare('INSERT INTO schedule(user_id,canal,date,slot) VALUES(?,?,?,?)').run(req.u.id, p.data.canal, p.data.date, p.data.slot); res.status(201).json({ ok: true }) }
  catch { res.status(409).json({ error: 'الدور ده محجوز لحد تاني' }) }
});

// ---------- Stats ----------
app.get('/api/stats', need(['engineer']), (req, res) => res.json({
  byStatus: db.prepare('SELECT status k, COUNT(*) n FROM reports GROUP BY status').all(),
  byType: db.prepare('SELECT type k, COUNT(*) n FROM reports GROUP BY type').all(),
  farmers: db.prepare("SELECT COUNT(*) n FROM users WHERE role='farmer'").get().n
}));

// ---------- Chatbot (Claude اختياري؛ من غير مفتاح الفرونت بيستخدم الخبير المحلي) ----------
const SYS = 'أنت "حقل"، مستشار زراعي مصري ذكي داخل منصة Field Shift. ردّ بلغة المستخدم (عامية مصرية مبسطة أو إنجليزية) في 6 أسطر كحد أقصى. اعتمد على بيانات الموقع المرفقة (الحرارة، المطر، رطوبة الجذور) وقت ما تكون مفيدة. أعطِ أرقام تسميد إرشادية للفدان، واذكر المواد الفعالة وطرق المكافحة المتكاملة للأمراض، لكن لا تذكر أرقام جرعات مبيدات: الجرعة حسب العبوة المسجّلة وإرشاد المرشد الزراعي. نبّه لإجراءات الأمان. لو مش متأكد قول كده. ارفض أي موضوع بعيد عن الزراعة والري بلطف.';
app.post('/api/chat', lim(1, 12), async (req, res) => {
  const p = z.object({ message: z.string().trim().min(1).max(500), lang: z.enum(['ar', 'en']).optional(), ctx: z.object({ crop: z.string().max(20), temp: z.number().nullish(), rain: z.number().nullish(), soil: z.number().nullish() }).partial().optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'رسالة غير صحيحة' });
  if (!process.env.ANTHROPIC_API_KEY) return res.json({ reply: null });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: 500, system: SYS + (p.data.lang === 'en' ? '\nReply in English.' : '') + '\nبيانات الموقع: ' + JSON.stringify(p.data.ctx || {}), messages: [{ role: 'user', content: p.data.message }] })
    });
    const j = await r.json(); res.json({ reply: r.ok && j.content && j.content[0] ? j.content[0].text : null });
  } catch { res.json({ reply: null }) }
});

app.delete('/api/schedule/:id', need(), (req, res) => {
  const id = Number(req.params.id); if (!Number.isInteger(id)) return res.status(400).json({ error: 'بيانات غير صحيحة' });
  const r = req.u.role === 'engineer' ? db.prepare('DELETE FROM schedule WHERE id=?').run(id) : db.prepare('DELETE FROM schedule WHERE id=? AND user_id=?').run(id, req.u.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'الحجز مش موجود' });
});
app.delete('/api/reports/:id', need(['engineer']), (req, res) => {
  const id = Number(req.params.id); if (!Number.isInteger(id)) return res.status(400).json({ error: 'بيانات غير صحيحة' });
  db.prepare('DELETE FROM reports WHERE id=?').run(id); res.json({ ok: true });
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', (req, res) => res.status(404).json({ error: 'غير موجود' }));
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'ignore' }));
app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.status === 400 ? 'JSON غير صحيح' : 'خطأ في السيرفر' }));
app.listen(process.env.PORT || 3000, () => console.log('Field Shift: http://localhost:' + (process.env.PORT || 3000)));
