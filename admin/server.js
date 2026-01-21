const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fse = require('fs-extra');
const bodyParser = require('body-parser');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config(); // Load environment variables from .env file

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'data', 'content.json');

// Load credentials from environment variables
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'ChangeMeToSecurePassword123!';
const NODE_ENV = process.env.NODE_ENV || 'development';

// Rate limiting to prevent brute force attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many login attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Security headers middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  if (NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

function basicAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Admin Area"');
    return res.status(401).send('Authentication required');
  }
  const parts = auth.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Basic') return res.status(400).send('Invalid auth');
  const creds = Buffer.from(parts[1], 'base64').toString();
  const idx = creds.indexOf(':');
  if (idx < 0) return res.status(400).send('Invalid auth');
  const user = creds.slice(0, idx);
  const pass = creds.slice(idx + 1);
  if (user === ADMIN_USER && pass === ADMIN_PASS) return next();
  res.setHeader('WWW-Authenticate', 'Basic realm="Admin Area"');
  return res.status(401).send('Invalid credentials');
}

// ensure upload directories exist
const UPLOADS = path.join(ROOT, 'items', 'uploads');
fse.ensureDirSync(UPLOADS);
// ensure projects dir exists for organized assets
const PROJECTS_DIR = path.join(ROOT, 'items', 'projects');
fse.ensureDirSync(PROJECTS_DIR);
// ensure exhibitions dir exists for organized assets
const EXHIBITIONS_DIR = path.join(ROOT, 'items', 'exhibitions');
fse.ensureDirSync(EXHIBITIONS_DIR);

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOADS);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + '-' + Math.random().toString(36).slice(2,8);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + unique + ext);
  }
});
const upload = multer({ storage });

// Serve admin UI under /admin protected by basic auth, then serve public site
app.use('/admin', loginLimiter, basicAuth, express.static(path.join(ROOT, 'admin')));

// Protect all API endpoints with authentication
app.use('/api/', loginLimiter, basicAuth);

app.use('/', express.static(ROOT));

app.get('/api/content', (req, res) => {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    res.json(JSON.parse(raw));
  } catch (e) {
    res.status(500).json({ error: 'Failed to read content' });
  }
});

// uploads (API endpoints don't need auth since admin UI is already protected)
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  // return web path relative to project root
  const rel = path.join('items', 'uploads', req.file.filename).replace(/\\/g, '/');
  res.json({ path: rel });
});

