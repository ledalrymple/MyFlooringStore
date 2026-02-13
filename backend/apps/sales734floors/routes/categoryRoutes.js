const express = require('express');
const { protectUser } = require('../middleware/userAuth');
const { requireRole } = require('../middleware/authz');
const {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');

const router = express.Router();

router.use(protectUser);
router.route('/').get(listCategories).post(requireRole('owner', 'admin'), createCategory);
router
  .route('/:id')
  .patch(requireRole('owner', 'admin'), updateCategory)
  .delete(requireRole('owner', 'admin'), deleteCategory);

module.exports = router;
