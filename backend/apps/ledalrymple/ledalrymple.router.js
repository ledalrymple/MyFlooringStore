const express = require('express');
const { getLedalrympleConnection } = require('./utils/db');
const authRoutes = require('./routes/auth');
const householdRoutes = require('./routes/household');
const usersRoutes = require('./routes/users');
const eventsRoutes = require('./routes/events');
const groceryRoutes = require('./routes/grocery');
const todosRoutes = require('./routes/todos');
const notesRoutes = require('./routes/notes');
const themesRoutes = require('./routes/themes');

const router = express.Router();

// Ensure connection is initialized
getLedalrympleConnection();

router.get('/health', (req, res) => {
  res.json({ ok: true, app: 'ledalrymple' });
});

router.use('/auth', authRoutes);
router.use('/household', householdRoutes);
router.use('/users', usersRoutes);
router.use('/events', eventsRoutes);
router.use('/grocery', groceryRoutes);
router.use('/todos', todosRoutes);
router.use('/notes', notesRoutes);
router.use('/themes', themesRoutes);

router.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

module.exports = router;
