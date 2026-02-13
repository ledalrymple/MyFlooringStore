import { useEffect, useMemo, useState } from "react";
import { useUser } from "../context/UserContext";
import axios from '../services/axiosInstance';

const DEFAULT_LAYOUTS = {
  ownerDashboard: {
    columns: 2,
    widgets: [
      { id: 'stats', visible: true, order: 0 },
      { id: 'peopleAccess', visible: true, order: 1 },
      { id: 'businessSettings', visible: true, order: 2 },
      { id: 'customers', visible: true, order: 3 },
    ],
  },
};

export function usePageLayout(pageId) {
  const { user } = useUser() || {};
  const userRoles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user?.roles]);
  const roleKey = userRoles.join(",");
  const [layout, setLayout] = useState(DEFAULT_LAYOUTS[pageId]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [source, setSource] = useState('default');

  useEffect(() => {
    async function fetchLayout() {
      try {
        const role = userRoles[0] || 'owner';
        const { data } = await axios.get(`/api/layouts/${pageId}?role=${role}`);
        setLayout(data.layout);
        setSource(data.source);
        setError(null);
      } catch (err) {
        if (err.response && err.response.status === 404) {
          console.warn('Layout not found, using default');
          setLayout(DEFAULT_LAYOUTS[pageId]);
          setSource('default');
          setError(null);
        } else {
          console.error('Error fetching layout:', err);
          setError(err);
        }
      } finally {
        setLoading(false);
      }
    }

    if (pageId) fetchLayout();
  }, [pageId, roleKey]);

  const toggleWidgetVisibility = (widgetId) => {
    setLayout((prevLayout) => {
      const updatedWidgets = prevLayout.widgets.map((widget) =>
        widget.id === widgetId ? { ...widget, visible: !widget.visible } : widget
      );
      return { ...prevLayout, widgets: updatedWidgets };
    });
  };

  const saveLayout = async () => {
    try {
      const role = userRoles[0] || 'owner';
      const { data } = await axios.put(`/api/layouts/${pageId}`, {
        scope: 'role',
        role,
        config: layout,
      });
      setLayout(data.layout.config);
      setSource('role');
      setError(null);
    } catch (err) {
      console.error('Error saving layout:', err);
      setError(err);
    }
  };

  return { layout, loading, error, source, toggleWidgetVisibility, saveLayout };
}
