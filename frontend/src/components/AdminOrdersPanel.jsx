import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../utils/api";
import DashboardToolbar from "./DashboardToolbar";
import InternalNotesPanel from "./InternalNotesPanel";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import PopupTemplate from "./layout/PopupTemplate";
import { PAGE_IDS } from "../pageEditor/pageIds";



const STATUS_OPTIONS = ["pending", "processing", "completed", "cancelled"];

const ORDER_SORT_OPTIONS = [
  { label: "Newest", value: "date" },
  { label: "Customer", value: "name" },
  { label: "Amount", value: "amount" },
];



const formatCurrency = (n) =>

  typeof n === "number" && !Number.isNaN(n)

    ? n.toLocaleString(undefined, { style: "currency", currency: "USD" })

    : "$0.00";

const formatAddress = (customer) =>
  [customer?.address, customer?.city, customer?.state, customer?.zip].filter(Boolean).join(", ");



const statusStyle = (status) => {

  const s = (status || "").toLowerCase();

  const palette = {

    pending: { bg: "#2e405f", border: "#7386ab", color: "#e7eefc" },

    processing: { bg: "#0d47a1", border: "#4fc3f7", color: "#e3f2fd" },

    completed: { bg: "#1b5e20", border: "#66bb6a", color: "#e8f5e9" },

    cancelled: { bg: "#b71c1c", border: "#ef9a9a", color: "#ffebee" },

  };

  const c = palette[s] || palette.pending;

  return {
    background: c.bg,
    border: `1px solid ${c.border}`,
    color: c.color,
    fontWeight: 800,
    borderRadius: "999px",
    padding: "0.15rem 0.65rem",
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    textTransform: "capitalize",
  };

};



