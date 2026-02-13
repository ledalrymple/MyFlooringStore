import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import PopupTemplate from "../components/layout/PopupTemplate";
import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";
import { apiPost } from "../utils/api";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showRegister, setShowRegister] = useState(false);
  const [registerForm, setRegisterForm] = useState({ name: "", email: "", password: "" });
  const [registerError, setRegisterError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await login(email, password);
    } catch (err) {
      setError("Login failed.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegisterError("");
    try {
      await apiPost("/api/auth/register", registerForm);
      setShowRegister(false);
      setEmail(registerForm.email);
      setPassword(registerForm.password);
    } catch (err) {
      setRegisterError("Registration failed.");
    }
  };

  return (
    <PageShell>
      <PageStack center>
        <PageHeader title="Ledalrymple Hub" subtitle="Family and household command center" />
        <div className="card" style={{ maxWidth: "420px", width: "100%" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <input
              className="input"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              className="input"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error && <div className="muted">{error}</div>}
            <button className="btn primary" type="submit">Sign In</button>
          </form>
          <button className="btn ghost" style={{ marginTop: "0.75rem" }} onClick={() => setShowRegister(true)}>
            First-time owner? Create account
          </button>
        </div>
      </PageStack>

      <PopupTemplate
        visible={showRegister}
        title="Create Owner Account"
        onClose={() => setShowRegister(false)}
        actions={
          <>
            <button className="btn ghost" type="button" onClick={() => setShowRegister(false)}>
              Cancel
            </button>
            <button className="btn primary" type="submit" form="register-form">
              Create
            </button>
          </>
        }
      >
        <form id="register-form" onSubmit={handleRegister} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
          <input
            className="input"
            placeholder="Full name"
            value={registerForm.name}
            onChange={(e) => setRegisterForm((p) => ({ ...p, name: e.target.value }))}
            required
          />
          <input
            className="input"
            type="email"
            placeholder="Email"
            value={registerForm.email}
            onChange={(e) => setRegisterForm((p) => ({ ...p, email: e.target.value }))}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Password"
            value={registerForm.password}
            onChange={(e) => setRegisterForm((p) => ({ ...p, password: e.target.value }))}
            required
          />
          {registerError && <div className="muted">{registerError}</div>}
        </form>
      </PopupTemplate>
    </PageShell>
  );
}
