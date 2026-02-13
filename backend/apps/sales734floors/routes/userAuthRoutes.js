const express = require('express');
const { registerUser, loginUser, getMe, updateMe, logoutUser } = require('../controllers/userAuthController');
const userProtect = require('../middleware/userProtect');

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/me', userProtect, getMe);
router.put('/me', userProtect, updateMe);
router.post('/logout', logoutUser);

module.exports = router;
