import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import DashboardToolbar from "../components/DashboardToolbar";
import PageEditorModal from "../components/admin/PageEditorModal";
import { useUser } from "../context/UserContext";
import * as vendorService from "../services/vendorService";
import { buildDashboardSidebarLinks, normalizeRoleEntry } from "../utils/dashboardSidebarLinks";
import "../styles/dashboard.css";

const FILTER_OPTIONS = [
  { label: "All vendors", value: "all" },
  { label: "Has contact info", value: "hasContact" },
  { label: "Has email", value: "hasEmail" },
  { label: "Has phone", value: "hasPhone" },
];

const SORT_OPTIONS = [
  { label: "Name (A-Z)", value: "name" },
  { label: "Newest", value: "newest" },
];

const EMPTY_FORM = {
  name: "",
  contact: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

export default function VendorsPage() {
  const { user, logout } = useUser() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("all");
  const [sortKey, setSortKey] = useState("name");
  const [showForm, setShowForm] = useState(false);
  const [showView, setShowView] = useState(false);
  const [viewVendor, setViewVendor] = useState(null);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [openingPoVendorId, setOpeningPoVendorId] = useState("");
  const [showPageEditor, setShowPageEditor] = useState(false);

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

  const loadVendors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await vendorService.fetchVendors();
      setVendors(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Unable to load vendors.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const applyFilter = useCallback(
    (items) => {
      if (!items.length || filterMode === "all") return items;
      return items.filter((vendor) => {
        if (filterMode === "hasContact") {
          return Boolean(vendor.contact || vendor.phone || vendor.email);
        }
        if (filterMode === "hasEmail") {
          return Boolean(vendor.email);
        }
        if (filterMode === "hasPhone") {
          return Boolean(vendor.phone);
        }
        return true;
      });
    },
    [filterMode]
  );

  const filteredVendors = useMemo(() => {
    const term = (search || "").trim().toLowerCase();
    if (!term && filterMode === "all") {
      return vendors;
    }
    const base = !term
      ? vendors
      : vendors.filter((vendor) => {
          const haystack = `${vendor.name || ""} ${vendor.contact || ""} ${vendor.email || ""} ${vendor.phone || ""}`.toLowerCase();
          return haystack.includes(term);
        });
    return applyFilter(base);
  }, [search, vendors, applyFilter]);

  const sortedVendors = useMemo(() => {
    const list = [...filteredVendors];
    list.sort((a, b) => {
      switch (sortKey) {
        case "newest": {
          const aDate = new Date(a.createdAt || 0).getTime();
          const bDate = new Date(b.createdAt || 0).getTime();
          return bDate - aDate;
        }
        case "name":
        default:
          return (a.name || a.email || a.phone || "")
            .toString()
            .localeCompare((b.name || b.email || b.phone || "").toString());
      }
    });
    return list;
  }, [filteredVendors, sortKey]);

  const handleSearchChange = (value) => {
    setSearch(value);
  };

  const handleFilterChange = (value) => {
    setFilterMode(value);
  };

  const handleSortChange = (value) => {
    setSortKey(value);
  };

  const openAddForm = () => {
    setFormState(EMPTY_FORM);
    setShowForm(true);
    setError("");
    setFeedback("");
    setEditingId(null);
  };

  const startEdit = (vendor) => {
    setEditingId(vendor._id);
    setFormState({
      name: vendor.name || "",
      contact: vendor.contact || "",
      phone: vendor.phone || "",
      email: vendor.email || "",
      address: vendor.address || "",
      notes: vendor.notes || "",
    });
    setShowForm(true);
    setError("");
    setFeedback("");
  };

  const closeForm = () => {
    setShowForm(false);
    setFormState(EMPTY_FORM);
    setEditingId(null);
  };

  const openView = (vendor) => {
    setViewVendor(vendor || null);
    setShowView(true);
  };

  const closeView = () => {
    setShowView(false);
    setViewVendor(null);
  };

  const handleInput = (field, value) => {
    setFormState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleRefresh = () => {
    setFeedback("");
    loadVendors();
  };

  const handleDelete = async (vendor) => {
    if (!window.confirm(`Delete ${vendor.name || vendor.email || vendor.phone || "this vendor"}?`)) {
      return;
    }
    setError("");
    setFeedback("");
    try {
      await vendorService.deleteVendor(vendor._id);
      setFeedback("Vendor removed");
      loadVendors();
    } catch (err) {
      setError(err?.message || "Unable to delete vendor");
    }
  };

  const handleViewPurchaseOrders = (vendor) => {
    if (!vendor?._id || openingPoVendorId) {
      return;
    }
    setOpeningPoVendorId(String(vendor._id));
    navigate(`/dashboard/purchase-orders?vendor=${vendor._id}`);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!formState.name.trim()) {
      setError("Vendor name is required");
      return;
    }

    const payload = {
      name: formState.name.trim(),
      contact: formState.contact.trim(),
      phone: formState.phone.trim(),
      email: formState.email.trim(),
      address: formState.address.trim(),
      notes: formState.notes.trim(),
    };

    setSubmitting(true);
    try {
      if (editingId) {
        await vendorService.updateVendor(editingId, payload);
        setFeedback("Vendor updated");
      } else {
        await vendorService.createVendor(payload);
        setFeedback("Vendor added");
      }
      closeForm();
      loadVendors();
    } catch (err) {
      setError(err?.message || "Unable to save vendor");
    } finally {
      setSubmitting(false);
    }
  };

  const noResults = !loading && !sortedVendors.length;

  return (
    <>
      <div className="page-shell">
        <div className="page-stack">
      <div className="dashboard-header">
        <h1>Vendors</h1>
        <p className="muted">Manage vendor records for purchasing.</p>
      </div>
      <section className="dashboard-grid">
        <div className="panel panel--full-width">
          <DashboardToolbar
            controls={
              <>
                <button
                  type="button"
                  className="btn admin-back-btn admin-cta--small toolbar-action"
                  onClick={() => navigate(-1)}
                  aria-label="Go back"
                  title="Back"
                >
                  <span aria-hidden="true">{"\u21A9"}</span>
                  <span>Back</span>
                </button>
                <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
                  
                </h3>
                <input
                  type="search"
                  className="list-filter"
                  placeholder="Search vendors"
                  aria-label="Search vendors"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                />
              </>
            }
            actions={
              <>
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={openAddForm}
                  aria-label="Add vendor"
                  title="Add vendor"
                >
                  <span aria-hidden="true">+</span>
                  <span>Vendor</span>
                </button>
                
                <button
                  type="button"
                  className="btn auth-submit admin-cta admin-cta--small toolbar-action"
                  onClick={handleRefresh}
                  aria-label="Refresh vendors"
                  title="Refresh"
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
              aria-label="Vendor filter"
              value={filterMode}
              onChange={(e) => handleFilterChange(e.target.value)}
            >
              {FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="list-select"
              aria-label="Vendor sort"
              value={sortKey}
              onChange={(e) => handleSortChange(e.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort by {option.label}
                </option>
              ))}
            </select>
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

          <div className="panel-body panel-body--scroll">
            {loading && (
              <p className="muted" style={{ marginTop: "0.5rem" }}>
                Loading vendors...
              </p>
            )}
            {noResults && !error && !loading && (
              <p className="muted" style={{ marginTop: "0.5rem" }}>
                {vendors.length ? "No vendors match the filters" : "No vendors yet"}
              </p>
            )}
            {!!sortedVendors.length && (
              <div className="table-shell">
                <div className="admin-list vendor-list">
                {sortedVendors.map((vendor) => {
                  const display =
                    vendor.name || vendor.email || vendor.phone || vendor._id;
                  const details = [
                    vendor.email,
                    vendor.phone,
                    vendor.contact,
                  ].filter(Boolean);
                  return (
                    <div key={vendor._id} className="customer-row vendor-row">
                      <div className="customer-main">
                        <span className="customer-name" title={display}>
                          {display}
                        </span>
                        <div className="customer-row-meta">
                          {details.map((detail, idx) => (
                            <span key={`${detail}-${idx}`}>
                              {idx > 0 ? `• ${detail}` : detail}
                            </span>
                          ))}
                          {vendor.notes && (
                            <span className="customer-email">
                              {details.length ? `• ${vendor.notes}` : vendor.notes}
                            </span>
                          )}
                        </div>
                      </div>
                                                                  <div className="vendor-actions">
                        <button
                          type="button"
                          className={`action-btn action-btn--small ${openingPoVendorId && openingPoVendorId !== String(vendor._id) ? "opacity-60" : ""}`.trim()}
                          onClick={() => handleViewPurchaseOrders(vendor)}
                          aria-label={`Purchase orders for ${display}`}
                          disabled={Boolean(openingPoVendorId)}
                        >
                          {openingPoVendorId === String(vendor._id) ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                              <span>Opening</span>
                            </span>
                          ) : (
                            "PO"
                          )}
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--small"
                          onClick={() => openView(vendor)}
                          aria-label={`View ${display}`}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--small"
                          onClick={() => startEdit(vendor)}
                          aria-label={`Edit ${display}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="action-btn action-btn--danger action-btn--small"
                          onClick={() => handleDelete(vendor)}
                          aria-label={`Delete ${display}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

        </div>
      </div>

      {showForm && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>
                  {editingId ? "Edit vendor" : "Add vendor"}
                </h4>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.78rem",
                    color: "hsl(var(--color-muted))",
                    whiteSpace: "nowrap",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showPageEditor}
                    onChange={(event) => setShowPageEditor(event.target.checked)}
                  />
                  <span>Page Editor</span>
                </label>
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeForm}
                aria-label="Close vendor form"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="vendor-form" className="admin-popup__form" onSubmit={handleSubmit}>
                <div className="inventory-form-grid">
                  <input
                    type="text"
                    placeholder="Vendor name"
                    value={formState.name}
                    onChange={(e) => handleInput("name", e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Contact"
                    value={formState.contact}
                    onChange={(e) => handleInput("contact", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Phone"
                    value={formState.phone}
                    onChange={(e) => handleInput("phone", e.target.value)}
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={formState.email}
                    onChange={(e) => handleInput("email", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Address"
                    value={formState.address}
                    onChange={(e) => handleInput("address", e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Notes"
                    value={formState.notes}
                    onChange={(e) => handleInput("notes", e.target.value)}
                  />
                </div>
              </form>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button type="submit" form="vendor-form" className="btn auth-submit admin-submit-btn" disabled={submitting}>
                {submitting ? "Saving..." : editingId ? "Save vendor" : "Add vendor"}
              </button>
              <button type="button" className="btn" onClick={closeForm}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {showView && viewVendor && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Vendor details</h4>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    fontSize: "0.78rem",
                    color: "hsl(var(--color-muted))",
                    whiteSpace: "nowrap",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showPageEditor}
                    onChange={(event) => setShowPageEditor(event.target.checked)}
                  />
                  <span>Page Editor</span>
                </label>
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeView}
                aria-label="Close vendor details"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="admin-popup__form">
                <label>
                  <span>Name</span>
                  <input type="text" value={viewVendor.name || ""} readOnly />
                </label>
                <label>
                  <span>Contact</span>
                  <input type="text" value={viewVendor.contact || ""} readOnly />
                </label>
                <label>
                  <span>Phone</span>
                  <input type="text" value={viewVendor.phone || ""} readOnly />
                </label>
                <label>
                  <span>Email</span>
                  <input type="text" value={viewVendor.email || ""} readOnly />
                </label>
                <label>
                  <span>Address</span>
                  <input type="text" value={viewVendor.address || ""} readOnly />
                </label>
                <label>
                  <span>Notes</span>
                  <textarea value={viewVendor.notes || ""} readOnly />
                </label>
              </div>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={closeView}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <PageEditorModal
        open={showPageEditor}
        onClose={() => setShowPageEditor(false)}
        defaultPageId="vendors"
      />
    </>
  );
}




