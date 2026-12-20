import React, { useEffect, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { request, titleCase, Toast } from "./shared.jsx";
import { Login } from "./Login.jsx";
import { PropertyTable, Dashboard } from "./Dashboard.jsx";
import { PropertyDetail, RegisterModal } from "./Property.jsx";
import { Transfers, Authority } from "./Transactions.jsx";
import { DataSources } from "./DataSources.jsx";
import { Research } from "./Research.jsx";
function App() {
  const [receipt, setReceipt] = useState("");
  useEffect(() => {
    const onCommit = (event) => setReceipt(event.detail);
    window.addEventListener("fabric-commit", onCommit);
    return () => window.removeEventListener("fabric-commit", onCommit);
  }, []);
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("landledger-session") || "null");
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState("overview");
  const [properties, setProperties] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selected, setSelected] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const user = session?.user;
  const authority = ["authority", "admin"].includes(user?.role);
  const toast = (message, kind = "") => {
    setNotice({ message, kind });
    window.setTimeout(() => setNotice(null), 5000);
  };
  const refresh = async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const [props, txns, stats] = await Promise.all([
        request("/properties", { token: session.token }),
        request("/transfers", { token: session.token }),
        authority
          ? request("/analytics/overview", { token: session.token })
          : Promise.resolve(null),
      ]);
      setProperties(props.properties);
      setTransfers(txns.transfers);
      setAnalytics(stats);
    } catch (error) {
      if (/session|Sign in|token/i.test(error.message)) logout();
      else toast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    refresh();
  }, [session?.token]);
  function login(data) {
    localStorage.setItem("landledger-session", JSON.stringify(data));
    setSession(data);
  }
  function logout() {
    setReceipt("");
    localStorage.removeItem("landledger-session");
    setSession(null);
    setProperties([]);
    setTransfers([]);
    setAnalytics(null);
  }
  const nav = useMemo(
    () => [
      { id: "overview", label: "Overview", icon: "⌂" },
      { id: "properties", label: "Properties", icon: "▦" },
      { id: "transfers", label: "Transfers", icon: "⇄" },
      ...(authority
        ? [{ id: "authority", label: "Authority portal", icon: "◇" }]
        : []),
      { id: "data", label: "Official data", icon: "◫" },
      { id: "research", label: "Research & results", icon: "◎" },
    ],
    [authority],
  );
  if (!session) return <Login onLogin={login} />;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">▦</div>
          <span>LandLedger</span>
        </div>
        {receipt && (
          <details
            style={{
              padding: "12px",
              overflowWrap: "anywhere",
              fontSize: "12px",
            }}
          >
            <summary>Latest Fabric commit</summary>
            <code>{receipt}</code>
          </details>
        )}
        <div className="sidebar-label">WORKSPACE</div>
        <nav>
          {nav.map((item) => (
            <button
              className={page === item.id ? "active" : ""}
              key={item.id}
              onClick={() => setPage(item.id)}
            >
              <i>{item.icon}</i>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer"></div>
        <div className="prototype-note">
          <span>◒</span>
          <p>
            <b>Hybrid evaluation mode</b>Official public data linked
            <br />
            Transactions remain controlled tests
          </p>
        </div>
        <button className="profile" onClick={logout}>
          <span>{user.name.slice(0, 1)}</span>
          <div>
            <b>{user.name}</b>
            <small>{titleCase(user.role)}</small>
          </div>
          <i>↗</i>
        </button>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">▦ LandLedger</div>
          <div className="prototype-banner">
            Academic prototype · official aggregate data + user-submitted claims
          </div>
          <button
            className="notification"
            onClick={() =>
              toast(
                "Notifications are represented by the activity ledger in this prototype.",
              )
            }
          >
            ◌
            <em>
              {authority
                ? properties.filter((p) => p.status === "PENDING").length
                : transfers.filter(
                    (t) => t.status === "PROPOSED" && t.buyerId === user.id,
                  ).length}
            </em>
          </button>
        </header>
        <div className="content">
          {loading && <div className="loading-line"></div>}
          {page === "overview" && (
            <Dashboard
              user={user}
              properties={properties}
              transfers={transfers}
              analytics={analytics}
              onSelect={setSelected}
              onRegister={() => setRegistering(true)}
            />
          )}{" "}
          {page === "properties" && (
            <>
              <section className="page-heading compact">
                <div>
                  <p className="eyebrow">PROPERTY MANAGEMENT</p>
                  <h1>Land records</h1>
                  <p>
                    Submitted property claims, review state, document
                    fingerprints, and event history.
                  </p>
                </div>
                {["owner", "seller", "authority", "admin"].includes(
                  user.role,
                ) && (
                  <button
                    className="primary"
                    onClick={() => setRegistering(true)}
                  >
                    + Register property
                  </button>
                )}
              </section>
              <PropertyTable properties={properties} onSelect={setSelected} />
            </>
          )}{" "}
          {page === "transfers" && (
            <Transfers
              token={session.token}
              user={user}
              transfers={transfers}
              properties={properties}
              refresh={refresh}
              toast={toast}
            />
          )}{" "}
          {page === "authority" && authority && (
            <Authority
              token={session.token}
              properties={properties}
              analytics={analytics}
              refresh={refresh}
              toast={toast}
              onSelect={setSelected}
            />
          )}{" "}
          {page === "data" && <DataSources token={session.token} user={user} />}{" "}
          {page === "research" && <Research token={session.token} />}{" "}
        </div>
      </main>
      {selected && (
        <PropertyDetail
          property={selected}
          token={session.token}
          user={user}
          onClose={() => setSelected(null)}
          refresh={refresh}
          toast={toast}
        />
      )}{" "}
      {registering && (
        <RegisterModal
          token={session.token}
          close={() => setRegistering(false)}
          refresh={refresh}
          toast={toast}
        />
      )}
      <Toast {...notice} onClose={() => setNotice(null)} />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
