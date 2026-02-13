import { useState } from "react";
import { useUser } from "../context/UserContext";
import api from "../utils/api";

export default function ProfilePanel() {
  const { user } = useUser() || {};
  const profile = user || {};
  const [form, setForm] = useState({
    name: profile.name || "",
    username: profile.username || "",
    email: profile.email || "",
    phone: profile.phone || "",
    bio: profile.bio || "",
    company: profile.company || "",
    title: profile.title || "",
    address: profile.address || "",
    password: "",
    confirmPassword: "",
  });
  const [status, setStatus] = useState({ saving: false, error: "", message: "" });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ saving: true, error: "", message: "" });

    if (form.password && form.password !== form.confirmPassword) {
      setStatus({ saving: false, error: "Passwords do not match", message: "" });
      return;
    }

    try {
      await api.put("/api/users/me", {
        name: form.name,
        username: form.username,
        email: form.email,
        phone: form.phone,
        bio: form.bio,
        company: form.company,
        title: form.title,
        address: form.address,
        password: form.password || undefined,
      });
      setStatus({ saving: false, error: "", message: "Profile updated." });
      setForm((prev) => ({ ...prev, password: "", confirmPassword: "" }));
    } catch (err) {
      const msg = err?.response?.data?.message || "Update failed.";
      setStatus({ saving: false, error: msg, message: "" });
    }
  };

  return (
    <div className="panel">
      {status.error && <p className="form-error">{status.error}</p>}
      {status.message && <p className="auth-message">{status.message}</p>}

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="input-label" htmlFor="name">Name</label>
        <input
          id="name"
          name="name"
          className="form-input"
          type="text"
          value={form.name}
          onChange={handleChange}
          required
        />

        <label className="input-label" htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          className="form-input"
          type="text"
          autoComplete="username"
          value={form.username}
          onChange={handleChange}
        />

        <label className="input-label" htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          className="form-input"
          type="email"
          autoComplete="username"
          value={form.email}
          onChange={handleChange}
          required
        />

        <label className="input-label" htmlFor="phone">Phone</label>
        <input id="phone" name="phone" className="form-input" type="text" value={form.phone} onChange={handleChange} />

        <label className="input-label" htmlFor="bio">Bio</label>
        <textarea
          id="bio"
          name="bio"
          className="form-input"
          rows={2}
          maxLength={160}
          value={form.bio}
          onChange={handleChange}
        />

        <label className="input-label" htmlFor="company">Company</label>
        <input id="company" name="company" className="form-input" type="text" value={form.company} onChange={handleChange} />

        <label className="input-label" htmlFor="title">Title</label>
        <input id="title" name="title" className="form-input" type="text" value={form.title} onChange={handleChange} />

        <label className="input-label" htmlFor="address">Address</label>
        <input id="address" name="address" className="form-input" type="text" value={form.address} onChange={handleChange} />

        <label className="input-label" htmlFor="password">New Password (optional)</label>
        <input
          id="password"
          name="password"
          className="form-input"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          placeholder="Leave blank to keep current"
        />

        <label className="input-label" htmlFor="confirmPassword">Confirm Password</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          className="form-input"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          placeholder="Leave blank to keep current"
        />

        <button type="submit" className="btn auth-submit" disabled={status.saving}>
          {status.saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
