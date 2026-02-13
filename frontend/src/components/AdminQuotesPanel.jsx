import { useEffect, useMemo, useState } from "react";
import api from "../utils/api";
import DashboardToolbar from "./DashboardToolbar";
import PopupHeaderEditorToggle from "../pageEditor/components/PopupHeaderEditorToggle";
import PopupTemplate from "./layout/PopupTemplate";
import { PAGE_IDS } from "../pageEditor/pageIds";
import * as measurementService from "../services/measurementService";
import { fetchInventoryItems } from "../services/inventoryService";

const formatCurrency = (n) =>
  typeof n === "number" ? n.toLocaleString(undefined, { style: "currency", currency: "USD" }) : "$0.00";

const STATUSES = ["draft", "sent", "accepted", "rejected", "expired"];
const CONTACT_FIELDS = {
  email: "Email",
  phone: "Phone",
  address: "Address",
};
const QUOTE_SORT_OPTIONS = [
  { value: "date", label: "Date" },
  { value: "customer", label: "Customer" },
  { value: "amount", label: "Amount" },
];

const statusStyle = (status) => {
  const s = (status || "").toLowerCase();
  const colors = {
    draft: { bg: "#2e405f", border: "#7386ab", color: "#e7eefc" },
    sent: { bg: "#0d47a1", border: "#4fc3f7", color: "#e3f2fd" },
    accepted: { bg: "#1b5e20", border: "#66bb6a", color: "#e8f5e9" },
    rejected: { bg: "#b71c1c", border: "#ef9a9a", color: "#ffebee" },
    expired: { bg: "#795548", border: "#ffcc80", color: "#fff3e0" },
  };
  const picked = colors[s] || colors.draft;
  return {
    background: picked.bg,
    border: `1px solid ${picked.border}`,
    color: picked.color || "#fff",
    fontWeight: 800,
    borderRadius: "999px",
    padding: "0.15rem 0.65rem",
    lineHeight: 1,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    textTransform: "capitalize",
    gap: "0.25rem",
  };
};

const DEFAULT_BUSINESS_INFO = {
  companyName: "734 Floors",
  companyAddress: "734 Flooring Lane, Detroit, MI",
  companyEmail: "info@734floors.com",
  companyPhone: "(734) 734-0734",
};

