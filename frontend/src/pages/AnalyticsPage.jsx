import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useUser } from "../context/UserContext";
import { fetchInventoryAnalytics, fetchOrderAnalytics, fetchQuoteAnalytics } from "../services/statsService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

export default function AnalyticsPage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const [orderStats, setOrderStats] = useState(null);
  const [quoteStats, setQuoteStats] = useState(null);
  const [inventoryStats, setInventoryStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const isOwner = lowerRoles.includes("owner");

  const DashboardSidebar = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roles.join(", ") || "user"}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() => logout()?.finally(() => navigate("/"))}
    />
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const [orders, quotes, inventory] = await Promise.all([
          fetchOrderAnalytics(),
          fetchQuoteAnalytics(),
          fetchInventoryAnalytics(),
        ]);
        if (!cancelled) {
          setOrderStats(orders);
          setQuoteStats(quotes);
          setInventoryStats(inventory);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Unable to load analytics.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const committedOrderSummary = useMemo(() => {
    if (!orderStats?.committed) return null;
    return `${orderStats.committed.count || 0} orders · ${Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(orderStats.committed.total || 0)}`;
  }, [orderStats]);

  return (
    <MainLayout SidebarComponent={DashboardSidebar}>
      <div className="dashboard-header">
        <h1>Analytics</h1>
        <p className="muted">Deep dive into orders, quotes, and inventory.</p>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading && !error && <p className="muted">Loading analytics…</p>}
      {!loading && (
        <section className="dashboard-grid">
          <div className="panel">
            <h3 style={{ margin: 0 }}>Committed Orders</h3>
            <p className="muted" style={{ margin: "0.25rem 0" }}>
              {committedOrderSummary || "No committed data yet."}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Status breakdown:
            </p>
            <ul style={{ margin: 0, paddingLeft: "1rem" }}>
              {orderStats?.byStatus &&
                Object.entries(orderStats.byStatus).map(([status, values]) => (
                  <li key={status}>
                    {status}: {values.count || 0} · {Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(values.total || 0)}
                  </li>
                ))}
            </ul>
          </div>
          <div className="panel">
            <h3 style={{ margin: 0 }}>Quotes</h3>
            <p className="muted" style={{ margin: "0.35rem 0" }}>
              Total: {quoteStats?.byStatus && Object.values(quoteStats.byStatus).reduce((sum, v) => sum + (v.count || 0), 0)} quotes
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Timeline entries: {quoteStats?.timeline?.length || 0}
            </p>
          </div>
          <div className="panel">
            <h3 style={{ margin: 0 }}>Inventory</h3>
            <p className="muted" style={{ margin: "0.35rem 0" }}>
              Total items: {inventoryStats?.totalItems ?? "—"}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Total quantity: {inventoryStats?.totalQuantity ?? "—"}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Low stock: {inventoryStats?.lowStockCount ?? "—"}
            </p>
          </div>
        </section>
      )}
    </MainLayout>
  );
}


