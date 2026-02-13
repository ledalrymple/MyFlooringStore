import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../auth/login.css";

export default function CustomerQuickSignup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    purposes: [],
    notes: "",
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const togglePurpose = (purpose) => {
    setForm((prev) => {
      const exists = prev.purposes.includes(purpose);
      return {
        ...prev,
        purposes: exists
          ? prev.purposes.filter((p) => p !== purpose)
          : [...prev.purposes, purpose],
      };
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim() || !form.phone.trim()) {
      setMessage("Please enter your name and phone number.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const res = await axios.post(
        "/api/customers/quick-signup",
        {
          name: form.name,
          phone: form.phone,
          purposes: form.purposes,
          notes: form.notes,
        },
        { withCredentials: true }
      );

      const hasSample = form.purposes.includes("sample");
      const hasMeasurement = form.purposes.includes("measurement");

      const qs = [
        hasSample ? "sample=true" : null,
        hasMeasurement ? "measurement=true" : null,
      ]
        .filter(Boolean)
        .join("&");

      const isNew = res?.data?.newCustomer ?? res?.status === 201;
      const hasEmail = !!res?.data?.customer?.email;
      const goThankYou = isNew || res?.data?.redirectToThankYou;

      if (goThankYou) {
        const nameParam = encodeURIComponent(form.name.trim());
        const query = [qs, `name=${nameParam}`].filter(Boolean).join("&");
        navigate(`/customer-thank-you${query ? `?${query}` : ""}`, { replace: true });
      } else if (hasEmail) {
        const nameParam = encodeURIComponent(form.name.trim());
        const query = [qs, `name=${nameParam}`].filter(Boolean).join("&");
        navigate(`/customer-welcome-back${query ? `?${query}` : ""}`, { replace: true });
      } else {
        navigate(`/customer-portal${qs ? `?${qs}` : ""}`);
      }
    } catch (err) {
      console.error(err);
      setMessage(err.response?.data?.message || "Signup failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-shell">
        <div className="page-stack page-stack--center">
          <div className="page-card">
            <div className="page-content">
              <h1 className="auth-title">Customer Signup</h1>
              <p className="auth-subtext">Create your 734 Floors customer account.</p>

            <div className="auth-card">
              {message && <p className="form-error">{message}</p>}

              <form onSubmit={handleSubmit} className="auth-form">

                <input
                  type="text"
                  name="name"
                  placeholder="Full Name"
                  value={form.name}
                  onChange={handleChange}
                  className="form-input"
                  autoComplete="name"
                  required
                />

                <input
                  type="tel"
                  name="phone"
                  placeholder="Phone Number"
                  value={form.phone}
                  onChange={handleChange}
                  className="form-input"
                  autoComplete="tel"
                  required
                />

                <div>
                  <p style={{ margin: "0.2rem 0 0.4rem 0", fontWeight: 700 }}>
                    What would you like to do?
                  </p>
                  <div className="auth-actions" style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => togglePurpose("sample")}
                      className={
                        form.purposes.includes("sample")
                          ? "auth-toggle-btn active"
                          : "auth-toggle-btn"
                      }
                    >
                      Sample
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePurpose("measurement")}
                      className={
                        form.purposes.includes("measurement")
                          ? "auth-toggle-btn active"
                          : "auth-toggle-btn"
                      }
                    >
                      Measurement
                    </button>
                  </div>
                </div>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Notes (optional)"
                  rows="2"
                  className="form-input"
                ></textarea>

                <button type="submit" className="btn auth-submit" disabled={loading}>
                  {loading ? "Submitting..." : "Submit"}
                </button>
              </form>
            </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}



