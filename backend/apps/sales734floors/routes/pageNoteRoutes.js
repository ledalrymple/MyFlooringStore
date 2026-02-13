const express = require('express');
const router = express.Router();

const {
  listPageNotes,
  getPageNotesSummary,
  createPageNote,
  updatePageNote,
  deletePageNote,
} = require('../controllers/pageNoteController');
const userProtect = require('../middleware/userProtect');

router.use(userProtect);

router.get('/', listPageNotes);
router.get('/summary', getPageNotesSummary);
router.post('/', createPageNote);
router.patch('/:id', updatePageNote);
router.delete('/:id', deletePageNote);

module.exports = router;
