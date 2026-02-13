const LayoutSettings = require('../models/LayoutSettings');

async function getLayout(req, res) {
  try {
    const { pageId } = req.params;
    const { role } = req.query;

    let layout;
    let source = 'default';

    if (role) {
      layout = await LayoutSettings.findOne({ scope: 'role', role, pageId });
      source = 'role';
    }

    if (!layout) {
      layout = await LayoutSettings.findOne({ scope: 'global', pageId });
      source = 'global';
    }

    if (!layout && (pageId === 'ownerDashboard' || pageId === 'dashboard')) {
      layout = {
        config: {
          columns: 2,
          widgets: [
            { id: 'stats', visible: true, order: 0 },
            { id: 'peopleAccess', visible: true, order: 1 },
            { id: 'businessSettings', visible: true, order: 2 },
            { id: 'customers', visible: true, order: 3 },
          ],
        },
      };
      source = 'default';
    }

    if (!layout) {
      return res.status(404).json({ success: false, message: 'Layout not found', pageId });
    }

    res.json({ success: true, source, layout: layout.config || layout });
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('getLayout error:', error?.message || error);
    }
    res.status(500).json({ success: false, message: 'Could not load layout' });
  }
}

async function updateLayout(req, res) {
  try {
    const { scope, role, config } = req.body || {};
    const normalizedScope = scope === 'role' ? 'role' : 'global';
    const normalizedRole = normalizedScope === 'role' ? (role || null) : null;

    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      return res.status(400).json({ success: false, message: 'Invalid layout configuration' });
    }

    const pageId = req.params.pageId;

    const updatedLayout = await LayoutSettings.findOneAndUpdate(
      { scope: normalizedScope, role: normalizedRole, pageId },
      { config },
      { new: true, upsert: true }
    );

    res.json({ success: true, layout: updatedLayout });
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('updateLayout error:', error?.message || error);
    }
    res.status(500).json({ success: false, message: 'Could not update layout' });
  }
}

module.exports = { getLayout, updateLayout };