app.post('/api/add-project', (req, res) => {
  const { id, title, thumb, page, description } = req.body;
  if (!id || !title || !thumb || !page) return res.status(400).json({ error: 'Missing fields' });
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    json.projects.push({ id, title, thumb, page, description: description || '' });
    // ensure projectPhotos map has entry
    if (!json.projectPhotos) json.projectPhotos = {};
    json.projectPhotos[id] = json.projectPhotos[id] || [];
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    // create project dir for assets
    const projectDir = path.join(PROJECTS_DIR, id);
    fse.ensureDirSync(projectDir);

    // If thumb is in uploads, move it into projectDir and update content.json
    let finalThumb = thumb;
    if (thumb && thumb.startsWith('items/uploads/')) {
      const src = path.join(ROOT, thumb);
      if (fs.existsSync(src)) {
        const dest = path.join(projectDir, path.basename(thumb));
        fs.renameSync(src, dest);
        finalThumb = path.join('items', 'projects', id, path.basename(thumb)).replace(/\\/g, '/');
        const updatedRaw = fs.readFileSync(DATA_FILE, 'utf8');
        const updatedJson = JSON.parse(updatedRaw);
        const proj = updatedJson.projects.find(p => p.id === id);
        if (proj) proj.thumb = finalThumb;
        fs.writeFileSync(DATA_FILE, JSON.stringify(updatedJson, null, 2), 'utf8');
      }
    }

    // generate project page HTML using project title and description
    const projectPagePath = path.join(ROOT, page);
    const descriptionLines = description ? description.split('\n').filter(line => line.trim()).map(line => `        <p>${line.trim()}</p>`).join('\n') : '';
    const descriptionHtml = descriptionLines ? `<div class="details-meta">\n${descriptionLines}\n      </div>` : '';
    const projectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | W2KSHOP</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../style.css">
  <script src="../script.js" defer></script>
  <script src="../data/render.js" defer></script>
</head>
<body class="project-page">
  <div class="site-wrapper">
    <header>
      <nav class="navbar border-bottom">
        <div class="logo"><a href="../index.html"><span class="logo-main">W2KSHOP</span><span class="logo-sub">collective</span></a></div>
        <ul class="nav-links"><li><a href="../pages/work.html">Work</a></li><li><a href="../pages/about.html">About Us</a></li><li><a href="../pages/contact.html">Contact</a></li></ul>
      </nav>
    </header>

    <section class="project-header">
      <h1>${title}</h1>
      ${descriptionHtml}
    </section>

    <main class="grid-container">
      <!-- Photos will be populated by data/render.js -->
    </main>

    <footer class="site-footer">© W2KSHOP Collective — All rights reserved</footer>
  </div>
</body>
</html>`;

    fse.ensureDirSync(path.dirname(projectPagePath));
    fs.writeFileSync(projectPagePath, projectHtml, 'utf8');

    res.json({ ok: true, page: page, thumb: finalThumb });
  } catch (e) {
    console.error('Error in add-project:', e.message);
    res.status(500).json({ error: 'Failed to create project', details: e.message });
  }
});

app.post('/api/add-exhibition', (req, res) => {
  const { id, title, description, thumb } = req.body;
  if (!id || !title || !thumb) return res.status(400).json({ error: 'Missing fields' });
  
  try {
    // create exhibition folder
    const exhibDir = path.join(EXHIBITIONS_DIR, id);
    fse.ensureDirSync(exhibDir);

    // if thumb is from uploads, move it to exhibition folder
    let finalThumb = thumb;
    if (thumb && thumb.startsWith('items/uploads/')) {
      const src = path.join(ROOT, thumb);
      if (fs.existsSync(src)) {
        const dest = path.join(exhibDir, path.basename(thumb));
        fs.renameSync(src, dest);
        finalThumb = path.join('items', 'exhibitions', id, path.basename(thumb)).replace(/\\/g, '/');
        // update JSON with final thumb path
        const updatedRaw = fs.readFileSync(DATA_FILE, 'utf8');
        const updatedJson = JSON.parse(updatedRaw);
        const exhib = updatedJson.exhibitions.find(e => e.id === id);
        if (exhib) exhib.thumb = finalThumb;
        fs.writeFileSync(DATA_FILE, JSON.stringify(updatedJson, null, 2), 'utf8');
      }
    }

    // generate exhibition page HTML
    const page = `exhibitions/${id}.html`;
    const exhibPagePath = path.join(ROOT, page);
    const descriptionLines = description ? description.split('\n').filter(line => line.trim()).map(line => `        <p>${line.trim()}</p>`).join('\n') : '';
    const descriptionHtml = descriptionLines ? `<div class="details-meta">\n${descriptionLines}\n      </div>` : '';
    const exhibHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | W2KSHOP</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&family=Plus+Jakarta+Sans:ital,wght@0,200..800;1,200..800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../style.css">
  <script src="../script.js" defer></script>
  <script src="../data/render.js" defer></script>
</head>
<body class="exhibition-page">
  <div class="site-wrapper">
    <header>
      <nav class="navbar border-bottom">
        <div class="logo"><a href="../index.html"><span class="logo-main">W2KSHOP</span><span class="logo-sub">collective</span></a></div>
        <ul class="nav-links"><li><a href="../pages/work.html">Work</a></li><li><a href="../pages/about.html">About Us</a></li><li><a href="../pages/contact.html">Contact</a></li></ul>
      </nav>
    </header>

    <section class="project-header">
      <h1>${title}</h1>
      ${descriptionHtml}
    </section>

    <main class="grid-container">
      <!-- Photos will be populated by data/render.js -->
    </main>

    <footer class="site-footer">© W2KSHOP Collective — All rights reserved</footer>
  </div>
</body>
</html>`;
    
    fs.writeFileSync(exhibPagePath, exhibHtml, 'utf8');

    // add to JSON
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    const existingExhibIndex = json.exhibitions.findIndex(e => e.id === id);
    if (existingExhibIndex >= 0) {
      json.exhibitions[existingExhibIndex] = { id, title, thumb: finalThumb, page, description: description || '' };
    } else {
      json.exhibitions.push({ id, title, thumb: finalThumb, page, description: description || '' });
    }
    if (!json.exhibitionPhotos) json.exhibitionPhotos = {};
    if (!json.exhibitionPhotos[id]) json.exhibitionPhotos[id] = [];
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to update content' });
  }
});

app.post('/api/add-project-photo', (req, res) => {
  const { projectId, path: photoPath } = req.body;
  if (!projectId || !photoPath) return res.status(400).json({ error: 'Missing fields' });
  try {
    let finalPath = photoPath;
    // if uploaded to uploads, move into project folder
    if (photoPath && photoPath.startsWith('items/uploads/')) {
      const src = path.join(ROOT, photoPath);
      if (fs.existsSync(src)) {
        const projectDir = path.join(PROJECTS_DIR, projectId);
        fse.ensureDirSync(projectDir);
        const dest = path.join(projectDir, path.basename(photoPath));
        fs.renameSync(src, dest);
        finalPath = path.join('items', 'projects', projectId, path.basename(photoPath)).replace(/\\/g, '/');
      }
    }

    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (!json.projectPhotos) json.projectPhotos = {};
    if (!json.projectPhotos[projectId]) json.projectPhotos[projectId] = [];
    json.projectPhotos[projectId].push(finalPath);
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true, path: finalPath });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update content' });
  }
});

