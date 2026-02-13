const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const ownerSettingsController = require('../controllers/ownerSettingsController');
const ownerUserController = require('../controllers/ownerUserController');

const router = express.Router();
router.use(protectUser);

router.get('/settings', ownerSettingsController.getOwnerSettings);

router.use(requireRole('owner'));

router.get('/ping', (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      ok: false,
      message: 'Not authorized',
    });
  }
  res.json({
    ok: true,
    whoami: req.user.email,
    roles: req.user.roles,
    message: 'Owner-only endpoint is alive',
  });
});

router.get('/secret', (req, res) => {
  res.json({ secret: 'dYs? only owners can see this', time: new Date().toISOString() });
});

router.put('/settings', ownerSettingsController.updateOwnerSettings);

router.get('/users', ownerUserController.listStaff);
router.patch('/users/:id/roles', ownerUserController.updateUserRoles);

module.exports = router;
