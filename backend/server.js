// ================================================
// SERVER.JS - Backend + Vite Frontend
// ================================================

const path = require('path');
const express = require('express');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { connectDB } = require('./config/db');
const hostRouter = require('./hostRouter');
const crycommanderRoutes = require('./apps/crycommander/crycommander.router');
const { resolveHost } = require('./hostRouter');
const warCommanderHostRoutes = require('./apps/fighter-clan/warCommanderHostRoutes');
const fighterClanRouter = require('./apps/fighter-clan/fighter-clan.router');
const ledalrympleRouter = require('./apps/ledalrymple/ledalrymple.router');
const sales734floorsRouter = require('./apps/sales734floors/sales734floors.router');

// Routes & middleware
const { startUpgradeReminderWorker } = require('./apps/fighter-clan/workers/upgradeReminderWorker');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy headers (needed when behind IIS / ARR or Nginx)
app.set('trust proxy', true);

// Body and cookies
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
const allowedOrigins = [
  process.env.CORS_ORIGIN,
  process.env.LEDAL_APP_ORIGIN,
  'https://sales.734floors.com',
  'https://www.734floors.com',
  'https://www.fighter-clan.com',
].filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

const isCryCommanderHost = req => {
  const host = resolveHost(req);
  if (!host) return false;
  if (host === 'crycommander.com' || host === 'www.crycommander.com') return true;
  return host.startsWith('www.') && host.slice(4) === 'crycommander.com';
};

app.use((req, res, next) => {
  if (!isCryCommanderHost(req)) return next();
  return crycommanderRoutes(req, res, next);
});

const isFighterClanHost = req => {
  const host = resolveHost(req);
  if (!host) return false;
  if (host === 'fighter-clan.com' || host === 'www.fighter-clan.com') return true;
  return host.startsWith('www.') && host.slice(4) === 'fighter-clan.com';
};

const isSalesHost = req => {
  const host = resolveHost(req);
  if (!host) return false;
  if (host === 'sales.734floors.com') return true;
  return host.startsWith('www.') && host.slice(4) === 'sales.734floors.com';
};

app.use((req, res, next) => {
  if (!isFighterClanHost(req)) return next();
  if (req.path && req.path.startsWith('/api/')) return next();
  return warCommanderHostRoutes(req, res, next);
});

// Shared assets (global, not host-specific)
const SHARED_ASSETS_DIR = path.resolve(__dirname, '..', 'sites', '_shared', 'assets');
const staticCacheHeaders = (res, filePath) => {
  if (filePath && filePath.toLowerCase().endsWith('.html')) {
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=604800');
  }
};
app.use('/_shared', express.static(SHARED_ASSETS_DIR, { setHeaders: staticCacheHeaders }));

// Ledalrymple SPA static (host-specific)
const LEDALRYMPLE_DIST = path.join(__dirname, 'apps', 'ledalrymple', 'frontend', 'dist');
const LEDALRYMPLE_INDEX = path.join(LEDALRYMPLE_DIST, 'index.html');
const ledalrympleStatic = express.static(LEDALRYMPLE_DIST, { setHeaders: staticCacheHeaders });
app.use((req, res, next) => {
  const host = resolveHost(req);
  if (req.path && req.path.startsWith('/api')) return next();
  if (host === 'www.ledalrymple.com' || host === 'ledalrymple.com') {
    return ledalrympleStatic(req, res, next);
  }
  return next();
});

// Hostname routing scaffold (no-op for now)
app.use(hostRouter());

// Simple request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Sales host legacy war-commander redirect
app.use((req, res, next) => {
  if (!isSalesHost(req)) return next();
  if (req.path && req.path.startsWith('/dashboard/war-commander')) {
    return res.redirect(302, 'https://www.fighter-clan.com/');
  }
  return next();
});

// Frontend static
const FRONTEND_DIR = path.join(
  __dirname,
  'apps',
  'sales734floors',
  'frontend',
  'dist'
);
const INDEX_HTML = path.join(FRONTEND_DIR, 'index.html');
app.use(express.static(FRONTEND_DIR, { setHeaders: staticCacheHeaders }));

// Serve index with no-store to avoid stale bundles in browsers
const serveIndex = (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(INDEX_HTML);
};
app.get('/', serveIndex);

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Host-based API router for ledalrymple.com
app.use('/api', (req, res, next) => {
  const host = resolveHost(req);
  if (host === 'www.ledalrymple.com' || host === 'ledalrymple.com') {
    return ledalrympleRouter(req, res, next);
  }
  return next();
});

// Host-based API router for fighter-clan.com
app.use('/api', (req, res, next) => {
  if (isFighterClanHost(req)) {
    return fighterClanRouter(req, res, next);
  }
  return next();
});

// Host-based API router for sales.734floors.com
app.use('/api', (req, res, next) => {
  if (isSalesHost(req)) {
    return sales734floorsRouter(req, res, next);
  }
  return res.status(404).json({ error: 'Not found' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Ledalrymple SPA fallback (host-specific)
app.get(/^(?!\/api\/).*/, (req, res, next) => {
  const host = resolveHost(req);
  if (host === 'www.ledalrymple.com' || host === 'ledalrymple.com') {
    res.set('Cache-Control', 'no-store');
    return res.sendFile(LEDALRYMPLE_INDEX);
  }
  return next();
});

// SPA fallback
app.get(/^(?!\/api\/).*/, serveIndex);

// JSON parse error handler (fighter-clan only)
app.use((err, req, res, next) => {
  if (isFighterClanHost(req) && err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON body',
      path: req.path,
      contentType: req.headers['content-type'] || '',
    });
  }
  return next(err);
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: err?.message || 'Server error' });
});

// Connect DB and start server
connectDB(process.env.MONGO_URI)
  .then(() => {
    startUpgradeReminderWorker();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Serving static frontend from: ${FRONTEND_DIR}`);
    });
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  });
