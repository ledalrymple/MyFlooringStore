const path = require('path');
const fs = require('fs');
const express = require('express');

const normalizeHost = host => {
  if (!host || typeof host !== 'string') return '';
  const value = host.trim().toLowerCase();
  return value.replace(/:\d+$/, '');
};

const resolveHost = req => {
  const forwarded = req.headers?.['x-forwarded-host'];
  if (forwarded && typeof forwarded === 'string') {
    const first = forwarded.split(',')[0];
    return normalizeHost(first);
  }
  return normalizeHost(req.headers?.host || req.hostname);
};

const staticCacheHeaders = (res, filePath) => {
  if (filePath && filePath.toLowerCase().endsWith('.html')) {
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=604800');
  }
};

module.exports = function hostRouter() {
  return (req, res, next) => {
    if (req.path && req.path.startsWith('/api')) return next();

    const host = resolveHost(req);
    req.resolvedHost = host;

    if (host === 'www.ledalrymple.com' || host === 'ledalrymple.com') {
      return next();
    }

    if (!host) return next();

    const repoRoot = path.resolve(__dirname, '..');
    const isFighterClanHost = host === 'www.fighter-clan.com' || host === 'fighter-clan.com';
    const fighterClanDist = path.join(repoRoot, 'sites', 'www.fighter-clan.com', 'dist');
    const sitePublicDir = path.join(repoRoot, 'sites', host, 'public');
    const altHost = host.startsWith('www.') ? host.slice(4) : '';
    const altPublicDir = altHost ? path.join(repoRoot, 'sites', altHost, 'public') : '';

    if (isFighterClanHost && req.path && req.path.startsWith('/login')) {
      if (fs.existsSync(sitePublicDir)) {
        const publicStatic = express.static(sitePublicDir, {
          index: 'index.html',
          setHeaders: staticCacheHeaders,
        });
        return publicStatic(req, res, next);
      }
    }

    if (isFighterClanHost && fs.existsSync(fighterClanDist)) {
      const indexPath = path.join(fighterClanDist, 'index.html');
      const reqPath = req.path === '/' ? '' : req.path.replace(/^\/+/, '');
      const fullPath = path.join(fighterClanDist, reqPath);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const distStatic = express.static(fighterClanDist, {
          index: 'index.html',
          setHeaders: staticCacheHeaders,
        });
        return distStatic(req, res, next);
      }
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-store');
        return res.sendFile(indexPath);
      }
    }

    if (!fs.existsSync(sitePublicDir) && (!altPublicDir || !fs.existsSync(altPublicDir))) {
      return next();
    }

    const staticMw = express.static(sitePublicDir, {
      index: 'index.html',
      setHeaders: staticCacheHeaders,
    });
    if (fs.existsSync(sitePublicDir)) return staticMw(req, res, next);
    const altStaticMw = express.static(altPublicDir, {
      index: 'index.html',
      setHeaders: staticCacheHeaders,
    });
    return altStaticMw(req, res, next);
  };
};

module.exports.resolveHost = resolveHost;
