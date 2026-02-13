const express = require('express');
const { getThemeSettings } = require('../controllers/themeSettingsController');

const router = express.Router();

router.get('/', getThemeSettings);

module.exports = router;