export default function AdminOrdersPanel({ isElevated, showList = true, onToggle }) {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);

  const [customers, setCustomers] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");

  const [filterStatus, setFilterStatus] = useState("all");

  const [sortKey, setSortKey] = useState("date");

  const [showForm, setShowForm] = useState(false);

  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);

  const [viewOrder, setViewOrder] = useState(null);

  const [viewLoading, setViewLoading] = useState(false);

  const [showView, setShowView] = useState(false);

  const [page, setPage] = useState(1);

  const pageSize = 10;



  const blankForm = {

    number: "",

    customerId: "",

    status: "pending",

    notes: "",

    items: [{ name: "", quantity: 1, price: 0, note: "" }],

  };

  const [form, setForm] = useState(blankForm);



  const loadOrders = async () => {

    setLoading(true);

    setError("");

    setMessage("");

    try {

      const res = await api.get("/api/admin/orders");

      setOrders(res.data || []);

    } catch (err) {

      if (err?.status === 404) setOrders([]);

      else setError(err?.message || "Unable to load orders.");

    } finally {

      setLoading(false);

    }

  };



  const loadCustomers = async () => {

    try {

      const res = await api.get("/api/admin/customers");

      setCustomers(res.data || []);

    } catch {

      // ignore

    }

  };



  useEffect(() => {

    if (!isElevated) return;

    loadOrders();

    loadCustomers();

  }, [isElevated]);



  const startAdd = () => {

    setEditingId(null);

    setForm(blankForm);

    setShowForm(true);

    setError("");

    setMessage("");

  };



  const startEdit = (o) => {

    setEditingId(o._id);

    setForm({

      number: o.number || "",

      customerId: o.customer?._id || o.customer || "",

      status: o.status || "pending",

      notes: o.notes || "",

      items: (o.items || []).map((it) => ({

        name: it.name || "",

        quantity: it.quantity ?? 1,

        price: it.price ?? 0,

        note: it.note || "",

      })),

    });

    setShowForm(true);

    setError("");

    setMessage("");

  };



  const updateItem = (idx, key, value) => {

    setForm((prev) => {

      const items = [...prev.items];

      items[idx] = { ...items[idx], [key]: value };

      return { ...prev, items };

    });

  };



  const addItem = () => {

    setForm((prev) => ({ ...prev, items: [...prev.items, { name: "", quantity: 1, price: 0, note: "" }] }));

  };



  const removeItem = (idx) => {

    setForm((prev) => {

      const items = [...prev.items];

      items.splice(idx, 1);

      return { ...prev, items: items.length ? items : [{ name: "", quantity: 1, price: 0, note: "" }] };

    });

  };



  const handleSave = async (e) => {

    e.preventDefault();

    setSaving(true);

    setError("");

    setMessage("");

    try {

      const payload = {

        number: form.number?.trim() || undefined,

        customerId: form.customerId || undefined,

        status: form.status || "pending",

        notes: form.notes?.trim() || "",

        items: (form.items || []).map((it) => ({

          name: (it.name || "").trim(),

          quantity: Number(it.quantity) || 0,

          price: Number(it.price) || 0,

          note: it.note || "",

        })),

      };

      if (!payload.customerId) throw new Error("Customer is required.");

      if (!payload.items.length || payload.items.some((it) => !it.name)) throw new Error("Each line item needs a name.");



      if (editingId) {

        await api.put(`/api/admin/orders/${editingId}`, payload);

        setMessage("Order updated.");

      } else {

        await api.post("/api/admin/orders", payload);

        setMessage("Order created.");

      }

      setShowForm(false);

      setEditingId(null);

      setForm(blankForm);

      loadOrders();

    } catch (err) {

      setError(err?.message || "Failed to save order.");

    } finally {

      setSaving(false);

    }

  };



  const handleDelete = async (order) => {

    if (!window.confirm(`Delete order ${order.number || ""}? This cannot be undone.`)) return;

    setError("");

    setMessage("");

    try {

      await api.delete(`/api/admin/orders/${order._id}`);

      setOrders((prev) => prev.filter((o) => o._id !== order._id));

      setMessage("Order deleted.");

    } catch (err) {

      setError(err?.message || "Failed to delete order.");

    }

  };

  const handleRevertToQuote = async (orderId) => {
    setError("");
    setMessage("");
    try {
      const res = await api.post(`/api/admin/orders/${orderId}/revert-to-quote`);
      setMessage(res?.data?.message || "Order reverted to quote.");
      await loadOrders();
    } catch (err) {
      setError(err?.message || "Failed to revert order to quote.");
    }
  };



  const handleView = async (orderId) => {

    setViewLoading(true);

    setViewOrder(null);

    setShowView(true);

    try {

      const res = await api.get(`/api/admin/orders/${orderId}`);

      setViewOrder(res.data);

    } catch (err) {

      setError(err?.message || "Unable to load order.");

      setShowView(false);

    } finally {

      setViewLoading(false);

    }

  };



  const handleEmail = (order) => {

    const customer = order?.customer || {};

    const email = customer.email;

    if (!email) {

      setError("Customer email not available for this order.");

      return;

    }

    const subject = encodeURIComponent(`Order ${order.number || ""}`.trim());

    const body = encodeURIComponent(

      `Hi ${customer.name || "there"},\n\nPlease review your order ${order.number ? `#${order.number}` : ""}. Total: ${

        order.total != null ? formatCurrency(order.total) : formatCurrency(order.subtotal || 0)

      }.\n\nThank you!`

    );

    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;

  };



  if (!isElevated) {

    return (

      <div className="panel panel--full-width">

        <h3>Access required</h3>

        <p style={{ margin: 0 }}>Owner or admin role is needed to manage orders.</p>

      </div>

    );

  }



  const filtered = useMemo(() => {

    const term = search.trim().toLowerCase();

    return (orders || []).filter((o) => {

      const matchesStatus = filterStatus === "all" || (o.status || "").toLowerCase() === filterStatus;

      const haystack = [

        o.number,

        o.notes,

        o.status,

        o.customer?.name,

        o.customer?.email,

        o.customer?.phone,

        ...(o.items || []).map((it) => it.name),

      ]

        .filter(Boolean)

        .map((v) => String(v).toLowerCase());

      const matchesSearch = !term || haystack.some((txt) => txt.includes(term));

      return matchesStatus && matchesSearch;

    });

  }, [orders, filterStatus, search]);



  const sortedOrders = useMemo(() => {
    const base = [...filtered];
    base.sort((a, b) => {
      if (sortKey === 'name') {
        const nameA = (a.customer?.name || '').toLowerCase();
        const nameB = (b.customer?.name || '').toLowerCase();
        return nameA.localeCompare(nameB);
      }
      if (sortKey === 'amount') {
        const valueA = Number(a.total ?? a.subtotal ?? 0);
        const valueB = Number(b.total ?? b.subtotal ?? 0);
        return valueB - valueA;
      }
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
    return base;
  }, [filtered, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sortedOrders.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = sortedOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);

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
              aria-label="Go back"
              title="Back"
            >
              <span aria-hidden="true">↩</span>
              <span>Back</span>
            </button>
            <h3 className="dashboard-toolbar-title" style={{ margin: 0 }}>
              
            </h3>
            <input
              className="list-filter"
              type="text"
              placeholder="Search orders..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={startAdd}
              aria-label="Add order"
              title="Add order"
            >
              <span aria-hidden="true">+</span>
              <span>Order</span>
            </button>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={loadOrders}
              aria-label="Refresh orders"
              title="Refresh orders"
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
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          {STATUS_OPTIONS.map((statusOption) => (
            <option key={statusOption} value={statusOption}>
              {statusOption}
            </option>
          ))}
        </select>
        <select
          className="list-select"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value)}
        >
          {ORDER_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              Sort by {option.label}
            </option>
          ))}
        </select>
      </div>
      {loading && <p className="muted">Loading...</p>}

      {error && <p className="form-error">{error}</p>}

      {message && <p className="auth-message">{message}</p>}



      {showList && !loading && !filtered.length && (
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
          <strong>No orders yet</strong>
          <p className="muted" style={{ margin: 0 }}>
            Orders will appear here once created.
          </p>
        </div>
      )}

      {showList && (

        <>

          <div className="panel-body panel-body--scroll">
            <div className="table-shell">
              <div className="admin-list admin-list--grow">

            {paged.map((o) => {

              const dateLabel = o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "";

              return (

                <div key={o._id || o.number} className="inventory-row">

                  <div className="customer-main" style={{ minWidth: 0 }}>

                    <span className="customer-name" title={o.customer?.name || "Customer"}>
                      {o.customer?.name || "Customer"}
                    </span>

                    <div className="inventory-row-meta">
                      <span>{o.number ? `#${o.number}` : "#-"}</span>
                      {dateLabel ? <span>{dateLabel}</span> : null}
                      <span>{formatCurrency(o.total ?? o.subtotal ?? 0)}</span>
                      <span className="inventory-row-status-block">
                        <span
                          className="admin-card__pill"
                          style={{ ...statusStyle(o.status || "pending"), fontSize: "0.75rem" }}
                        >
                          {o.status || "pending"}
                        </span>
                      </span>
                    </div>

                  </div>

                  <div className="inventory-row-actions">
                    <button
                      type="button"
                      className="action-btn action-btn--small"
                      onClick={() => handleRevertToQuote(o._id)}
                      title="Revert order to quote"
                      aria-label={`Revert ${o.number || "order"} to quote`}
                    >
                      Revert
                    </button>

                    <button

                      type="button"

                      className="action-btn action-btn--small"

                      onClick={() => handleView(o._id)}

                      title="View order"

                      aria-label={`View ${o.number || "order"}`}

                    >

                      View

                    </button>

                    <button

                      type="button"

                      className="action-btn action-btn--small"

                      onClick={() => startEdit(o)}

                      title="Edit order"

                      aria-label={`Edit ${o.number || "order"}`}

                    >

                      Edit

                    </button>

                    <button

                      type="button"

                      className="action-btn action-btn--danger action-btn--small"

                      onClick={() => handleDelete(o)}

                      title="Delete order"

                      aria-label={`Delete ${o.number || "order"}`}

                    >

                      Delete

                    </button>

                  </div>

                </div>

              );

              })}
            </div>

          </div>

          {filtered.length > pageSize && (

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.4rem", gap: "0.5rem" }}>

              <span className="muted" style={{ fontSize: "0.9rem" }}>

                Page {currentPage} of {totalPages}

              </span>

              <div style={{ display: "flex", gap: "0.35rem" }}>

                <button className="btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>

                  Prev

                </button>

                <button className="btn" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>

                  Next

                </button>

              </div>
              <InternalNotesPanel targetType="order" targetId={viewOrder._id} />

            </div>

          )}

          </div>
        </>

      )}



      {showForm && (
        <div className="admin-popup admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>{editingId ? "Edit Order" : "Add Order"}</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.ORDERS} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setShowForm(false)}
                aria-label="Close order form"
                title="Close"
              >
                <span aria-hidden="true">X</span>
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="order-form" className="auth-form admin-popup__form" onSubmit={handleSave}>
                <input
                  className="form-input"
                  name="number"
                  placeholder="Order number (optional)"
                  value={form.number}
                  onChange={(e) => setForm((p) => ({ ...p, number: e.target.value }))}
                />
                <select
                  className="form-input"
                  value={form.customerId}
                  onChange={(e) => setForm((p) => ({ ...p, customerId: e.target.value }))}
                  required
                >
                  <option value="">Select customer</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name || c.email || c.phone || "Customer"}
                    </option>
                  ))}
                </select>
                <select
                  className="form-input"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <textarea
                  className="form-input"
                  rows={3}
                  placeholder="Notes"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                />
                <div className="auth-card admin-card" style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  <strong>Line items</strong>
                  {(form.items || []).map((it, idx) => (
                    <div key={idx} style={{ display: "flex", gap: "0.35rem", alignItems: "flex-start", flexWrap: "wrap" }}>
                      <input
                        className="form-input"
                        placeholder="Item name"
                        value={it.name}
                        onChange={(e) => updateItem(idx, "name", e.target.value)}
                        style={{ flex: "2 1 200px" }}
                        required
                      />
                      <input
                        className="form-input"
                        placeholder="Qty"
                        type="number"
                        min="0"
                        step="1"
                        value={it.quantity}
                        onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                        style={{ flex: "0 0 80px" }}
                      />
                      <input
                        className="form-input"
                        placeholder="Price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={it.price}
                        onChange={(e) => updateItem(idx, "price", e.target.value)}
                        style={{ flex: "0 0 110px" }}
                      />
                      <input
                        className="form-input"
                        placeholder="Note"
                        value={it.note}
                        onChange={(e) => updateItem(idx, "note", e.target.value)}
                        style={{ flex: "1 1 160px" }}
                      />
                      <button
                        type="button"
                        className="btn admin-btn-danger"
                        onClick={() => removeItem(idx)}
                        aria-label="Remove line item"
                        title="Remove line item"
                        style={{ minWidth: "42px" }}
                      >
                        X
                      </button>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="button" className="btn auth-submit" onClick={addItem}>
                      + Add line
                    </button>
                  </div>
                </div>
              </form>
            </div>
            <div className="admin-popup__footer" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={() => setShowForm(false)} style={{ minWidth: "110px" }}>
                Cancel
              </button>
              <button
                type="submit"
                form="order-form"
                className="btn auth-submit admin-submit-btn"
                disabled={saving}
                style={{ minWidth: "110px" }}
              >
                {saving ? "Saving..." : editingId ? "Update Order" : "Save Order"}
              </button>
            </div>
          </div>
        </div>
      )}



      {showView && (
        <div className="admin-popup admin-popup--lg admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>{viewOrder ? viewOrder.number || "Order" : "Order"}</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.ORDERS} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setShowView(false)}
                aria-label="Close order view"
                title="Close"
              >
                <span aria-hidden="true">X</span>
              </button>
            </div>
            <div className="admin-popup__body">
              <div className="auth-form admin-popup__form">
                {viewLoading && <p className="muted">Loading order...</p>}
                {!viewLoading && viewOrder && (
                  <>
                    <div className="popup-card__section">
                      <div>
                        <strong>Customer</strong>
                        <p className="muted">{viewOrder.customerName || "Unknown"}</p>
                      </div>
                      <div>
                        <strong>Email</strong>
                        <p className="muted">{viewOrder.customerEmail || "-"}</p>
                      </div>
                      <div>
                        <strong>Phone</strong>
                        <p className="muted">{viewOrder.customerPhone || "-"}</p>
                      </div>
                      <div>
                        <strong>Status</strong>
                        <p className="muted">{viewOrder.status || "pending"}</p>
                      </div>
                      <div>
                        <strong>Total</strong>
                        <p className="muted">${Number(viewOrder.total || 0).toFixed(2)}</p>
                      </div>
                      <div>
                        <strong>Notes</strong>
                        <p className="muted">{viewOrder.notes || "-"}</p>
                      </div>
                    </div>
                    <div className="popup-card__section">
                      <strong>Line items</strong>
                      {viewOrder.items?.length ? (
                        <ul className="popup-list">
                          {viewOrder.items.map((item, idx) => (
                            <li key={`${item.sku || idx}-${idx}`}>
                              {item.name || item.sku || "Item"} ?? Qty {item.quantity || 0} ?? ${Number(item.total || 0).toFixed(2)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">No line items.</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="admin-popup__footer">
              <button type="button" className="btn" onClick={() => setShowView(false)}>X</button>
            </div>
          </div>
        </div>
      )}


    </div>

  );

}