app.post('/api/add-exhibition-photo', (req, res) => {
  const { exhibitionId, path: photoPath } = req.body;
  if (!exhibitionId || !photoPath) return res.status(400).json({ error: 'Missing fields' });
  try {
    let finalPath = photoPath;
    // if uploaded to uploads, move into exhibition folder
    if (photoPath && photoPath.startsWith('items/uploads/')) {
      const src = path.join(ROOT, photoPath);
      if (fs.existsSync(src)) {
        const exhibDir = path.join(EXHIBITIONS_DIR, exhibitionId);
        fse.ensureDirSync(exhibDir);
        const dest = path.join(exhibDir, path.basename(photoPath));
        fs.renameSync(src, dest);
        finalPath = path.join('items', 'exhibitions', exhibitionId, path.basename(photoPath)).replace(/\\/g, '/');
      }
    }

    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (!json.exhibitionPhotos) json.exhibitionPhotos = {};
    if (!json.exhibitionPhotos[exhibitionId]) json.exhibitionPhotos[exhibitionId] = [];
    json.exhibitionPhotos[exhibitionId].push(finalPath);
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true, path: finalPath });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to update content' });
  }
});

// Delete project
app.post('/api/delete-project', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Missing project id' });
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    const proj = json.projects.find(p => p.id === id);
    
    // delete HTML page file
    if (proj && proj.page) {
      const pagePath = path.join(ROOT, proj.page);
      if (fs.existsSync(pagePath)) fs.unlinkSync(pagePath);
    }
    
    // delete project folder with all assets
    const projectDir = path.join(ROOT, 'items', 'projects', id);
    if (fs.existsSync(projectDir)) fse.removeSync(projectDir);
    
    json.projects = json.projects.filter(p => p.id !== id);
    if (json.projectPhotos) delete json.projectPhotos[id];
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error deleting project:', e.message);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// Delete project photo
app.post('/api/delete-project-photo', (req, res) => {
  const { projectId, path: photoPath } = req.body;
  if (!projectId || !photoPath) return res.status(400).json({ error: 'Missing fields' });
  try {
    // delete physical file
    const filePath = path.join(ROOT, photoPath);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (json.projectPhotos && json.projectPhotos[projectId]) {
      json.projectPhotos[projectId] = json.projectPhotos[projectId].filter(p => p !== photoPath);
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error deleting photo:', e.message);
    res.status(500).json({ error: 'Failed to delete photo' });
  }
});

// Delete exhibition
app.post('/api/delete-exhibition', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Missing id' });
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    const exhib = json.exhibitions.find(e => e.id === id);
    
    if (exhib && exhib.page) {
      const pagePath = path.join(ROOT, exhib.page);
      if (fs.existsSync(pagePath)) fs.unlinkSync(pagePath);
    }
    
    // delete exhibition folder with all assets
    const exhibDir = path.join(ROOT, 'items', 'exhibitions', id);
    if (fs.existsSync(exhibDir)) fse.removeSync(exhibDir);
    
    json.exhibitions = json.exhibitions.filter(e => e.id !== id);
    if (json.exhibitionPhotos) delete json.exhibitionPhotos[id];
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error deleting exhibition:', e.message);
    res.status(500).json({ error: 'Failed to delete exhibition' });
  }
});

// Delete exhibition photo
app.post('/api/delete-exhibition-photo', (req, res) => {
  const { exhibitionId, path: photoPath } = req.body;
  if (!exhibitionId || !photoPath) return res.status(400).json({ error: 'Missing fields' });
  try {
    // delete physical file
    const filePath = path.join(ROOT, photoPath);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (json.exhibitionPhotos && json.exhibitionPhotos[exhibitionId]) {
      json.exhibitionPhotos[exhibitionId] = json.exhibitionPhotos[exhibitionId].filter(p => p !== photoPath);
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error deleting exhibition photo:', e.message);
    res.status(500).json({ error: 'Failed to delete exhibition photo' });
  }
});

// Reorder project photos
app.post('/api/reorder-project-photos', (req, res) => {
  const { projectId, photos } = req.body;
  if (!projectId || !Array.isArray(photos)) return res.status(400).json({ error: 'Missing or invalid fields' });
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (!json.projectPhotos) json.projectPhotos = {};
    json.projectPhotos[projectId] = photos;
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error reordering photos:', e.message);
    res.status(500).json({ error: 'Failed to reorder photos' });
  }
});

// Reorder exhibition photos
app.post('/api/reorder-exhibition-photos', (req, res) => {
  const { exhibitionId, photos } = req.body;
  if (!exhibitionId || !Array.isArray(photos)) return res.status(400).json({ error: 'Missing or invalid fields' });
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const json = JSON.parse(raw);
    if (!json.exhibitionPhotos) json.exhibitionPhotos = {};
    json.exhibitionPhotos[exhibitionId] = photos;
    fs.writeFileSync(DATA_FILE, JSON.stringify(json, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (e) {
    console.error('Error reordering exhibition photos:', e.message);
    res.status(500).json({ error: 'Failed to reorder exhibition photos' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Admin server running on http://localhost:' + PORT));
