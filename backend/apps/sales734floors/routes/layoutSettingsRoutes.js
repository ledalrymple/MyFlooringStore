const express = require('express');
const { getLayout, updateLayout } = require('../controllers/layoutSettingsController');
const userProtect = require('../middleware/userProtect'); // Updated import
const { requireRole } = require('../middleware/authz');

const router = express.Router();

router.get('/', (req, res, next) => {
  req.params.pageId = 'dashboard';
  return getLayout(req, res, next);
});

router.get('/dashboard', (req, res, next) => {
  req.params.pageId = 'dashboard';
  return getLayout(req, res, next);
});

router.get('/:pageId', getLayout);

router.put('/:pageId', userProtect, requireRole('owner', 'admin'), updateLayout);

module.exports = router;
