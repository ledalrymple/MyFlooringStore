// frontend/src/pages/Dashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import { useUser } from "../context/UserContext";
import OwnerSettings from "./OwnerSettings";
import CompanySettings from "./CompanySettings";
import {
  fetchAdminStats,
  fetchInventoryAnalytics,
  fetchOrderAnalytics,
  fetchQuoteAnalytics,
} from "../services/statsService";
import ProfilePanel from "../components/ProfilePanel";
import AdminUsersPanel from "../components/AdminUsersPanel";
import AdminRolesPanel from "../components/AdminRolesPanel";
import AdminPermissionsPanel from "../components/AdminPermissionsPanel";
import AdminCustomersPanel from "../components/AdminCustomersPanel";
import "../styles/dashboard.css";
import { normalizeRoleEntry } from "../utils/dashboardSidebarLinks";

export default function Dashboard() {
  const { user, isAuthenticated = false } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const roles = user?.roles || [];

  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);

  const isOwner = lowerRoles.includes("owner");
  const isAdmin = lowerRoles.includes("admin");
  const isElevated = isAuthenticated && (isOwner || isAdmin);

  const isSettings = path.startsWith("/dashboard/settings");
  const isSettingsOrdersQuotes = path.startsWith(
    "/dashboard/settings/orders"
  );
  const isSettingsCompany = path.startsWith(
    "/dashboard/settings/company"
  );
  const isSettingsCustomers = path.startsWith(
    "/dashboard/settings/customers"
  );
  const isMessages = path.startsWith("/messages");
  const isProfile = path.startsWith("/profile");
  const isUsers = path.startsWith("/dashboard/users");
  const isRoles = path.startsWith("/dashboard/roles");
  const isPermissions = path.startsWith("/dashboard/permissions");
  const isCustomers = path.startsWith("/dashboard/customers");
  const isScheduler = path.startsWith("/dashboard/scheduler");

  const [stats, setStats] = useState({
    customers: null,
    orders: { totalCount: null, totalAmount: null },
    quotes: { totalCount: null, totalAmount: null },
    newCustomersLast30: null,
    customersTimeline: [],
    fetchedAt: null,
    source: null,
  });
  const [statsError, setStatsError] = useState("");
  const [statsLoading, setStatsLoading] = useState(false);
  const [orderStats, setOrderStats] = useState(null);
  const [quoteStats, setQuoteStats] = useState(null);
  const [inventoryStats, setInventoryStats] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");

  const [customerRange, setCustomerRange] = useState("month"); // future use
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const isHomeDashboard =
    !isSettings &&
    !isSettingsOrdersQuotes &&
    !isSettingsCompany &&
    !isSettingsCustomers &&
    !isUsers &&
    !isRoles &&
    !isPermissions &&
    !isCustomers &&
    !isScheduler &&
    !isProfile &&
    !isMessages;

  // Load stats for home dashboard (owner/admin only)
  useEffect(() => {
    if (!isHomeDashboard || !isElevated) return;
    let cancelled = false;

    const load = async () => {
      try {
        setStatsLoading(true);
        setStatsError("");
        const data = await fetchAdminStats();
        if (!cancelled && data) {
          setStats({
            customers: data.customers ?? null,
            orders:
              typeof data.orders === "number"
                ? { totalCount: data.orders, totalAmount: null }
                : data.orders || {
                    totalCount: null,
                    totalAmount: null,
                  },
            quotes:
              typeof data.quotes === "number"
                ? { totalCount: data.quotes, totalAmount: null }
                : data.quotes || {
                    totalCount: null,
                    totalAmount: null,
                  },
            newCustomersLast30: data.newCustomersLast30 ?? null,
            customersTimeline: data.customersTimeline || [],
            fetchedAt: data.fetchedAt || null,
            source: data.source || "api",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setStatsError(err?.message || "Could not load stats.");
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isHomeDashboard, isElevated]);

  useEffect(() => {
    if (!isHomeDashboard || !isElevated) return;
    let cancelled = false;

    const loadAnalytics = async () => {
      try {
        setAnalyticsLoading(true);
        setAnalyticsError("");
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
          setAnalyticsError(err?.message || "Unable to load analytics.");
        }
      } finally {
        if (!cancelled) {
          setAnalyticsLoading(false);
        }
      }
    };

    loadAnalytics();
    return () => {
      cancelled = true;
    };
  }, [isHomeDashboard, isElevated]);

  const formatCurrency = (value) => {
    if (value == null || Number.isNaN(Number(value))) return "—";
    return `$${Number(value).toFixed(2)}`;
  };
  const committedOrderSummary = useMemo(() => {
    if (!orderStats?.committed) return null;
    return `${orderStats.committed.count || 0} orders · ${formatCurrency(
      orderStats.committed.total || 0
    )}`;
  }, [orderStats]);

  const renderContent = () => {
    if (isSettingsOrdersQuotes) {
      return <Navigate to="/dashboard/settings/owner?tab=sales" replace />;
    }

    if (isSettingsCustomers) {
      return <Navigate to="/dashboard/settings/owner?tab=customers" replace />;
    }

    if (isSettingsCompany) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Company Settings</h1>
              <p className="muted">
                Manage company contact info displayed to staff and customers.
              </p>
            </div>
          </div>
          <section className="dashboard-grid page-grid--single">
            <CompanySettings />
          </section>
        </>
      );
    }

    if (isSettings) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>App Settings</h1>
              <p className="muted">
                Main settings area for the 734 Floors app.
              </p>
            </div>
          </div>
          <section className="dashboard-grid">
            <OwnerSettings isOwner={isOwner} onNavigate={(href) => navigate(href)} />
          </section>
        </>
      );
    }

    if (isUsers) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Users</h1>
              <p className="muted">
                Manage staff accounts and role assignments.
              </p>
            </div>
          </div>
          <section className="dashboard-grid">
            {isElevated ? (
              <AdminUsersPanel isElevated={isElevated} />
            ) : (
              <div className="panel">
                <h3>Access required</h3>
                <p style={{ margin: 0 }}>
                  Owner or admin role is needed to manage users.
                </p>
              </div>
            )}
          </section>
        </>
      );
    }

    if (isRoles) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Roles</h1>
              <p className="muted">Create roles and manage permissions.</p>
            </div>
          </div>
          <section className="dashboard-grid">
            {isOwner ? (
              <AdminRolesPanel isElevated={isOwner} />
            ) : (
              <div className="panel">
                <h3>Owner access required</h3>
                <p style={{ margin: 0 }}>
                  Only owners can manage roles.
                </p>
              </div>
            )}
          </section>
        </>
      );
    }

    if (isPermissions) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Permissions</h1>
              <p className="muted">Define and review permission keys.</p>
            </div>
          </div>
          <section className="dashboard-grid">
            {isOwner ? (
              <AdminPermissionsPanel isElevated={isOwner} />
            ) : (
              <div className="panel">
                <h3>Owner access required</h3>
                <p style={{ margin: 0 }}>
                  Only owners can manage permissions.
                </p>
              </div>
            )}
          </section>
        </>
      );
    }

    if (isCustomers) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Customers</h1>
              <p className="muted">
                Manage customer records and contact info.
              </p>
            </div>
          </div>
          <section className="dashboard-grid">
            {isElevated ? (
              <AdminCustomersPanel isElevated={isElevated} />
            ) : (
              <div className="panel">
                <h3>Access required</h3>
                <p style={{ margin: 0 }}>
                  Owner or admin role is needed to manage customers.
                </p>
              </div>
            )}
          </section>
        </>
      );
    }

    if (isProfile) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Profile</h1>
              <p className="muted">Update your account details.</p>
            </div>
          </div>
          <section className="dashboard-grid">
            <div className="panel">
              <ProfilePanel />
            </div>
            <div className="panel">
              <h3>Layout Settings</h3>
              <p>Manage your dashboard layout.</p>
              <a href="/edit-settings" className="edit-settings-link">
                Edit Page Layout
              </a>
            </div>
            <div className="panel">
              <h3>Additional Panel</h3>
              <p>Additional content.</p>
            </div>
          </section>
        </>
      );
    }


    if (isMessages) {
      return (
        <>
          <div className="dashboard-header">
            <div>
              <h1>Messages</h1>
              <p className="muted">Message center (coming soon).</p>
            </div>
          </div>
          <section className="dashboard-grid">
            <div className="panel">
              <h3>No messages yet</h3>
              <p style={{ margin: 0 }}>
                This area will show system and customer messages.
              </p>
            </div>
          </section>
        </>
      );
    }

    // Home dashboard (overview)
    return (
      <>
        <div className="dashboard-header">
          <div>
            <h1>Overview</h1>
            <p className="muted">High-level metrics and recent activity.</p>
          </div>
        </div>
        <section className="dashboard-stats">
          {statsLoading ? (
            <div className="stat-card">
              <div className="stat-value">Loading…</div>
              <div className="stat-label">
                Fetching latest stats
              </div>
            </div>
          ) : statsError ? (
            <div className="stat-card">
              <div
                className="stat-value"
                style={{ color: "#f87171" }}
              >
                Error
              </div>
              <div className="stat-label">{statsError}</div>
            </div>
          ) : (
            <>
              <div className="stat-card">
                <div className="stat-value">
                  {stats.customers ?? "—"}
                </div>
                <div className="stat-label">Total Customers</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {stats.orders?.totalCount ?? "—"}
                </div>
                <div className="stat-label">Total Orders</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {stats.quotes?.totalCount ?? "—"}
                </div>
                <div className="stat-label">Total Quotes</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {stats.newCustomersLast30 ?? "—"}
                </div>
                <div className="stat-label">
                  New Customers (last 30 days)
                </div>
              </div>
            </>
          )}
        </section>

        <section className="dashboard-grid">
          <div className="panel">
            <h3>Recent Activity</h3>
            <p style={{ margin: 0 }}>
              This area can show recent orders, quotes, or customer
              changes.
            </p>
          </div>
          <div className="panel">
            <h3>Customers Timeline</h3>
            <p style={{ margin: 0 }}>
              {stats.customersTimeline?.length
                ? "Timeline data loaded."
                : "No timeline data yet."}
            </p>
          </div>
        </section>
        <section className="dashboard-grid">
          {analyticsLoading && !analyticsError && (
            <div className="panel">
              <h3>Loading analytics…</h3>
              <p className="muted">Fetching orders, quotes, and inventory.</p>
            </div>
          )}
          {analyticsError && (
            <div className="panel">
              <h3>Analytics unavailable</h3>
              <p className="muted">{analyticsError}</p>
            </div>
          )}
          {!analyticsLoading && !analyticsError && (
            <>
              <div className="panel">
                <h3>Committed Orders</h3>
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
                        {status}: {values.count || 0} · {formatCurrency(values.total || 0)}
                      </li>
                    ))}
                </ul>
              </div>
              <div className="panel">
                <h3>Quotes</h3>
                <p className="muted" style={{ margin: "0.35rem 0" }}>
                  Total:{" "}
                  {quoteStats?.byStatus &&
                    Object.values(quoteStats.byStatus).reduce(
                      (sum, v) => sum + (v.count || 0),
                      0
                    )}{" "}
                  quotes
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  Timeline entries: {quoteStats?.timeline?.length || 0}
                </p>
              </div>
              <div className="panel">
                <h3>Inventory</h3>
                <p className="muted" style={{ margin: "0.35rem 0" }}>
                  Total items: {inventoryStats?.totalItems ?? "n/a"}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  Total quantity: {inventoryStats?.totalQuantity ?? "n/a"}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  Low stock: {inventoryStats?.lowStockCount ?? "n/a"}
                </p>
              </div>
            </>
          )}
        </section>
      </>
    );
  };

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
          {renderContent()}
        </div>
      </div>
    </>
  );
}



