const express = require('express');

const adminRoutes = require('./routes/adminRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const userAuthRoutes = require('./routes/userAuthRoutes');
const customerAuthRoutes = require('./routes/customerAuthRoutes');
const userRoutes = require('./routes/userRoutes');
const customerRoutes = require('./routes/customerRoutes');
const layoutSettingsRoutes = require('./routes/layoutSettingsRoutes');
const themeRoutes = require('./routes/themeRoutes');
const todoRoutes = require('./routes/todoRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const noteRoutes = require('./routes/noteRoutes');
const pageNoteRoutes = require('./routes/pageNoteRoutes');
const vendorRoutes = require('./routes/vendorRoutes');
const purchaseOrderRoutes = require('./routes/purchaseOrderRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const roomMeasurementRoutes = require('./routes/roomMeasurementRoutes');
const statsRoutes = require('./routes/statsRoutes');
const diagRoutes = require('./routes/diagRoutes');

const router = express.Router();

router.use('/admin', adminRoutes);
router.use('/owner', ownerRoutes);
router.use('/users/auth', userAuthRoutes);
router.use('/customers/auth', customerAuthRoutes);
router.use('/users', userRoutes);
router.use('/customers', customerRoutes);
router.use('/layouts', layoutSettingsRoutes);
router.use('/theme', themeRoutes);
router.use('/todos', todoRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/notes', noteRoutes);
router.use('/page-notes', pageNoteRoutes);
router.use('/vendors', vendorRoutes);
router.use('/purchase-orders', purchaseOrderRoutes);
router.use('/categories', categoryRoutes);
router.use('/measurements', roomMeasurementRoutes);
router.use('/stats', statsRoutes);
router.use('/diag', diagRoutes);

module.exports = router;
