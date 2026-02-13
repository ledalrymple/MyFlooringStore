const express = require('express');
const { registerWarUser, loginWarUser, logoutWarUser, getWarMe } = require('../controllers/warAuthController');
const { protectWarUser } = require('../middleware/warProtectMiddleware');

const router = express.Router();

router.post('/register', registerWarUser);
router.post('/login', loginWarUser);
router.post('/logout', logoutWarUser);
router.get('/me', protectWarUser, getWarMe);

module.exports = router;