export default function AdminQuotesPanel({ isElevated, showList = true, onToggle }) {
  const [quotes, setQuotes] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sortKey, setSortKey] = useState("date");
  const [inventoryItems, setInventoryItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewQuote, setViewQuote] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [showView, setShowView] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [addCustomerError, setAddCustomerError] = useState("");
  const [addCustomerForm, setAddCustomerForm] = useState({
    name: "",
    phone: "",
  });
  const [contactModal, setContactModal] = useState({
    field: null,
    value: "",
    submitting: false,
    error: "",
  });
  const [form, setForm] = useState({
    customerId: "",
    status: "draft",
    notes: "",
    items: [{ name: "", quantity: 1, price: 0, note: "" }],
  });
  const [showAddItemPopup, setShowAddItemPopup] = useState(false);
  const [addItemForm, setAddItemForm] = useState({
    inventoryId: "",
    name: "",
    room: "",
    measurementId: "",
    quantity: 1,
    price: 0,
    cost: 0,
  });
  const [addItemError, setAddItemError] = useState("");
  const [measurementRooms, setMeasurementRooms] = useState([]);
  const [pendingMeasurementRooms, setPendingMeasurementRooms] = useState([]);
  const [measurementLoading, setMeasurementLoading] = useState(false);
  const [showAddRoomPopup, setShowAddRoomPopup] = useState(false);
  const [addRoomForm, setAddRoomForm] = useState({ name: "", length: "", width: "" });
  const [addRoomError, setAddRoomError] = useState("");
  const [businessInfo, setBusinessInfo] = useState(DEFAULT_BUSINESS_INFO);
  const normalizeMeasurementRoom = (room) => {
    const dimensions =
      room.width && room.length ? `${room.width} × ${room.length}` : "";
    const area =
      room.squareFeet !== undefined && room.squareFeet !== null
        ? `${Number(room.squareFeet).toFixed(2)} sq ft`
        : "";
    return {
      ...room,
      id: room._id || room.id,
      name: room.name || "Room",
      dimensions,
      area,
      sqft: Number(room.squareFeet ?? 0),
    };
  };

  const loadMeasurementRooms = async (quoteId) => {
    if (!quoteId) {
      setMeasurementRooms([]);
      return;
    }
    setMeasurementLoading(true);
    try {
      const data = await measurementService.fetchMeasurements(quoteId);
      setMeasurementRooms(Array.isArray(data) ? data.map(normalizeMeasurementRoom) : []);
    } catch (err) {
      setAddRoomError(err?.message || "Unable to load room measurements.");
    } finally {
      setMeasurementLoading(false);
    }
  };

  const effectiveMeasurementRooms = useMemo(
    () => [...pendingMeasurementRooms, ...measurementRooms],
    [pendingMeasurementRooms, measurementRooms]
  );

  const roomProducts = effectiveMeasurementRooms.map((room) => ({
    ...room,
    products: (form.items || []).filter((item) => item.note?.includes(room.name)),
  }));

  const itemCount = (form.items || []).length;
  const computedSubtotal = (form.items || []).reduce((sum, it) => {
    const quantity = Number(it.quantity) || 0;
    const price = Number(it.price) || 0;
    return sum + quantity * price;
  }, 0);
  const viewQuoteItems = viewQuote?.items || [];
  const computedViewSubtotal =
    viewQuote?.subtotal ??
    viewQuoteItems.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.price) || 0), 0);
  const computedViewTax = Number(viewQuote?.tax || 0);
  const computedViewTotal = Number(viewQuote?.total ?? computedViewSubtotal + computedViewTax);
  const computedViewQuantity = viewQuoteItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const viewQuoteDateLabel = viewQuote?.createdAt ? new Date(viewQuote.createdAt).toLocaleString() : "";

  const displayTotal = form.total ? Number(form.total) || 0 : computedSubtotal;
  const quickAddQuantity = Number(addItemForm.quantity) || 0;
  const quickAddPrice = Number(addItemForm.price) || 0;
  const quickAddTotal = quickAddQuantity * quickAddPrice;

  const handleBack = () => {
    if (onToggle) {
      onToggle(false);
    }
  };

  const handleToggleList = (checked) => {
    if (onToggle) {
      onToggle(checked);
    }
  };

  const loadQuotes = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/api/admin/quotes");
      setQuotes(res.data || []);
    } catch (err) {
      if (err?.status === 404) {
        setQuotes([]);
      } else {
        setError(err?.message || "Unable to load quotes.");
      }
    } finally {
      setLoading(false);
    }
  };

  const loadCustomers = async () => {
    try {
      const res = await api.get("/api/admin/customers");
      setCustomers(res.data || []);
    } catch {
      // non-blocking
    }
  };

  useEffect(() => {
    loadQuotes();
    loadCustomers();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadInventory = async () => {
      try {
        const data = await fetchInventoryItems();
        if (!cancelled) {
          setInventoryItems(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setInventoryItems([]);
        }
      }
    };
    loadInventory();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadBusinessInfo = async () => {
      try {
        const response = await api.get("/api/owner/settings");
        if (!cancelled && response?.data) {
          setBusinessInfo((prev) => ({ ...prev, ...response.data }));
        }
      } catch {
        if (!cancelled) {
          setBusinessInfo(DEFAULT_BUSINESS_INFO);
        }
      }
    };
    loadBusinessInfo();
    return () => {
      cancelled = true;
    };
  }, []);

  const startAdd = () => {
    setEditingId(null);
    setForm({
      customerId: "",
      status: "draft",
      notes: "",
      items: [],
    });
    setMeasurementRooms([]);
    setPendingMeasurementRooms([]);
    setShowForm(true);
  };

  const startEdit = (q) => {
    setEditingId(q._id);
    setForm({
      customerId: q.customer?._id || q.customer || "",
      status: q.status || "draft",
      notes: q.notes || "",
      items: (q.items || []).map((it) => ({
        name: it.name || "",
        quantity: it.quantity ?? 1,
        price: it.price ?? 0,
        note: it.note || "",
      })),
    });
    loadMeasurementRooms(q._id);
    setShowForm(true);
  };

  const flushPendingMeasurementRooms = async (quoteId) => {
    if (!quoteId || !pendingMeasurementRooms.length) return;
    const roomsToSave = [...pendingMeasurementRooms];
    setPendingMeasurementRooms([]);
    await Promise.all(
      roomsToSave.map((room) =>
        measurementService.createMeasurement({
          quoteId,
          name: room.name,
          width: room.width,
          length: room.length,
          wastePercent: room.wastePercent ?? 0,
        })
      )
    );
  };

  const updateItem = (idx, key, value) => {
    setForm((prev) => {
      const items = [...(prev.items || [])];
      items[idx] = { ...items[idx], [key]: value };
      return { ...prev, items };
    });
  };

  const openAddItemPopup = () => {
    setAddItemForm({ inventoryId: "", name: "", room: "", quantity: 1, price: 0 });
    setAddItemError("");
    setShowAddItemPopup(true);
  };

  const addItem = () => {
    if (!addItemForm.name?.trim()) {
      setAddItemError("Product name is required.");
      return false;
    }
    const newItem = {
      inventoryId: addItemForm.inventoryId || undefined,
      name: addItemForm.name.trim(),
      quantity: Number(addItemForm.quantity) || 0,
      price: Number(addItemForm.price) || 0,
      note: addItemForm.room?.trim() || "",
    };
    setForm((prev) => ({
      ...prev,
      items: [...(prev.items || []), newItem],
    }));
    setAddItemError("");
    setAddItemForm((prev) => ({
      ...prev,
      measurementId: "",
      room: "",
      quantity: 1,
    }));
    setShowAddItemPopup(false);
    return true;
  };

  const handleAddItemSubmit = (e) => {
    e.preventDefault();
    if (addItem()) {
      setShowAddItemPopup(false);
    }
  };

  const handleMeasurementSelect = (value) => {
    if (value === "__add_room__") {
      setShowAddRoomPopup(true);
      return;
    }
    const selected = effectiveMeasurementRooms.find((room) => room.id === value);
    setAddItemForm((prev) => ({
      ...prev,
      measurementId: value,
      room: selected ? `${selected.name}${selected.area ? ` — ${selected.area}` : ""}` : prev.room,
      quantity: selected?.sqft ?? prev.quantity,
    }));
  };

  const handleAddRoomSubmit = async (e) => {
    e.preventDefault();
    if (!addRoomForm.name.trim()) {
      setAddRoomError("Room name is required.");
      return;
    }
    const parseNumber = (value) => {
      const parsed = parseFloat((value || "").toString().replace(/[^0-9.]/g, ""));
      return Number.isNaN(parsed) ? null : parsed;
    };
    const lengthVal = parseNumber(addRoomForm.length);
    const widthVal = parseNumber(addRoomForm.width);
    if (!lengthVal || !widthVal) {
      setAddRoomError("Width and length must be greater than zero.");
      return;
    }
    setAddRoomError("");
    const localRoom = normalizeMeasurementRoom({
      _id: `pending-room-${Date.now()}`,
      name: addRoomForm.name.trim(),
      width: lengthVal,
      length: widthVal,
      squareFeet: lengthVal * widthVal,
    });
    try {
      if (editingId) {
        const savedRoom = await measurementService.createMeasurement({
          quoteId: editingId,
          name: addRoomForm.name.trim(),
          width: lengthVal,
          length: widthVal,
          wastePercent: 0,
        });
        const normalizedRoom = normalizeMeasurementRoom(savedRoom);
        setAddRoomForm({ name: "", length: "", width: "" });
        setShowAddRoomPopup(false);
        setMessage(`Room measurement saved for quote ${editingId}.`);
        await loadMeasurementRooms(editingId);
        return;
      }
      setPendingMeasurementRooms((prev) => [...prev, localRoom]);
      setMessage("Room added locally and will be saved once the quote is created.");
      setAddRoomForm({ name: "", length: "", width: "" });
      setShowAddRoomPopup(false);
    } catch (err) {
      setAddRoomError(err?.message || "Failed to save room measurement.");
    }
  };

  const openContactModal = (field) => {
    setContactModal({
      field,
      value: "",
      submitting: false,
      error: "",
    });
  };

  const closeContactModal = () => {
    setContactModal({
      field: null,
      value: "",
      submitting: false,
      error: "",
    });
  };

  const handleContactSubmit = async () => {
    const potentialId =
      viewQuote?.customer?._id ||
      viewQuote?.customer?.id ||
      viewQuote?.customerId ||
      (typeof viewQuote?.customer === "string" ? viewQuote.customer : null);
    const customerId = potentialId ? potentialId.toString() : null;
    if (!contactModal.field || !customerId) {
      setContactModal((prev) => ({
        ...prev,
        error: "Customer information unavailable.",
      }));
      return;
    }
    const label = CONTACT_FIELDS[contactModal.field] || "Value";
    const rawValue = (contactModal.value || "").trim();
    if (!rawValue) {
      setContactModal((prev) => ({ ...prev, error: `${label} is required.` }));
      return;
    }
    setContactModal((prev) => ({ ...prev, submitting: true, error: "" }));
    try {
      const payload = { [contactModal.field]: rawValue };
      const response = await api.patch(`/api/admin/customers/${customerId}`, payload);
      const updatedCustomer = response?.customer
        ? response.customer
        : { ...viewQuote.customer, [contactModal.field]: rawValue };
      setViewQuote((prev) => (prev ? { ...prev, customer: updatedCustomer } : prev));
      setMessage(`${label} saved.`);
      closeContactModal();
    } catch (err) {
      const message = err?.response?.data?.message;
      if (err?.response?.status === 404) {
        setMessage("Unable to locate the customer record. Please reload.");
      }
      setContactModal((prev) => ({
        ...prev,
        error: message || "Save failed.",
        submitting: false,
      }));
    }
  };

  const contactLabel = contactModal.field ? CONTACT_FIELDS[contactModal.field] : "";
  const isContactSaveDisabled = contactModal.submitting || !(contactModal.value || "").trim();
  const contactInputType =
    contactModal.field === "phone" ? "tel" : contactModal.field === "email" ? "email" : "text";

  const removeItem = (idx) => {
    setForm((prev) => {
      const items = [...(prev.items || [])];
      items.splice(idx, 1);
      return { ...prev, items };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        customerId: form.customerId || undefined,
        status: form.status || "draft",
        notes: form.notes?.trim() || "",
        items: (form.items || []).map((it) => ({
          name: (it.name || "").trim(),
          quantity: Number(it.quantity) || 0,
          price: Number(it.price) || 0,
          note: it.note || "",
        })),
      };

      if (!payload.customerId) {
        setError("Customer is required.");
        setSaving(false);
        return;
      }

      const subtotal = (payload.items || []).reduce((sum, it) => sum + (it.quantity || 0) * (it.price || 0), 0);
      if (!payload.total && payload.total !== 0) payload.total = subtotal;
      payload.subtotal = subtotal;

      if (editingId) {
        await api.put(`/api/admin/quotes/${editingId}`, payload);
        await flushPendingMeasurementRooms(editingId);
        setMessage("Quote updated.");
      } else {
        const res = await api.post("/api/admin/quotes", payload);
        const createdId = res.data?._id;
        if (createdId) {
          await flushPendingMeasurementRooms(createdId);
        }
        setMessage("Quote created.");
      }

      await loadQuotes();
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setError(err?.message || "Failed to save quote.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (quote) => {
    if (!window.confirm(`Delete quote ${quote.title || quote.number || ""}? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await api.delete(`/api/admin/quotes/${quote._id}`);
      setQuotes((prev) => prev.filter((q) => q._id !== quote._id));
      setMessage("Quote deleted.");
    } catch (err) {
      setError(err?.message || "Failed to delete quote.");
    }
  };

  const handleConvertToOrder = async (quoteId) => {
    setError("");
    setMessage("");
    try {
      await api.post(`/api/admin/orders/from-quote/${quoteId}`);
      setMessage("Order created from quote.");
      await loadQuotes();
    } catch (err) {
      setError(err?.message || "Failed to convert quote.");
    }
  };

  const handleView = async (quoteId) => {
    setViewLoading(true);
    setViewQuote(null);
    setShowView(true);
    try {
      const res = await api.get(`/api/admin/quotes/${quoteId}`);
      setViewQuote(res.data);
      await loadMeasurementRooms(quoteId);
    } catch (err) {
      setError(err?.message || "Unable to load quote.");
      setShowView(false);
    } finally {
      setViewLoading(false);
    }
  };

  const handlePrint = async (quoteId, autoPrint = true) => {
    try {
      const res = await api.get(`/api/admin/quotes/${quoteId}`);
      const q = res.data;
      const rooms = await measurementService.fetchMeasurements(quoteId);
      const customer = q.customer || {};
      const items = q.items || [];
      const total = q.total ?? q.subtotal ?? 0;
      const quoteDateLabel = q.createdAt ? new Date(q.createdAt).toLocaleString() : "";

      const popup = window.open("", "_blank", "width=840,height=960");
      if (!popup) return;

      const itemRows = items
        .map(
          (it) => `
            <tr>
              <td>${it.name || ""}</td>
              <td style="text-align:center;">${it.quantity ?? 0}</td>
              <td style="text-align:right;">${formatCurrency(it.price || 0)}</td>
              <td style="text-align:right;">${formatCurrency((it.quantity || 0) * (it.price || 0))}</td>
            </tr>
          `
        )
        .join("");

      const roomRows =
        rooms && rooms.length
          ? rooms
              .map(
                (room) => `
                  <tr>
                    <td>${room.name || "Room"}</td>
                    <td>${room.width ?? 0} × ${room.length ?? 0}</td>
                    <td>${room.squareFeet ? `${room.squareFeet.toFixed(2)} sq ft` : "—"}</td>
                  </tr>
                `
              )
              .join("")
          : "";

      const roomsSection = roomRows
        ? `
          <div class="box">
            <h3>Rooms</h3>
            <table class="rooms">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Dimensions</th>
                  <th>Area</th>
                </tr>
              </thead>
              <tbody>
                ${roomRows}
              </tbody>
            </table>
          </div>
        `
        : "";

      const itemsHtml = `
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th style="width:80px;">Qty</th>
              <th style="width:120px;">Price</th>
              <th style="width:120px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows || '<tr><td colspan="4" style="text-align:center;">No line items</td></tr>'}
          </tbody>
        </table>
      `;

      const companyInfo = businessInfo || DEFAULT_BUSINESS_INFO;
      const companyInfoBlock = companyInfo
        ? `
          <div class="box company-box">
            <h3>${companyInfo.companyName}</h3>
            <p style="margin:4px 0;">${companyInfo.companyAddress}</p>
            <p style="margin:4px 0;">${companyInfo.companyEmail}</p>
            <p style="margin:4px 0;"><strong>734 Floors</strong> · ${companyInfo.companyPhone}</p>
          </div>
        `
        : "";

      const html = `
        <html>
          <head>
            <title>Quote ${q.number || q.title || ""}</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 20px; color: #111; }
              h1,h2,h3 { margin: 0; }
              .header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 18px; }
              .box { padding: 12px; border: 1px solid #ddd; border-radius: 8px; margin-bottom: 12px; }
              table { width: 100%; border-collapse: collapse; margin-top: 12px; }
              th, td { border: 1px solid #eee; padding: 8px; }
              th { background: #f5f5f5; }
              .totals { text-align: right; margin-top: 12px; }
              .muted { color: #666; }
              .pill { display:inline-block; padding: 4px 10px; border-radius: 999px; background:#f0f0f0; font-weight:700; }
              .btn { display:inline-block; padding:10px 14px; background:#0b1b3a; color:#fff; text-decoration:none; border-radius:8px; margin-top:12px; }
              .box-row { display:flex; gap:1rem; flex-wrap:wrap; }
              .company-box { min-width:220px; max-width:260px; flex:0 0 auto; }
              .box-row .box { flex:1 1 0; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h1>Quote</h1>
                ${quoteDateLabel ? `<p class="muted">Date: ${quoteDateLabel}</p>` : ""}
              </div>
            </div>

            <div class="box-row">
              <div class="box customer-box">
                <h3>Customer</h3>
                <p style="margin:4px 0;"><strong>${customer.name || "Customer"}</strong></p>
                <p style="margin:4px 0;" class="muted">${customer.email || ""}</p>
                <p style="margin:4px 0;" class="muted">${customer.phone || ""}</p>
                <p style="margin:4px 0;" class="muted">${customer.address || ""} ${customer.city || ""} ${customer.state || ""} ${customer.zip || ""}</p>
              </div>
              ${companyInfoBlock}
            </div>
            <div class="box">
              <h3>Products</h3>
              ${itemsHtml}
            </div>
            ${roomsSection}

            <div class="totals">
              <p><strong>Total:</strong> ${formatCurrency(total)}</p>
            </div>

            <script>
              ${autoPrint ? "setTimeout(() => { window.print(); }, 250);" : ""}
            </script>
          </body>
        </html>
      `;
      popup.document.write(html);
      popup.document.close();
    } catch (err) {
      console.error("print quote error", err);
      setError(err?.message || "Unable to open quote.");
    }
  };

  const handleEmail = (quote) => {
    const customer = quote?.customer || {};
    const email = customer.email;
    if (!email) {
      setError("Customer email not available for this quote.");
      return;
    }
    const subject = encodeURIComponent(`Quote ${quote.number || quote.title || ""}`.trim());
    const body = encodeURIComponent(
      `Hi ${customer.name || "there"},%0D%0A%0D%0APlease review your quote:${quote.number ? ` #${quote.number}` : ""}${
        quote.title ? ` - ${quote.title}` : ""
      }.%0D%0ATotal: ${formatCurrency(quote.total || quote.subtotal || 0)}.%0D%0A%0D%0AThank you!`
    );
    window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
  };

  const handleAddCustomer = async (e) => {
    e.preventDefault();
    setAddingCustomer(true);
    setAddCustomerError("");
    try {
      const payload = {
        name: addCustomerForm.name.trim(),
        phone: addCustomerForm.phone.trim() || undefined,
        password: addCustomerForm.phone?.trim() || "TempPass123!",
      };
      if (!payload.name) {
        setAddCustomerError("Name is required.");
        setAddingCustomer(false);
        return;
      }
      if (!payload.phone) {
        setAddCustomerError("Phone is required.");
        setAddingCustomer(false);
        return;
      }
      const res = await api.post("/api/admin/customers", payload);
      await loadCustomers();
      setForm((prev) => ({ ...prev, customerId: res.data?._id || "" }));
      setShowAddCustomer(false);
      setAddCustomerForm({ name: "", phone: "" });
      setMessage("Customer added.");
    } catch (err) {
      setAddCustomerError(err?.message || "Failed to add customer.");
    } finally {
      setAddingCustomer(false);
    }
  };

  if (!isElevated) {
    return (
      <div className="panel panel--full-width quote-panel">
        <h3>Access required</h3>
        <p style={{ margin: 0 }}>Owner or admin role is needed to view quotes.</p>
      </div>
    );
  }

  const filteredQuotes = quotes.filter((q) => {
    const term = search.trim().toLowerCase();
    const matchesStatus = filterStatus === "all" || (q.status || "").toLowerCase() === filterStatus;
    const matchesSearch =
      !term ||
      (q.title || "").toLowerCase().includes(term) ||
      (q.number || "").toLowerCase().includes(term) ||
      (q.notes || "").toLowerCase().includes(term) ||
      (q.status || "").toLowerCase().includes(term) ||
      (q.customer?.name || "").toLowerCase().includes(term) ||
      (q.customer?.email || "").toLowerCase().includes(term) ||
      (q.customer?.phone || "").toLowerCase().includes(term) ||
      (q.items || []).some((it) => (it.name || "").toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  });

  const sortedQuotes = useMemo(() => {
    const list = [...filteredQuotes];
    list.sort((a, b) => {
      if (sortKey === "customer") {
        const nameA = (a.customer?.name || "").toLowerCase();
        const nameB = (b.customer?.name || "").toLowerCase();
        return nameA.localeCompare(nameB);
      }
      if (sortKey === "amount") {
        const valueA = Number(a.total ?? a.subtotal ?? 0);
        const valueB = Number(b.total ?? b.subtotal ?? 0);
        return valueB - valueA;
      }
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
    return list;
  }, [filteredQuotes, sortKey]);

  return (
    <div
      className="panel panel--full-width quote-panel"
      style={{  display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <DashboardToolbar
        controls={
          <>
            <button
              type="button"
              className="btn admin-back-btn toolbar-action"
              onClick={handleBack}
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
              placeholder="Search quotes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: "1 1 240px", }}
            />
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={startAdd}
              aria-label="Add quote"
              title="Add quote"
            >
              <span aria-hidden="true">+</span>
              <span>Quote</span>
            </button>
            <button
              type="button"
              className="btn auth-submit admin-cta admin-cta--small toolbar-action"
              onClick={loadQuotes}
              aria-label="Refresh quotes"
              title="Refresh quotes"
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
        <div className="panel-toolbar-subline-group">
          <select
            className="list-select"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="panel-toolbar-subline-group">
          <select
            className="list-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
          >
            {QUOTE_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Sort by {option.label}
              </option>
            ))}
          </select>
        </div>
        {onToggle && (
          <div className="panel-toolbar-subline-spacer">
            <label className="panel-toolbar-subline-toggle">
              <input
                type="checkbox"
                checked={showList}
                onChange={(e) => handleToggleList(e.target.checked)}
                aria-label="Toggle quotes list"
              />
              <span className="muted">{showList ? "Hide list" : "Show list"}</span>
            </label>
          </div>
        )}
      </div>

      {showForm && (
      <PopupTemplate
        title={editingId ? "Edit Quote" : "Add Quote"}
        visible
        onClose={() => setShowForm(false)}
        maxWidth="520px"
        headerActions={<PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />}
      >
        <form
          id="quote-form"
          className="auth-form admin-popup__form admin-popup__form-stack"
          onSubmit={handleSave}
        >
          <div className="popup-row">
              <div className="admin-card popup-card popup-card--narrow">
                <strong style={{ textAlign: "left", width: "100%" }}>Customer</strong>
                <select
                  className="form-input"
                  style={{ width: "180px", maxWidth: "180px" }}
                  value={form.customerId}
                  onChange={(e) => {
                    if (e.target.value === "__add__") {
                      setShowAddCustomer(true);
                      return;
                    }
                    setForm((p) => ({ ...p, customerId: e.target.value }));
                  }}
                  required
                >
                  <option value="">Select customer</option>
                  <option value="__add__">+ Add customer</option>
                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name || c.email || c.phone || "Customer"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-card popup-card popup-card--narrow popup-card--rooms">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.3rem",
                  }}
                >
                  <strong>Rooms</strong>
                  <button type="button" className="btn popup-chip-btn" onClick={() => setShowAddRoomPopup(true)}>
                    + Room
                  </button>
                </div>
                <span className="muted" style={{ fontSize: "0.75rem" }}>
                  Rooms added
                </span>
                {effectiveMeasurementRooms.length === 0 ? null : (
                  <ul className="room-list">
                {roomProducts.map((room) => (
                  <li key={room.id} style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                    <span>
                      {room.name}
                      {room.dimensions ? ` ${room.dimensions}` : ""}
                      {room.area ? ` (${room.area})` : ""}
                    </span>
                    <span className="muted" style={{ fontSize: "0.55rem", letterSpacing: "0.01em", textTransform: "uppercase" }}>
                      Products:
                      {room.products.length > 0
                        ? " " + room.products.map((p) => p.name).join(", ")
                        : " none yet"}
                    </span>
                  </li>
                ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="admin-card popup-card popup-card--products popup-card--full">
                <div className="popup-section-header">
                  <strong style={{ textAlign: "left" }}>Products</strong>
                  <div style={{ flex: 1 }} />
                  <button
                    type="button"
                    className="btn auth-submit admin-cta admin-cta--small popup-chip-btn"
                    onClick={openAddItemPopup}
                    aria-label="Add product"
                  >
                    <span aria-hidden="true" style={{ fontSize: "1rem" }}>
                      +
                    </span>
                    <span>Product</span>
                  </button>
                </div>
                {(form.items || []).length === 0 ? (
                  <p className="muted" style={{ margin: "0.25rem 0 0" }}>
                    No products added yet.
                  </p>
                ) : (
                  <>
                    {(form.items || []).map((it, idx) => {
                  const quantity = Number(it.quantity) || 0;
                  const price = Number(it.price) || 0;
                  const lineTotal = quantity * price;
                    return (
                      <div key={idx} className="product-grid-row">
                        <div>
                          <strong style={{ fontSize: "0.82rem", textAlign: "left" }}>{it.name || "Product"}</strong>
                          {it.note && (
                            <div className="muted" style={{ fontSize: "0.75rem" }}>
                              Room: {it.note}
                            </div>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.35rem" }}>
                          <input
                            className="form-input"
                            placeholder="Qty"
                            type="number"
                            min="0"
                            step="1"
                            value={it.quantity}
                            onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                            style={{
                              width: "7ch",
                              textAlign: "center",
                              appearance: "textfield",
                              MozAppearance: "textfield",
                              WebkitAppearance: "none",
                            }}
                          />
                          <span className="muted" style={{ fontSize: "0.75rem", letterSpacing: "0.02em" }}>
                            {it.unit || "ea"}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: "0.25rem",
                          }}
                        >
                          <span style={{ fontSize: "0.7rem" }}>at</span>
                          <span>{formatCurrency(Number(it.price) || 0)}</span>
                        </div>
                        <div style={{ textAlign: "right", fontSize: "0.85rem" }}>
                          {formatCurrency(lineTotal)}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: "0.35rem",
                          }}
                        >
                          <button
                            type="button"
                            className="btn admin-btn-danger"
                            onClick={() => removeItem(idx)}
                            aria-label="Remove line item"
                            title="Remove line item"
                            style={{ minWidth: "32px", padding: "0" }}
                          >
                            <span aria-hidden="true" style={{ fontSize: "1rem" }}>
                              🗑
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  </>
                )}
                {(form.items || []).length > 0 && (
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
                    <button
                      type="button"
                      className="btn auth-submit admin-cta admin-cta--small"
                      onClick={openAddItemPopup}
                      style={{
                        padding: "0.15rem 0.55rem",
                        fontSize: "0.75rem",
                        borderRadius: "999px",
                        border: "1px solid rgba(255,255,255,0.3)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#fff",
                        minWidth: "0",
                        gap: "0.3rem",
                        display: "inline-flex",
                        alignItems: "center",
                      }}
                      aria-label="Add labor"
                    >
                      <span aria-hidden="true">+</span>
                      <span>Labor</span>
                    </button>
                  </div>
                )}
              </div>
            <div className="popup-row popup-row--notes-summary">
              <div className="admin-card popup-card popup-card--narrow popup-card--notes">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <strong>Notes</strong>
                  <span className="muted" style={{ fontSize: "0.75rem" }}>
                    Optional
                  </span>
                </div>
                <textarea
                  className="form-input"
                  name="notes"
                  placeholder="Notes"
                  rows="2"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  style={{ minHeight: "40px", borderRadius: "10px", width: "100%" }}
                />
              </div>
              <div className="admin-card popup-card popup-card--narrow">
                <strong style={{ textAlign: "left", width: "100%" }}>Quote Summary</strong>
                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    alignItems: "center",
                    fontSize: "0.75rem",
                  }}
                >
                  <span className="muted" style={{ color: "#fff" }}>
                    Rooms
                  </span>
                  <strong style={{ fontSize: "0.85rem" }}>{effectiveMeasurementRooms.length}</strong>
                  <span className="muted" style={{ color: "#fff" }}>
                    Items
                  </span>
                  <strong style={{ fontSize: "0.85rem" }}>{itemCount}</strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700,
                    fontSize: "1.1rem",
                  }}
                >
                  <span>Subtotal</span>
                  <span>{formatCurrency(computedSubtotal)}</span>
                </div>
              </div>
            </div>
            <div className="popup-actions-row">
              <button
                type="button"
                className="btn auth-submit admin-submit-btn popup-action-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn auth-submit admin-submit-btn popup-action-btn"
                disabled={saving}
              >
                {saving ? "Saving..." : editingId ? "Update" : "Save"}
              </button>
            </div>
          </form>
        </PopupTemplate>
      )}

      {loading && <p className="muted">Loading...</p>}
      {error && <p className="form-error">{error}</p>}
      {message && <p className="auth-message">{message}</p>}

      {showList ? (
        <div className="panel-body panel-body--scroll">
          {!loading && !quotes.length && !error && <p className="muted">No quotes found.</p>}
          <div className="table-shell">
            <div className="admin-list">
            {sortedQuotes.map((q) => {
                const customerLabel = q.customer?.name || "Customer";
                const subtitle = q.customer?.company || undefined;
                const totalAmount = formatCurrency(q.total ?? q.subtotal ?? 0);
                const dateLabel = q.createdAt ? new Date(q.createdAt).toLocaleDateString() : "";
                const phoneLabel = q.customer?.phone ? `Phone: ${q.customer.phone}` : undefined;
                const status = q.status || "draft";

                return (
                <div key={q._id} className="inventory-row">
                  <div className="customer-main" style={{ minWidth: 0 }}>
                    <span className="customer-name" title={customerLabel}>
                      {customerLabel}
                    </span>
                    <div className="inventory-row-meta">
                      {subtitle ? <span>{subtitle}</span> : null}
                      {dateLabel ? <span>{dateLabel}</span> : null}
                      {phoneLabel ? <span>{phoneLabel}</span> : null}
                      <span>{totalAmount}</span>
                      <span className="inventory-row-status-block">
                        <span
                          className="admin-card__pill"
                          style={{ ...statusStyle(status), fontSize: "0.75rem" }}
                        >
                          {status}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="inventory-row-actions">
                    <button
                      type="button"
                      className="action-btn action-btn--small"
                      onClick={() => handleConvertToOrder(q._id)}
                      title="Convert to order"
                      aria-label={`Convert ${q.number || "quote"} to order`}
                    >
                      Convert
                    </button>
                    <button
                      type="button"
                      className="action-btn action-btn--small"
                      onClick={() => handleView(q._id)}
                      title="View quote"
                      aria-label={`View ${q.number || "quote"}`}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="action-btn action-btn--small"
                      onClick={() => startEdit(q)}
                      title="Edit quote"
                      aria-label={`Edit ${q.number || "quote"}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="action-btn action-btn--danger action-btn--small"
                      onClick={() => handleDelete(q)}
                      title="Delete quote"
                      aria-label={`Delete ${q.number || "quote"}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        </div>
      ) : (
        <div className="panel-body">
          <p className="muted" style={{ marginTop: "0.35rem" }}>
            Quote list is hidden. Toggle “Show list” to reveal entries.
          </p>
        </div>
      )}
      {showView && (
        <div className="admin-popup admin-popup--visible">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
              <h4 style={{ margin: 0 }}>{viewQuote ? viewQuote.title || viewQuote.number || "Quote" : "Quote"}</h4>
              <PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />
            </div>
            <button
              type="button"
              className="btn admin-popup__close"
              onClick={() => setShowView(false)}
              aria-label="Close quote view"
              title="Close"
            >
              ✕
            </button>
          </div>
            <div className="admin-popup__body">

          {viewLoading && <p className="muted">Loading quote...</p>}
          {!viewLoading && viewQuote && (
            <div className="popup-body">
              <div className="popup-toolbar">
                {[
                  { icon: "Print", label: "Print quote", action: () => handlePrint(viewQuote._id, true) },
                  { icon: "PDF", label: "Download PDF", action: () => handlePrint(viewQuote._id, true) },
                  {
                    icon: "Email",
                    label: viewQuote.customer?.email ? "Send email" : "No customer email",
                    action: () => handleEmail(viewQuote),
                    disabled: !viewQuote.customer?.email,
                  },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    className="btn"
                    onClick={btn.action}
                    aria-label={btn.label}
                    title={btn.label}
                    disabled={btn.disabled}
                    style={{
                      minWidth: "40px",
                      padding: "6px",
                      fontSize: "0.95rem",
                      background: "transparent",
                      border: "1px solid rgba(255,255,255,0.16)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      lineHeight: 1,
                    }}
                  >
                    {btn.icon}
                  </button>
                ))}
              </div>
              <div className="popup-pill-group">
                <span className="admin-card__pill" style={{ ...statusStyle(viewQuote.status) }}>
                  {viewQuote.status || "draft"}
                </span>
                <span className="muted">Total: {formatCurrency(viewQuote.total || viewQuote.subtotal || 0)}</span>
              </div>
              <div className="popup-row popup-row--customer-summary">
                <div className="popup-column popup-column--customer">
                  <div className="admin-card popup-card">
                    <strong>Customer</strong>
                    <div className="admin-card__main" style={{ gap: "0.35rem", flexWrap: "wrap" }}>
                      <div className="admin-card__field">
                        <span className="muted">Name</span>
                        <div>{viewQuote.customer?.name || "Customer"}</div>
                      </div>
                      {viewQuote.customer?.email ? (
                        <div className="admin-card__field">
                          <span className="muted">Email</span>
                          <div>{viewQuote.customer.email}</div>
                        </div>
                      ) : (
                        <div className="admin-card__field">
                          <span className="muted">Email</span>
                          <button
                            type="button"
                            className="action-btn action-btn--small"
                            onClick={() => openContactModal("email")}
                          >
                            Add email
                          </button>
                        </div>
                      )}
                      {viewQuote.customer?.phone ? (
                        <div className="admin-card__field">
                          <span className="muted">Phone</span>
                          <div>{viewQuote.customer.phone}</div>
                        </div>
                      ) : (
                        <div className="admin-card__field">
                          <span className="muted">Phone</span>
                          <button
                            type="button"
                            className="action-btn action-btn--small"
                            onClick={() => openContactModal("phone")}
                          >
                            Add phone
                          </button>
                        </div>
                      )}
                      <div className="admin-card__field">
                        <span className="muted">Address</span>
                        <div>
                          {[viewQuote.customer?.address, viewQuote.customer?.city, viewQuote.customer?.state, viewQuote.customer?.zip]
                            .filter(Boolean)
                            .join(", ")}
                        </div>
                        {!(viewQuote.customer?.address || viewQuote.customer?.city || viewQuote.customer?.state || viewQuote.customer?.zip) && (
                          <button
                            type="button"
                            className="action-btn action-btn--small"
                            onClick={() => openContactModal("address")}
                          >
                            Add address
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              <div className="popup-column popup-column--summary">
                <div className="admin-card popup-card popup-card--narrow">
                  <strong>Totals</strong>
                    {[
                      ["Subtotal", computedViewSubtotal],
                      ["Tax", computedViewTax],
                      ["Total", computedViewTotal],
                    ].map(([label, value]) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                        <span className="muted">{label}</span>
                        <strong>{formatCurrency(Number(value) || 0)}</strong>
                      </div>
                    ))}
                </div>
              </div>
            </div>
            <div className="admin-card popup-card popup-items-card">
              <strong>Items</strong>
              {(viewQuote.items || []).length === 0 && <span className="muted">No line items</span>}
              {(viewQuote.items || []).map((it, idx) => (
                <div key={idx} className="product-view-row">
                  <div className="product-view-row__details">
                    <div style={{ fontWeight: 700 }}>{it.name}</div>
                    {it.note && <div className="muted">{it.note}</div>}
                  </div>
                  <div className="product-view-row__money">
                    {it.quantity ?? 0} @ {formatCurrency(it.price || 0)}
                  </div>
                  <div className="product-view-row__line">
                    {formatCurrency((it.quantity || 0) * (it.price || 0))}
                  </div>
                </div>
              ))}
              <div className="popup-total-row">
                <strong>Total: {formatCurrency(viewQuote.total || viewQuote.subtotal || 0)}</strong>
              </div>
            </div>
            <div className="admin-card popup-card">
                <strong>Notes</strong>
                <p style={{ margin: "0.35rem 0 0" }}>{viewQuote.notes || "No additional notes."}</p>
              </div>
            </div>
          )}
            </div>
            <div className="admin-popup__footer">
              <button type="button" className="btn" onClick={() => setShowView(false)}>X</button>
            </div>
          </div>
        </div>
      )}

      {contactModal.field && (
        <PopupTemplate
          visible
          title={`Add ${contactLabel || "Detail"}`}
          maxWidth="420px"
          onClose={closeContactModal}
          headerActions={<PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />}
          actions={[
            <button
              key="cancel"
              type="button"
              className="action-btn action-btn--small"
              onClick={closeContactModal}
            >
              Cancel
            </button>,
            <button
              key="save"
              type="button"
              className="action-btn action-btn--small"
              onClick={handleContactSubmit}
              disabled={isContactSaveDisabled}
            >
              {contactModal.submitting ? "Saving..." : "Save"}
            </button>,
          ]}
        >
          <div className="popup-row">
            <div className="popup-card">
              <label className="form-label" htmlFor="contact-input">
                {contactLabel}
              </label>
              <input
                id="contact-input"
                type={contactInputType}
                className="form-input"
                value={contactModal.value}
                onChange={(e) => setContactModal((prev) => ({ ...prev, value: e.target.value }))}
                placeholder={`Enter ${contactLabel?.toLowerCase() || "value"}`}
              />
              {contactModal.error && <p className="form-error">{contactModal.error}</p>}
            </div>
          </div>
        </PopupTemplate>
      )}
      {showAddItemPopup && (
        <div className="admin-popup admin-popup--visible admin-popup--stacked admin-popup--max-320">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Quick Add Product</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setShowAddItemPopup(false)}
                aria-label="Close add product"
                title="Close"
              >
                ??
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="quote-add-item-form" className="auth-form admin-popup__form" onSubmit={handleAddItemSubmit}>
                <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
                  Pick an inventory item, assign it to a room, then set the quantity and rate.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  <label className="form-label" htmlFor="quick-add-product" style={{ fontSize: "0.75rem" }}>
                    Product
                  </label>
                  <input
                    id="quick-add-product"
                    list="inventoryItems"
                    className="form-input"
                    required
                    placeholder="Search inventory"
                    style={{ width: "100%" }}
                    value={addItemForm.name}
                    onChange={(e) => {
                      const entered = e.target.value;
                      if (entered.trim() === "+ Add product/service") {
                        window.location.href = "/dashboard/inventory";
                        return;
                      }
                      const match = inventoryItems.find(
                        (item) => (item.name || "").toLowerCase() === entered.trim().toLowerCase()
                      );
                      setAddItemForm((prev) => ({
                        ...prev,
                        name: entered,
                        inventoryId: match?._id || "",
                        price: match?.cost ?? match?.price ?? prev.price,
                        cost: match?.cost ?? match?.price ?? prev.cost,
                      }));
                    }}
                  />
                </div>
                <datalist id="inventoryItems">
                  <option value="+ Add product/service" />
                  {inventoryItems.map((item) => (
                    <option key={item._id} value={item.name || ""} />
                  ))}
                </datalist>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  <label className="form-label" htmlFor="quick-add-room" style={{ fontSize: "0.75rem" }}>
                    Room
                  </label>
                  <select
                    id="quick-add-room"
                    className="form-input"
                    value={addItemForm.measurementId}
                    onChange={(e) => handleMeasurementSelect(e.target.value)}
                    style={{ minWidth: "100%" }}
                  >
                    <option value="">No rooms</option>
                    <option value="__add_room__">+ Add room</option>
                    {effectiveMeasurementRooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.name}
                        {room.sqft ? ` ??? ${room.sqft} sq ft` : ""}
                      </option>
                    ))}
                  </select>
                  <span className="muted" style={{ fontSize: "0.7rem" }}>
                    Measurements use Length ?? Width to auto-calculate square footage.
                  </span>
                  {effectiveMeasurementRooms.length > 0 && (
                    <div style={{ marginTop: "0.25rem" }}>
                      <span className="muted" style={{ fontSize: "0.65rem", letterSpacing: "0.04em" }}>
                        Rooms added:
                      </span>
                      <ul style={{ margin: "0.15rem 0 0", paddingLeft: "1rem", fontSize: "0.65rem" }}>
                        {effectiveMeasurementRooms.map((room) => (
                          <li key={room.id}>
                            {room.name}
                            {room.dimensions ? ` ${room.dimensions}` : ""}
                            {room.area ? ` (${room.area})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
                    gap: "0.65rem",
                    alignItems: "flex-start",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <label className="form-label" htmlFor="quick-add-qty" style={{ fontSize: "0.75rem" }}>
                      Quantity
                    </label>
                    <input
                      className="form-input"
                      id="quick-add-qty"
                      placeholder="Qty"
                      type="number"
                      min="0"
                      step="1"
                      value={addItemForm.quantity}
                      onChange={(e) => setAddItemForm((prev) => ({ ...prev, quantity: e.target.value }))}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <label className="form-label" htmlFor="quick-add-price" style={{ fontSize: "0.75rem" }}>
                      Price
                    </label>
                    <input
                      id="quick-add-price"
                      className="form-input"
                      placeholder="Price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={addItemForm.price}
                      onChange={(e) => setAddItemForm((prev) => ({ ...prev, price: e.target.value }))}
                    />
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    fontSize: "0.8rem",
                    color: "#d3daf5",
                    marginTop: "0.3rem",
                    textTransform: "uppercase",
                  }}
                >
                  <div style={{ flex: "1", textAlign: "center" }}>
                    <div style={{ fontWeight: 700, color: "#fff" }}>{quickAddQuantity}</div>
                    <div className="muted" style={{ fontSize: "0.65rem" }}>
                      Quantity
                    </div>
                  </div>
                  <div style={{ flex: "1", textAlign: "center" }}>
                    <div style={{ fontWeight: 700, color: "#fff" }}>
                      {quickAddPrice ? `$${quickAddPrice.toFixed(2)}` : "$0.00"}
                    </div>
                    <div className="muted" style={{ fontSize: "0.65rem" }}>
                      Price
                    </div>
                  </div>
                  <div style={{ flex: "1", textAlign: "center" }}>
                    <div style={{ fontWeight: 700, color: "#fff" }}>{`$${quickAddTotal.toFixed(2)}`}</div>
                    <div className="muted" style={{ fontSize: "0.65rem" }}>
                      Total
                    </div>
                  </div>
                </div>
                {addItemError && <p className="form-error">{addItemError}</p>}
              </form>
            </div>
            <div className="admin-popup__footer">
              <button
                type="button"
                className="btn"
                onClick={() => setShowAddItemPopup(false)}
                style={{
                  minWidth: "100px",
                  padding: "0.35rem 0.85rem",
                  fontSize: "0.85rem",
                  letterSpacing: "0.02em",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="quote-add-item-form"
                className="btn auth-submit"
                style={{
                  minWidth: "134px",
                  padding: "0.35rem 0.85rem",
                  fontSize: "0.85rem",
                  letterSpacing: "0.02em",
                }}
              >
                Add product
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddRoomPopup && (
        <div className="admin-popup admin-popup--visible admin-popup--stacked admin-popup--max-320">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Add Room</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setShowAddRoomPopup(false)}
                aria-label="Close add room"
                title="Close"
              >
                ??
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="quote-add-room-form" className="auth-form admin-popup__form" onSubmit={handleAddRoomSubmit}>
                <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
                  Give the space a name and capture length + width so we can auto-calc square footage.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label className="form-label" htmlFor="add-room-name" style={{ fontSize: "0.75rem" }}>
                    Room name
                  </label>
                  <input
                    id="add-room-name"
                    className="form-input"
                    placeholder="e.g., Kitchen"
                    value={addRoomForm.name}
                    onChange={(e) => setAddRoomForm((prev) => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0.5rem" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <label className="form-label" htmlFor="add-room-length" style={{ fontSize: "0.75rem" }}>
                      Length
                    </label>
                    <input
                      id="add-room-length"
                      className="form-input"
                      placeholder="e.g., 15 ft"
                      value={addRoomForm.length}
                      onChange={(e) => setAddRoomForm((prev) => ({ ...prev, length: e.target.value }))}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                    <label className="form-label" htmlFor="add-room-width" style={{ fontSize: "0.75rem" }}>
                      Width
                    </label>
                    <input
                      id="add-room-width"
                      className="form-input"
                      placeholder="e.g., 10 ft"
                      value={addRoomForm.width}
                      onChange={(e) => setAddRoomForm((prev) => ({ ...prev, width: e.target.value }))}
                    />
                  </div>
                </div>
                <p className="muted" style={{ fontSize: "0.75rem", margin: "0" }}>
                  Measure the longest and widest points of the room for the best fit.
                </p>
                {addRoomError && <p className="form-error">{addRoomError}</p>}
              </form>
            </div>
            <div className="admin-popup__footer">
              <button
                type="button"
                className="btn"
                onClick={() => setShowAddRoomPopup(false)}
                style={{
                  minWidth: "100px",
                  padding: "0.35rem 0.85rem",
                  fontSize: "0.85rem",
                  letterSpacing: "0.02em",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="quote-add-room-form"
                className="btn auth-submit"
                style={{
                  minWidth: "110px",
                  padding: "0.35rem 0.85rem",
                  fontSize: "0.85rem",
                  letterSpacing: "0.02em",
                }}
              >
                Save room
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddCustomer && (
        <div className="admin-popup admin-popup--visible admin-popup--stacked admin-popup--max-520">
          <div className="admin-popup__panel">
            <div className="admin-popup__header">
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
                <h4 style={{ margin: 0 }}>Add Customer</h4>
                <PopupHeaderEditorToggle pageId={PAGE_IDS.QUOTES} />
              </div>
              <button
                type="button"
                className="btn admin-popup__close"
                onClick={() => setShowAddCustomer(false)}
                aria-label="Close add customer"
                title="Close"
              >
                ???
              </button>
            </div>
            <div className="admin-popup__body">
              <form id="quote-add-customer-form" className="auth-form admin-popup__form" onSubmit={handleAddCustomer}>
                <input
                  className="form-input"
                  name="name"
                  placeholder="Name"
                  value={addCustomerForm.name}
                  onChange={(e) => setAddCustomerForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <input
                  className="form-input"
                  name="phone"
                  placeholder="Phone"
                  value={addCustomerForm.phone}
                  onChange={(e) => setAddCustomerForm((p) => ({ ...p, phone: e.target.value }))}
                  required
                />
                {addCustomerError && <p className="form-error">{addCustomerError}</p>}
              </form>
            </div>
            <div className="admin-popup__footer">
              <button
                type="button"
                className="btn"
                onClick={() => setShowAddCustomer(false)}
                style={{ minWidth: "110px" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="quote-add-customer-form"
                className="btn auth-submit"
                disabled={addingCustomer}
                style={{ minWidth: "130px" }}
              >
                {addingCustomer ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

