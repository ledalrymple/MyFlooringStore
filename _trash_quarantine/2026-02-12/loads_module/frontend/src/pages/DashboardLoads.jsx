import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import { useUser } from "../context/UserContext";
import * as lotsService from "../services/lotsService";
import * as vendorService from "../services/vendorService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

const EMPTY_LOAD = {
  name: "",
  supplier: "",
  purchaseDate: "",
  receivedDate: "",
  totalSqFt: "",
  costPerSqFt: "",
  status: "active",
};

const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "$0.00";
  return `$${number.toFixed(2)}`;
};

const formatDate = (value) => {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString();
};

const formatDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const getStatusClass = (status) => {
  switch (status) {
    case "archived":
      return "inventory-status inventory-status--archived";
    case "sold_out":
      return "inventory-status inventory-status--inactive";
    default:
      return "inventory-status inventory-status--active";
  }
};

const SORT_OPTIONS = [
  { label: "Name (A-Z)", value: "name" },
  { label: "Newest", value: "newest" },
  { label: "Status", value: "status" },
  { label: "Sq Ft (High)", value: "sqft" },
];

export default function DashboardLoads() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const name = user?.name || user?.email || "User";
  const email = user?.email || "";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const lowerRoles = roles.map(normalizeRoleEntry).filter(Boolean);
  const roleLabel = roles.length ? roles.join(", ") : "Staff";
  const canManageLoads = lowerRoles.includes("owner") || lowerRoles.includes("admin");

  const [loads, setLoads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("newest");
  const [vendors, setVendors] = useState([]);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formState, setFormState] = useState(EMPTY_LOAD);
  const [editingLoadId, setEditingLoadId] = useState(null);

  const loadLoads = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await lotsService.fetchLoads();
      setLoads(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Unable to load loads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoads();
  }, []);

  const filteredLoads = useMemo(() => {
    const term = (search || "").trim().toLowerCase();
    if (!term) return loads;
    return loads.filter((load) => {
      const haystack = `${load.name || ""} ${load.supplier || ""} ${load.status || ""}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [loads, search]);

  const sortedLoads = useMemo(() => {
    const list = [...filteredLoads];
    list.sort((a, b) => {
      switch (sortKey) {
        case "name":
          return (a.name || "").toString().localeCompare((b.name || "").toString());
        case "status":
          return (a.status || "").toString().localeCompare((b.status || "").toString());
        case "sqft": {
          const aSq = Number(a.totalSqFt) || 0;
          const bSq = Number(b.totalSqFt) || 0;
          return bSq - aSq;
        }
        case "newest":
        default: {
          const aDate = new Date(a.createdAt || a.purchaseDate || 0).getTime();
          const bDate = new Date(b.createdAt || b.purchaseDate || 0).getTime();
          return bDate - aDate;
        }
      }
    });
    return list;
  }, [filteredLoads, sortKey]);

  const loadVendorOptions = async () => {
    setVendorLoading(true);
    try {
      const data = await vendorService.fetchVendors();
      setVendors(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load vendors", err);
    } finally {
      setVendorLoading(false);
    }
  };

  useEffect(() => {
    loadVendorOptions();
  }, []);

  const openForm = () => {
    setError("");
    setFeedback("");
    setFormState(EMPTY_LOAD);
    setEditingLoadId(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setFormState(EMPTY_LOAD);
    setEditingLoadId(null);
  };

  const startEdit = (load) => {
    setError("");
    setFeedback("");
    setEditingLoadId(load._id);
    setFormState({
      name: load.name || "",
      supplier: load.supplier || "",
      purchaseDate: formatDateInput(load.purchaseDate),
      receivedDate: formatDateInput(load.receivedDate),
      totalSqFt: load.totalSqFt?.toString() || "",
      costPerSqFt: load.costPerSqFt?.toString() || "",
      status: load.status || "active",
    });
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    const nameValue = formState.name.trim();
    if (!nameValue) {
      setError("Load name is required");
      return;
    }

    const totalSqFt = Number(formState.totalSqFt);
    if (!Number.isFinite(totalSqFt) || totalSqFt < 0) {
      setError("Total sq ft must be a number >= 0");
      return;
    }

    const costPerSqFt = Number(formState.costPerSqFt);
    if (!Number.isFinite(costPerSqFt) || costPerSqFt < 0) {
      setError("Cost per sq ft must be a number >= 0");
      return;
    }

    const payload = {
      name: nameValue,
      supplier: formState.supplier.trim(),
      totalSqFt,
      costPerSqFt,
      status: formState.status || "active",
    };

    if (formState.purchaseDate) {
      payload.purchaseDate = formState.purchaseDate;
    }
    if (formState.receivedDate) {
      payload.receivedDate = formState.receivedDate;
    }

    try {
      if (editingLoadId) {
        await lotsService.updateLoad(editingLoadId, payload);
        setFeedback("Load updated");
      } else {
        await lotsService.createLoad(payload);
        setFeedback("Load created");
      }
      closeForm();
      loadLoads();
    } catch (err) {
      setError(
        err?.message || (editingLoadId ? "Unable to update load" : "Unable to create load")
      );
    }
  };

  const handleDeleteLoad = async (loadId) => {
    if (!window.confirm("Delete this load?")) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      await lotsService.deleteLoad(loadId);
      setFeedback("Load deleted");
      loadLoads();
    } catch (err) {
      setError(err?.message || "Unable to delete load");
    }
  };

  const SidebarComponent = () => (
    <Sidebar
      name={name}
      email={email}
      roleLabel={roleLabel}
      links={buildDashboardSidebarLinks(path, lowerRoles)}
      onNavigate={(href) => navigate(href)}
      onLogout={() =>
        logout?.().finally(() => {
          navigate("/login", { replace: true });
        })
      }
    />
  );

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
        <div className="dashboard-header">
          <h1>LVP Loads (Marketplace)</h1>
          <p className="muted">Track bulk loads, variants, and sales performance.</p>
        </div>

        {error && (
          <p className="muted" style={{ color: "#f87171" }}>
            {error}
          </p>
        )}
        {feedback && !error && (
          <p className="muted" style={{ color: "#4ade80" }}>
            {feedback}
          </p>
        )}

        <section className="dashboard-grid page-grid--single">
          <div className="panel panel--full-width">
            <DashboardToolbar
              controls={
                <>
                  <button
                    type="button"
                    className="btn admin-back-btn admin-cta--small toolbar-action"
                    onClick={() => navigate(-1)}
                    title="Back"
                    aria-label="Go back"
                >
                    <span aria-hidden="true">{"\u21A9"}</span>
                    <span>Back</span>
                  </button>
                <input
                  className="list-filter"
                  type="text"
                  placeholder="Search loads..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </>
            }
            actions={
              <>
                {canManageLoads && (
                    <button
                      type="button"
                      className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                      onClick={openForm}
                      aria-label="Add load"
                      title="Add load"
                    >
                      <span aria-hidden="true">+</span>
                      <span>Load</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                    onClick={loadLoads}
                    aria-label="Refresh loads"
                    title="Refresh loads"
                  >
                    <span aria-hidden="true">
                      <svg
                        viewBox="0 0 20 20"
                        width="12"
                        height="12"
                        fill="currentColor"
                        style={{ display: "block" }}
                      >
                        <path d="M10 3a7 7 0 1 1-6.32 4H2.5a.75.75 0 0 1 0-1.5h3.25a.75.75 0 0 1 .75.75V8.5a.75.75 0 0 1-1.5 0V7.5A5.5 5.5 0 1 0 10 4.5a.75.75 0 0 1 0-1.5z" />
                      </svg>
                    </span>
                    <span>Refresh</span>
                  </button>
              </>
            }
            />

            <div className="panel-toolbar-subline">
              <select
                className="list-select"
                aria-label="Loads sort"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value)}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    Sort by {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="panel-body panel-body--scroll">
              {loading && <p className="muted">Loading loads.</p>}
            {!loading && !sortedLoads.length && (
              <p className="muted">
                {search ? "No loads match your search." : "No loads yet."}
              </p>
            )}
            {!!sortedLoads.length && (
              <div className="inventory-list">
                {sortedLoads.map((load) => {
                    return (
                      <div key={load._id} className="inventory-row">
                        <div className="customer-main" style={{ minWidth: 0 }}>
                          <span className="customer-name">{load.name}</span>
                          <div className="inventory-row-meta">
                            {load.supplier && <span>{load.supplier}</span>}
                            <span>{formatDate(load.purchaseDate)}</span>
                            <span>{load.totalSqFt ?? 0} sq ft</span>
                            <span className={getStatusClass(load.status)}>
                              {load.status || "active"}
                            </span>
                          </div>
                        </div>
                        <div className="inventory-row-actions">
                          <button
                            type="button"
                            className="action-btn action-btn--small"
                            onClick={() => navigate(`/dashboard/loads/${load._id}`)}
                          >
                            View
                          </button>
                        {canManageLoads && (
                          <button
                            type="button"
                            className="action-btn action-btn--small"
                            onClick={() => startEdit(load)}
                          >
                            Edit
                          </button>
                        )}
                        {canManageLoads && (
                          <button
                            type="button"
                            className="action-btn action-btn--danger action-btn--small"
                            onClick={() => handleDeleteLoad(load._id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
        </div>
      </div>

      {showForm && (
        <div className="admin-popup admin-popup--lg admin-popup--visible" style={{ opacity: 1 }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <h4 style={{ margin: 0 }}>
                {editingLoadId ? "Edit load" : "Create load"}
              </h4>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeForm}
                aria-label="Close load form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form className="inventory-form admin-popup__form" onSubmit={handleSubmit}>
                <div className="inventory-form-grid">
                  <label>
                    <span>Name</span>
                    <input
                      type="text"
                      placeholder="Load name"
                      value={formState.name}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, name: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    <span>Supplier</span>
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      <select
                        className="list-select"
                        style={{ flex: 1, minWidth: 0 }}
                        value={formState.supplier}
                        onChange={(e) => {
                        const next = e.target.value;
                        if (next === "__add_vendor__") {
                          setFormState((prev) => ({ ...prev, supplier: "" }));
                          navigate("/dashboard/vendors");
                          return;
                        }
                        setFormState((prev) => ({ ...prev, supplier: next }));
                      }}
                    >
                      <option value="">
                        {vendorLoading ? "Loading vendors..." : "Select vendor"}
                      </option>
                      {vendors.map((vendor) => (
                        <option key={vendor._id} value={vendor.name || vendor.email || ""}>
                          {vendor.name || vendor.email || vendor.phone || "Vendor"}
                        </option>
                      ))}
                      {!vendors.some((vendor) => vendor.name === formState.supplier) &&
                        formState.supplier && (
                          <option value={formState.supplier}>{formState.supplier}</option>
                        )}
                      <option value="__add_vendor__">+ Add vendor...</option>
                    </select>
                    </div>
                  </label>
                  <label>
                    <span>Purchase date</span>
                    <input
                      type="date"
                      value={formState.purchaseDate}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, purchaseDate: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    <span>Received date</span>
                    <input
                      type="date"
                      value={formState.receivedDate}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, receivedDate: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    <span>Total sq ft</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="Total sq ft"
                      value={formState.totalSqFt}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, totalSqFt: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    <span>Cost per sq ft</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Cost per sq ft"
                      value={formState.costPerSqFt}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, costPerSqFt: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    <span>Status</span>
                    <select
                      className="list-select"
                      value={formState.status}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, status: e.target.value }))
                      }
                    >
                      <option value="active">Active</option>
                      <option value="sold_out">Sold out</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>
                <div className="admin-popup__footer">
                  <button className="btn auth-submit admin-submit-btn" type="submit">
                    {editingLoadId ? "Save changes" : "Create load"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}




