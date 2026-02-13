import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import "../auth/login.css";

const API_BASE = import.meta.env.VITE_API_URL || "";

const isTempEmail = (email = "") => {
  const value = email.toLowerCase().trim();
  return (
    !value ||
    value.includes("temp") ||
    value.includes("placeholder") ||
    value.startsWith("noemail") ||
    value.startsWith("unknown") ||
    value.endsWith("@quick.local") ||
    value.endsWith(".local")
  );
};

const formatPhone = (value = "") => {
  const digits = value.replace(/\D/g, "").slice(0, 20);
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length > 10) {
    const country = digits.slice(0, digits.length - 10);
    const national = digits.slice(-10);
    return `+${country} (${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  }
  return digits;
};

const Pill = ({ children }) => (
  <span className="admin-card__pill" style={{ fontWeight: 700, fontSize: "0.8rem" }}>
    {children}
  </span>
);

export default function CustomerPortal() {
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);

  const [form, setForm] = useState({
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [customerName, setCustomerName] = useState("Customer");
  const [hasPassword, setHasPassword] = useState(false);
  const [sampleRequested, setSampleRequested] = useState(false);
  const [measurementRequested, setMeasurementRequested] = useState(false);
  const [quoteCounts, setQuoteCounts] = useState({ active: 0, closed: 0 });
  const [orderCounts, setOrderCounts] = useState({ active: 0, closed: 0 });
  const [quotes, setQuotes] = useState([]);
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [showEdit, setShowEdit] = useState(false);
  const [showMeasure, setShowMeasure] = useState(false);
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [measureForm, setMeasureForm] = useState({
    email: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    password: "",
    confirmPassword: "",
  });

  useEffect(() => {
    setSampleRequested(params.get("sample") === "true");
    setMeasurementRequested(params.get("measurement") === "true");
  }, [params]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    const fetchCustomer = async () => {
      setLoading(true);
      setMessage("");

      try {
        const res = await axios.get(`${API_BASE}/api/customers/me`, { withCredentials: true });
        const data = res?.data?.customer || res?.data || {};

        setCustomerName(data?.name || "Customer");
        setHasPassword(Boolean(data?.passwordSet));
        // If backend begins returning counts, wire them here:
        if (data?.quotes) {
          setQuoteCounts({
            active: Number(data.quotes.active ?? 0),
            closed: Number(data.quotes.closed ?? 0),
          });
        }
        if (data?.orders) {
          setOrderCounts({
            active: Number(data.orders.active ?? 0),
            closed: Number(data.orders.closed ?? 0),
          });
        }
        setForm((prev) => ({
          ...prev,
          name: data?.name || "Customer",
          email: isTempEmail(data?.email) ? "" : data?.email || "",
          phone: data?.phone || "",
          address: data?.address || "",
          city: data?.city || "",
          state: data?.state || "",
          zip: data?.zip || "",
          newPassword: "",
          confirmPassword: "",
        }));
        setMeasureForm((prev) => ({
          ...prev,
          email: isTempEmail(data?.email) ? "" : data?.email || "",
          address: data?.address || "",
          city: data?.city || "",
          state: data?.state || "",
          zip: data?.zip || "",
          password: "",
          confirmPassword: "",
        }));
      } catch (err) {
        console.error(err);
        setMessage(err.response?.data?.message || "Unable to load your info right now.");
      } finally {
        setLoading(false);
      }
    };

    fetchCustomer();
  }, []);

  useEffect(() => {
    const loadQuotes = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/customers/me/quotes`, { withCredentials: true });
        setQuotes(res?.data || []);
      } catch (err) {
        console.error("fetch quotes error", err);
      }
    };
    loadQuotes();
  }, []);

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    if (name === "phone") {
      const digits = value.replace(/\D/g, "").slice(0, 20);
      setForm((prev) => ({ ...prev, phone: digits }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleMeasureChange = (e) => {
    const { name, value } = e.target;
    setMeasureForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (showPasswordFields && form.newPassword && form.newPassword !== form.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setMessage("");
      const payload = {
        name: form.name?.trim() || undefined,
        email: form.email?.trim() || undefined,
        phone: form.phone?.trim() || undefined,
        address: form.address?.trim() || undefined,
        city: form.city?.trim() || undefined,
        state: form.state?.trim() || undefined,
        zip: form.zip?.trim() || undefined,
      };

      if (showPasswordFields && form.newPassword) {
        payload.password = form.newPassword;
      }

      await axios.put(`${API_BASE}/api/customers/me`, payload, { withCredentials: true });
      setMessage("");
      setToast("Profile updated.");
      setShowEdit(false);
      if (payload.name) setCustomerName(payload.name);
      setHasPassword(Boolean(form.newPassword) || hasPassword);
      setShowPasswordFields(false);
      setForm((prev) => ({
        ...prev,
        name: payload.name ?? prev.name,
        email: payload.email ?? prev.email,
        phone: payload.phone ?? prev.phone,
        address: payload.address ?? prev.address,
        city: payload.city ?? prev.city,
        state: payload.state ?? prev.state,
        zip: payload.zip ?? prev.zip,
        newPassword: "",
        confirmPassword: "",
      }));
    } catch (err) {
      console.error(err);
      setMessage(err.response?.data?.message || "Update failed. Please try again.");
    }
  };

  const displayEmail = form.email && !isTempEmail(form.email) ? form.email : "";

  const warningText = !hasPassword
    ? "Your account isn't secure, add a password."
    : displayEmail
    ? "Keep details current so we can reach you."
    : "";

  const handleMeasureSubmit = async (e) => {
    e.preventDefault();
    if (!measureForm.address.trim() || !measureForm.email.trim()) {
      setMessage("Please add your address and email to book a measure.");
      return;
    }
    if (measureForm.password && measureForm.password !== measureForm.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setMessage("");
      const payload = {
        email: measureForm.email.trim(),
        address: measureForm.address.trim(),
        city: measureForm.city.trim(),
        state: measureForm.state.trim(),
        zip: measureForm.zip.trim(),
        phone: form.phone || undefined,
        measurementRequested: true,
      };
      if (measureForm.password) {
        payload.password = measureForm.password;
      }

      await axios.put(`${API_BASE}/api/customers/me`, payload, { withCredentials: true });

      setMeasurementRequested(true);
      setHasPassword(hasPassword || Boolean(measureForm.password));
      setForm((prev) => ({
        ...prev,
        email: measureForm.email.trim(),
        address: measureForm.address.trim(),
        city: measureForm.city.trim(),
        state: measureForm.state.trim(),
        zip: measureForm.zip.trim(),
      }));
      setShowMeasure(false);
      setMessage("");
      setToast("Measure request submitted. We’ll contact you shortly.");
      setMeasureForm((prev) => ({ ...prev, password: "", confirmPassword: "" }));
    } catch (err) {
      console.error(err);
      setMessage(err.response?.data?.message || "Unable to submit measure request right now.");
    }
  };

  if (loading) {
    return (
      <>
        <div className="page-shell">
          <div className="page-stack page-stack--center">
            <div className="page-card">
              <div className="page-content">
                <h1>Loading your portal...</h1>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
        <div className="page-shell">
          <div className="page-stack">
        {(showEdit || showMeasure) && (
          <div
            style={{
              position: "fixed",
              inset: "var(--dashboard-modal-top-offset, 0px) 0 0 0",
              background: "rgba(0, 0, 0, 0.25)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              zIndex: 9,
            }}
          />
        )}

        <div className="page-card" style={{ position: "relative" }}>
          <div className="page-content">
            <h1>Welcome, {customerName}</h1>
            <p className="muted" style={{ marginTop: "0.15rem" }}>
              Your info, next steps, and updates - kept simple for you.
            </p>

            <div className="product-grid">
              <div className="product-card">
                <h3>Your Info</h3>
                {warningText && <p className="muted">{warningText}</p>}

                <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                  {displayEmail && (
                    <p style={{ margin: 0 }}>
                      <strong>Email:</strong> {displayEmail}
                    </p>
                  )}
                  {form.phone && (
                    <p style={{ margin: 0 }}>
                      <strong>Phone:</strong> {formatPhone(form.phone)}
                    </p>
                  )}
                  {/* Address and ZIP intentionally hidden from display */}
                  {!form.email && !form.phone && !form.address && (
                    <p className="muted" style={{ margin: 0 }}>
                      Add your details so we can stay in touch.
                    </p>
                  )}
                </div>

                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.6rem" }}>
                  <button
                    type="button"
                    className="btn auth-submit"
                    onClick={() => setShowEdit(true)}
                    style={{ minWidth: "150px", padding: "0.45rem 0.9rem" }}
                  >
                    Edit Info
                  </button>
                </div>
              </div>

              <div className="product-card" style={{ paddingBottom: "0.65rem" }}>
                <h3>What's Next</h3>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.15rem" }}>
                  {measurementRequested && <Pill>Measurement requested</Pill>}
                  {sampleRequested && <Pill>Sample requested</Pill>}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                  <p style={{ margin: 0 }}>
                    Book a visit to lock in your exact quote.
                  </p>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <a
                      className="btn auth-submit"
                      role="button"
                      onClick={() => setShowMeasure(true)}
                      style={{ minWidth: "210px", padding: "0.45rem 0.9rem" }}
                    >
                      Request a Measure
                    </a>
                  </div>
                  <p style={{ margin: 0 }}>
                    Pick styles you love so we can tailor samples.
                  </p>
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    marginTop: "0.45rem",
                    flexWrap: "wrap",
                    justifyContent: "center",
                  }}
                >
                  <a className="btn" href="/products" style={{ minWidth: "210px", padding: "0.45rem 0.9rem" }}>
                    Browse Our Products
                  </a>
                </div>
              </div>

              <div className="product-card" style={{ paddingBottom: "0.65rem" }}>
                <h3>History & Updates</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                  <p style={{ margin: 0 }}>
                    Quotes: {quoteCounts.active} active | {quoteCounts.closed} closed
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                    {quotes.slice(0, 3).map((q) => (
                      <div key={q._id} className="admin-card__pill" style={{ display: "flex", justifyContent: "space-between" }}>
                        <span title={q.title || q.number || "Quote"} style={{ overflow: "hidden", textOverflow: "ellipsis", maxWidth: "66%" }}>
                          {q.title || q.number || "Quote"}
                        </span>
                        <span>{q.status || "draft"}</span>
                      </div>
                    ))}
                    {!quotes.length && <span className="muted">No quotes yet.</span>}
                  </div>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ minWidth: "200px", padding: "0.45rem 0.9rem" }}
                      disabled={quoteCounts.active + quoteCounts.closed === 0}
                      title={
                        quoteCounts.active + quoteCounts.closed === 0
                          ? "No quotes available yet"
                          : "View your quotes"
                      }
                    >
                      View Quotes
                    </button>
                  </div>
                  <p style={{ margin: 0 }}>
                    Orders: {orderCounts.active} active | {orderCounts.closed} closed
                  </p>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <button
                      type="button"
                      className="btn auth-submit"
                      style={{ minWidth: "200px", padding: "0.45rem 0.9rem" }}
                      disabled={orderCounts.active + orderCounts.closed === 0}
                      title={
                        orderCounts.active + orderCounts.closed === 0
                          ? "No orders available yet"
                          : "View your orders"
                      }
                    >
                      View Orders
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="btn-group" style={{ display: "flex", justifyContent: "center", gap: "1rem" }}>
            <a className="btn" style={{ minWidth: "180px" }} href="tel:734-737-0000">
              Call Us
            </a>
            <a className="btn" style={{ minWidth: "180px" }} href="mailto:info@734floors.com">
              Send a Message
            </a>
          </div>

          {showEdit && (
            <div className="admin-popup admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
              <div className="admin-popup__panel">
                <div className="admin-popup__header">
                  <h4 style={{ margin: 0 }}>Edit Info</h4>
                  <button type="button" className="btn admin-popup__close" onClick={() => setShowEdit(false)}>
                    X
                  </button>
                </div>

                <div className="admin-popup__body">
                  <form className="auth-form admin-popup__form" onSubmit={handleSubmit} autoComplete="on">
                    <input
                      className="form-input"
                      name="name"
                      placeholder="Name"
                      type="text"
                      value={form.name || ""}
                      onChange={handleEditChange}
                    />
                    <input
                      className="form-input"
                      name="email"
                      placeholder="Email"
                      type="email"
                      value={form.email}
                      onChange={handleEditChange}
                    />
                    <input
                      className="form-input"
                      name="phone"
                      placeholder="Phone"
                      type="tel"
                      value={formatPhone(form.phone)}
                      onChange={handleEditChange}
                    />
                    <input
                      className="form-input"
                      name="address"
                      placeholder="Address"
                      type="text"
                      value={form.address}
                      onChange={handleEditChange}
                      autoComplete="section-customer address-line1"
                    />
                    <input
                      className="form-input"
                      name="city"
                      placeholder="City"
                      type="text"
                      value={form.city}
                      onChange={handleEditChange}
                      autoComplete="section-customer address-level2"
                    />
                    <div style={{ display: "flex", gap: "0.4rem", width: "100%", flexWrap: "wrap" }}>
                      <input
                        className="form-input"
                        name="state"
                        placeholder="State"
                        type="text"
                        value={form.state}
                        onChange={handleEditChange}
                        style={{ flex: "0 0 90px" }}
                        autoComplete="section-customer address-level1"
                      />
                      <input
                        className="form-input"
                        name="zip"
                        placeholder="ZIP code"
                        type="text"
                        value={form.zip}
                        onChange={handleEditChange}
                        style={{ flex: "1 1 120px", minWidth: "140px" }}
                        autoComplete="section-customer postal-code"
                      />
                    </div>
                    <div style={{ display: "flex", gap: "0.4rem", alignItems: "flex-start", width: "100%" }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setShowPasswordFields((prev) => !prev)}
                        style={{ alignSelf: "flex-start", minWidth: "150px", padding: "0.45rem 0.9rem" }}
                      >
                        {showPasswordFields ? "Hide password" : hasPassword ? "Change password" : "Add a password"}
                      </button>
                      {showPasswordFields && (
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", flex: 1 }}>
                          <input
                            className="form-input"
                            name="newPassword"
                            placeholder={hasPassword ? "New password" : "Add a password"}
                            type="password"
                            value={form.newPassword}
                            onChange={handleEditChange}
                          />
                          <input
                            className="form-input"
                            name="confirmPassword"
                            placeholder="Confirm password"
                            type="password"
                            value={form.confirmPassword}
                            onChange={handleEditChange}
                          />
                        </div>
                      )}
                    </div>

                    <div className="admin-popup__footer" style={{ alignItems: "center" }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setShowEdit(false)}
                        style={{ minWidth: "130px", padding: "0.45rem 0.95rem", lineHeight: "1.1" }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="btn auth-submit admin-submit-btn"
                        style={{ minWidth: "130px", padding: "0.45rem 0.95rem", lineHeight: "1.1" }}
                      >
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {showMeasure && (
            <div className="admin-popup admin-popup--visible" style={{ opacity: 1, pointerEvents: "auto" }}>
              <div className="admin-popup__panel">
                <div className="admin-popup__header">
                  <h4 style={{ margin: 0 }}>
                    Please secure your account with an email and password to protect your personal info.
                  </h4>
                  <button type="button" className="btn admin-popup__close" onClick={() => setShowMeasure(false)}>
                    X
                  </button>
                </div>

                <div className="admin-popup__body">
                  <form className="auth-form admin-popup__form" onSubmit={handleMeasureSubmit} autoComplete="on">
                    <input
                      className="form-input"
                      name="address"
                      placeholder="Street address"
                      type="text"
                      value={measureForm.address}
                      onChange={handleMeasureChange}
                      required
                      autoComplete="section-measure address-line1"
                    />
                    <input
                      className="form-input"
                      name="city"
                      placeholder="City"
                      type="text"
                      value={measureForm.city}
                      onChange={handleMeasureChange}
                      autoComplete="section-measure address-level2"
                      required
                    />
                    <div style={{ display: "flex", gap: "0.4rem", width: "100%", flexWrap: "wrap" }}>
                      <input
                        className="form-input"
                        name="state"
                        placeholder="State"
                        type="text"
                        value={measureForm.state}
                        onChange={handleMeasureChange}
                        style={{ flex: "0 0 90px" }}
                        autoComplete="section-measure address-level1"
                        required
                      />
                      <input
                        className="form-input"
                        name="zip"
                        placeholder="ZIP code"
                        type="text"
                        value={measureForm.zip}
                        onChange={handleMeasureChange}
                        style={{ flex: "1 1 140px", minWidth: "140px" }}
                        autoComplete="section-measure postal-code"
                        required
                      />
                    </div>
                    <input
                      className="form-input"
                      name="email"
                      placeholder="Email"
                      type="email"
                      value={measureForm.email}
                      onChange={handleMeasureChange}
                      required
                    />
                    <input
                      className="form-input"
                      name="password"
                      placeholder="Add a password to secure your info"
                      type="password"
                      value={measureForm.password}
                      onChange={handleMeasureChange}
                    />
                    <input
                      className="form-input"
                      name="confirmPassword"
                      placeholder="Confirm password"
                      type="password"
                      value={measureForm.confirmPassword}
                      onChange={handleMeasureChange}
                    />

                    <div className="admin-popup__footer">
                      <button type="button" className="btn" onClick={() => setShowMeasure(false)}>
                        Cancel
                      </button>
                      <button type="submit" className="btn auth-submit admin-submit-btn">
                        Submit Request
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
          </div>
        </div>

      {toast && (
        <div
          style={{
            position: "fixed",
            top: "14px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(7, 17, 38, 0.92)",
            color: "#fff",
            border: "1px solid rgba(255, 255, 255, 0.22)",
            padding: "0.55rem 0.9rem",
            borderRadius: "10px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
            zIndex: 20,
            minWidth: "240px",
            textAlign: "center",
            fontWeight: 700,
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}



