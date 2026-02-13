const Role = require('../models/Role');

let rolesCache = new Map();
let lastLoad = 0;

async function loadRolesIfNeeded() {
  const now = Date.now();
  if (now - lastLoad < 10_000 && rolesCache.size) return;
  const roles = await Role.find().lean();
  rolesCache = new Map(roles.map(r => [r.name, new Set(r.permissions || [])]));
  lastLoad = now;
}

function gatherPermissionsFromRoles(userRoles) {
  const perms = new Set();
  for (const r of userRoles || []) {
    const rolePerms = rolesCache.get(r);
    if (rolePerms) for (const p of rolePerms) perms.add(p);
  }
  return perms;
}

function requireRole(...roleNames) {
  return async (req, res, next) => {
    try {
      await loadRolesIfNeeded();
      const roles = req.user?.roles || [];

      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      // Owner is always allowed
      if (roles.includes('owner')) return next();

      // Support one or many allowed roles
      const allowed = roleNames.length ? roleNames : [];
      if (allowed.some((name) => roles.includes(name))) return next();

      return res.status(403).json({
        error: 'Forbidden: missing role',
        roles,
        required: allowed,
      });
    } catch (e) {
      next(e);
    }
  };
}

function requirePermission(permissionKey) {
  return async (req, res, next) => {
    try {
      await loadRolesIfNeeded();
      const perms = gatherPermissionsFromRoles(req.user?.roles || []);
      if (perms.has('*') || perms.has(permissionKey)) return next();
      return res.status(403).json({ error: 'Forbidden: missing permission ' + permissionKey });
    } catch (e) { next(e); }
  };
}

module.exports = { requireRole, requirePermission };
