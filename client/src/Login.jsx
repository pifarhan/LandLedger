import React, { useState } from "react";
import { request } from "./shared.jsx";
function Login({ onLogin }) {
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [role, setRole] = useState("owner");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "register" ? "/auth/register" : "/auth/login";
      const body =
        mode === "register"
          ? { name, role, email, password }
          : { email, password };
      onLogin(await request(path, { method: "POST", body }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-shell">
      <section className="login-aside">
        <div className="brand">
          <div className="brand-mark">▦</div>
          <span>LandLedger</span>
        </div>
        <div className="login-hero">
          <p className="eyebrow">ACADEMIC BLOCKCHAIN PROTOTYPE</p>
          <h1>
            Clear records.
            <br />
            <i>Accountable</i> workflows.
          </h1>
          <p>
            Manage self-submitted property claims, document integrity, authority
            workflow review, and an auditable transaction history.
          </p>
        </div>
        <div className="chain-preview">
          <span>SUBMISSION</span>
          <b>→</b>
          <span>REVIEW</span>
          <b>→</b>
          <span>WORKFLOW</span>
          <b>→</b>
          <span>AUDIT</span>
        </div>
        <small>
          Academic research prototype. Not a government land registry or proof
          of legal title.
        </small>
      </section>
      <section className="login-card-wrap">
        <form className="login-card" onSubmit={submit}>
          <p className="eyebrow">
            {mode === "register" ? "CREATE AN ACCOUNT" : "WELCOME BACK"}
          </p>
          <h2>
            {mode === "register"
              ? "Register your account"
              : "Sign in to your portal"}
          </h2>
          <p className="muted">
            {mode === "register"
              ? "Create an owner, buyer, or seller account. Authority accounts must be provisioned separately by the organisation."
              : "Use your registered email and password."}
          </p>
          {mode === "register" && (
            <>
              <label>
                Full name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  minLength="2"
                  maxLength="120"
                  required
                />
              </label>
              <label>
                Account type
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="owner">Property claimant</option>
                  <option value="seller">Seller</option>
                  <option value="buyer">Buyer</option>
                </select>
              </label>
            </>
          )}
          <label>
            Email
            <input
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={mode === "register" ? 12 : 1}
              required
            />
          </label>
          {mode === "register" && (
            <p className="info-note">
              Registration records your submitted identity details only. It does
              not verify identity, land ownership, or legal title. Use at least
              12 characters, with upper-case, lower-case, and a number.
            </p>
          )}
          {error && <div className="form-error">{error}</div>}
          <button className="primary full" disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "register"
                ? "Create account"
                : "Sign in securely"}{" "}
            <span>→</span>
          </button>
          <button
            type="button"
            className="secondary full"
            disabled={busy}
            onClick={() => {
              setMode(mode === "register" ? "signin" : "register");
              setError("");
            }}
          >
            {mode === "register" ? "Back to sign in" : "Create a new account"}
          </button>
        </form>
      </section>
    </main>
  );
}

export { Login };
