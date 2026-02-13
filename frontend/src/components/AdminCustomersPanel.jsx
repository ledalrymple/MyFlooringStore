import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import DashboardToolbar from "./DashboardToolbar";
import InternalNotesPanel from "./InternalNotesPanel";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import { PAGE_IDS } from "../pageEditor/pageIds";
import "../styles/index.css";

const CUSTOMER_SORT_OPTIONS = [
  { label: "Name (A-Z)", value: "name" },
  { label: "Email", value: "email" },
  { label: "Newest", value: "createdAt" },
];

export default function AdminCustomersPanel({ isElevated }) {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", address: "", notes: "", purposes: [] });
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showView, setShowView] = useState(false);
  const [viewCustomer, setViewCustomer] = useState(null);
  const [search, setSearch] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const addNameRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/customers");
      setCustomers(res.data || []);
    } catch {
      setError("Unable to load customers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm({ name: "", email: "", phone: "", address: "", notes: "", purposes: [] });
  };

  const togglePurpose = (value, checked) => {
    setForm((prev) => {
      const next = new Set(prev.purposes || []);
      if (checked) next.add(value);
      else next.delete(value);
      return { ...prev, purposes: Array.from(next) };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim() || undefined,
        address: form.address.trim(),
        notes: form.notes.trim(),
        purposes: form.purposes || [],
      };

      if (editingId) {
        await api.patch(`/api/admin/customers/${editingId}`, payload);
        setMessage("Customer updated.");
      } else {
        const fallbackPassword = form.phone?.trim() || "TempPass123!";
        await api.post("/api/admin/customers", { ...payload, password: fallbackPassword });
        setMessage("Customer created.");
      }

      closeForm();
      await load();
    } catch (err) {
      const msg = err?.message || (editingId ? "Failed to update customer." : "Failed to create customer.");
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (customer) => {
    setEditingId(customer._id);
    setForm({
      name: customer.name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      address: customer.address || "",
      notes: customer.notes || "",
      purposes: customer.purposes || [],
    });
    setShowForm(true);
  };

  const openView = (customer) => {
    setViewCustomer(customer || null);
    setShowView(true);
  };

  const closeView = () => {
    setShowView(false);
    setViewCustomer(null);
  };

  const deleteCustomer = async (customer) => {
    if (!window.confirm(`Delete customer ${customer.name || customer.email || customer.phone}? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await api.delete(`/api/admin/customers/${customer._id}`);
      setCustomers((prev) => prev.filter((c) => c._id !== customer._id));
      setMessage("Customer deleted.");
    } catch {
      setError("Failed to delete customer.");
      await load();
    }
  };

  useEffect(() => {
    if (showForm && addNameRef.current) {
      requestAnimationFrame(() => addNameRef.current?.focus());
    }
  }, [showForm]);

  const purposeOptions = useMemo(() => {
    const set = new Set();
    customers.forEach((customer) => {
      (customer.purposes || []).forEach((purpose) => {
        if (purpose) set.add(purpose);
      });
    });
    return Array.from(set).sort();
  }, [customers]);

  const cityOptions = useMemo(() => {
    const set = new Set();
    customers.forEach((customer) => {
      if (customer.city) set.add(customer.city);
    });
    return Array.from(set).sort();
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (purposeFilter) {
        const purposes = c.purposes || [];
        if (!purposes.includes(purposeFilter)) {
          return false;
        }
      }
      if (cityFilter) {
        if (!((c.city || "").toLowerCase().includes(cityFilter.trim().toLowerCase()))) {
          return false;
        }
      }
      if (!needle) return true;
      const haystack = [
        c.name,
        c.email,
        c.phone,
        c.address,
        c.notes,
        ...(c.purposes || []),
      ]
        .filter(Boolean)
        .map((value) => value.toString().toLowerCase());
      return haystack.some((value) => value.includes(needle));
    });
  }, [customers, search, purposeFilter, cityFilter]);

  const sortedCustomers = useMemo(() => {
    const list = [...filteredCustomers];
    list.sort((a, b) => {
      switch (sortKey) {
        case "email":
          return (a.email || "").localeCompare(b.email || "");
        case "createdAt":
          return (
            new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );
        case "name":
        default:
          return (a.name || "").localeCompare(b.name || "");
      }
    });
    return list;
  }, [filteredCustomers, sortKey]);

  if (!isElevated) {
    return (
      <div className="panel">
        <h3>Access Required</h3>
        <p style={{ margin: 0 }}>Owner or admin role is required to manage customers.</p>
      </div>
    );
  }

  return (
    <div
      className="panel panel--full-width"
      style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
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
              <span aria-hidden="true">↩</span>
              <span>Back</span>
            </button>
            <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
            
            </h3>
            <input
              type="search"
              className="list-filter"
              placeholder="Search customers"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={() => {
                if (showForm) {
                  closeForm();
                } else {
                  setEditingId(null);
                  setForm({ name: "", email: "", phone: "", address: "", notes: "", purposes: [] });
                  setShowForm(true);
                }
              }}
              aria-label={showForm ? "Close customer form" : "Add customer"}
              title={showForm ? "Close form" : "Add customer"}
            >
              <span aria-hidden="true">+</span>
              <span>{showForm ? "X" : "Customer"}</span>
            </button>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={load}
              aria-label="Refresh customers"
              title="Refresh customers"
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
          value={purposeFilter}
          onChange={(e) => setPurposeFilter(e.target.value)}
        >
          <option value="">All purposes</option>
          {purposeOptions.map((purpose) => (
            <option key={purpose} value={purpose}>
              {purpose}
            </option>
          ))}
        </select>
        <select
          className="list-select"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
        >
          <option value="">All cities</option>
          {cityOptions.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        <select
          className="list-select"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value)}
        >
          {CUSTOMER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              Sort by {option.label}
            </option>
          ))}
        </select>
      </div>
      {showForm && (
      <div className={`admin-popup ${showForm ? "admin-popup--visible" : "admin-popup--hidden"}`}>
        <div className="admin-popup__panel">
          <div className="admin-popup__header">
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
              <h4 style={{ margin: 0 }}>{editingId ? "Edit Customer" : "Add Customer"}</h4>
              <PopupHeaderEditorToggle pageId={PAGE_IDS.CUSTOMERS} />
            </div>
            <button
              type="button"
              className="btn admin-popup__close"
              onClick={() => setShowForm(false)}
              aria-label="Close add customer"
              title="Close"
            >
              <span aria-hidden="true">X</span>
            </button>
          </div>
          <div className="admin-popup__body">
            <form id="customer-form" className="auth-form admin-popup__form" onSubmit={handleSave}>
              <input
                type="text"
                className="form-input"
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />
              <input
                type="email"
                className="form-input"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              />
              <input
                type="text"
                className="form-input"
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
              <input
                type="text"
                className="form-input"
                placeholder="Address"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
              <textarea
                className="form-input"
                placeholder="Notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </form>
          </div>
          <div className="admin-popup__footer">
            <button
              className="btn auth-submit admin-submit-btn popup-action-btn"
              type="submit"
              form="customer-form"
              disabled={saving}
            >
              {saving ? "Saving..." : editingId ? "Update Customer" : "Save Customer"}
            </button>
          </div>
        </div>
      </div>
      )}
      {showView && viewCustomer && (
        <div
          className="admin-popup admin-popup--max-520 admin-popup--visible"
          style={{ opacity: 1, pointerEvents: "auto" }}
        >
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Customer details</h4>
              <PopupHeaderEditorToggle pageId={PAGE_IDS.CUSTOMERS} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={closeView}
                aria-label="Close customer details"
                title="Close"
              >
                x
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="admin-popup__form">
                <label>
                  <span>Name</span>
                  <input type="text" value={viewCustomer.name || ""} readOnly />
                </label>
                <label>
                  <span>Email</span>
                  <input type="text" value={viewCustomer.email || ""} readOnly />
                </label>
                <label>
                  <span>Phone</span>
                  <input type="text" value={viewCustomer.phone || ""} readOnly />
                </label>
                <label>
                  <span>City</span>
                  <input type="text" value={viewCustomer.city || ""} readOnly />
                </label>
                <label>
                  <span>Address</span>
                  <input type="text" value={viewCustomer.address || ""} readOnly />
                </label>
                <label>
                  <span>Purposes</span>
                  <input type="text" value={(viewCustomer.purposes || []).join(", ")} readOnly />
                </label>
                <label>
                  <span>Notes</span>
                  <input type="text" value={viewCustomer.notes || ""} readOnly />
                </label>
                <label>
                  <span>Created</span>
                  <input
                    type="text"
                    value={
                      viewCustomer.createdAt
                        ? new Date(viewCustomer.createdAt).toLocaleString()
                        : "Unknown"
                    }
                    readOnly
                  />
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
      <div className="panel-body panel-body--scroll">
        <div className="table-shell">
          <div className="admin-list">
        {!sortedCustomers.length && !loading && (
          <p className="muted">No customers match the filters.</p>
        )}
        {sortedCustomers.map((c) => (
          <div key={c._id || c.email || c.phone} className="inventory-row">
            <div className="customer-main" style={{ minWidth: 0 }}>
              <span className="customer-name" title={c.name || c.email || c.phone}>
                {c.name || c.email || c.phone}
              </span>
              <div className="inventory-row-meta">
                <span className="customer-email" title={c.email || "No email"}>
                  {c.email || "No email"}
                </span>
                {c.phone ? <span>{c.phone}</span> : null}
                {c.city ? <span>{c.city}</span> : null}
              </div>
            </div>
            <div className="inventory-row-actions">
              <button
                type="button"
                className="action-btn action-btn--small"
                onClick={() => openView(c)}
                title="View customer"
                aria-label={`View ${c.name || c.email || c.phone}`}
              >
                View
              </button>
              <button
                type="button"
                className="action-btn action-btn--small"
                onClick={() => startEdit(c)}
                title="Edit customer"
                aria-label={`Edit ${c.name || c.email || c.phone}`}
              >
                Edit
              </button>
              <button
                type="button"
                className="action-btn action-btn--danger action-btn--small"
                onClick={() => deleteCustomer(c)}
                title="Delete customer"
                aria-label={`Delete ${c.name || c.email || c.phone}`}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
          </div>
        </div>
      </div>
    </div>
  );
}
