require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const { query, run } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  secret: 'rahasiaButtaPorea',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 3600000 }
}));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// ========== API PUBLIK ==========
app.get('/api/berita', async (req, res) => {
  const berita = await query('SELECT * FROM berita ORDER BY created_at DESC');
  res.json(berita);
});

app.get('/api/berita/:id', async (req, res) => {
  const berita = await query('SELECT * FROM berita WHERE id = ?', [req.params.id]);
  if (berita.length === 0) return res.status(404).json({ error: 'Tidak ditemukan' });
  res.json(berita[0]);
});

app.post('/api/kontak', async (req, res) => {
  const { nama, email, pesan } = req.body;
  if (!nama || !email || !pesan) return res.status(400).json({ error: 'Semua field harus diisi' });
  await run('INSERT INTO kontak (nama, email, pesan) VALUES (?, ?, ?)', [nama, email, pesan]);
  res.json({ message: 'Pesan terkirim. Terima kasih!' });
});

// ========== ADMIN LOGIN ==========
app.post('/admin/login', async (req, res) => {
  const { username, password } = req.body;
  const admin = await query('SELECT * FROM admin WHERE username = ?', [username]);
  if (admin.length === 0) return res.status(401).json({ error: 'User tidak dikenal' });
  const match = await bcrypt.compare(password, admin[0].password);
  if (!match) return res.status(401).json({ error: 'Password salah' });
  req.session.admin = true;
  res.json({ message: 'Login sukses', redirect: '/admin/dashboard' });
});

app.get('/admin/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin.html');
});

function isAdmin(req, res, next) {
  if (req.session.admin) return next();
  res.status(401).json({ error: 'Unauthorized' });
}

// ========== CRUD BERITA (ADMIN) ==========
app.post('/admin/berita', isAdmin, upload.single('gambar'), async (req, res) => {
  const { judul, deskripsiSingkat, kontenLengkap, tanggal } = req.body;
  const gambar = req.file ? `/uploads/${req.file.filename}` : null;
  const result = await run(
    'INSERT INTO berita (judul, deskripsiSingkat, kontenLengkap, gambar, tanggal) VALUES (?, ?, ?, ?, ?)',
    [judul, deskripsiSingkat, kontenLengkap, gambar, tanggal || new Date().toISOString().split('T')[0]]
  );
  res.json({ id: result.id, message: 'Berita ditambahkan' });
});

app.put('/admin/berita/:id', isAdmin, upload.single('gambar'), async (req, res) => {
  const { judul, deskripsiSingkat, kontenLengkap, tanggal } = req.body;
  let gambar = req.body.gambar_lama;
  if (req.file) gambar = `/uploads/${req.file.filename}`;
  await run(
    'UPDATE berita SET judul=?, deskripsiSingkat=?, kontenLengkap=?, gambar=?, tanggal=? WHERE id=?',
    [judul, deskripsiSingkat, kontenLengkap, gambar, tanggal, req.params.id]
  );
  res.json({ message: 'Berita diperbarui' });
});

app.delete('/admin/berita/:id', isAdmin, async (req, res) => {
  await run('DELETE FROM berita WHERE id = ?', [req.params.id]);
  res.json({ message: 'Berita dihapus' });
});

app.get('/admin/kontak', isAdmin, async (req, res) => {
  const pesan = await query('SELECT * FROM kontak ORDER BY created_at DESC');
  res.json(pesan);
});

app.listen(PORT, () => {
  console.log(`✅ Server dinamis berjalan di http://localhost:${PORT}`);
});