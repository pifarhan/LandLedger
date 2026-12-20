import React from "react";
const API =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
async function request(path, { token, body, headers = {}, ...options } = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(!isForm && body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error?.message || "Request could not be completed.");
  const txId = response.headers.get("X-Fabric-Tx-Id");
  if (txId)
    window.dispatchEvent(new CustomEvent("fabric-commit", { detail: txId }));
  return data;
}

const shortHash = (hash = "") =>
  hash ? `${hash.slice(0, 10)}...${hash.slice(-6)}` : "—";
const titleCase = (value = "") =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateText = (date) =>
  date
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(date))
    : "—";

function Badge({ value }) {
  return (
    <span className={`badge ${String(value).toLowerCase()}`}>
      {titleCase(value)}
    </span>
  );
}
function Empty({ title, text }) {
  return (
    <div className="empty">
      <div className="empty-icon">⌁</div>
      <strong>{title}</strong>
      <span>{text}</span>
    </div>
  );
}
function Toast({ message, kind, onClose }) {
  if (!message) return null;
  return (
    <div className={`toast ${kind || ""}`}>
      <span>{kind === "error" ? "!" : "✓"}</span>
      <p>{message}</p>
      <button onClick={onClose}>×</button>
    </div>
  );
}

export { API, request, shortHash, titleCase, dateText, Badge, Empty, Toast };
