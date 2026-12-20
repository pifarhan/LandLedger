import React from "react";
import { titleCase, dateText, Badge, Empty } from "./shared.jsx";
function Stat({ label, value, help, icon, tone = "" }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value ?? "—"}</strong>
        <small>{help}</small>
      </div>
    </div>
  );
}

function PropertyTable({ properties, onSelect, allowRegister }) {
  return (
    <section className="panel property-panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow">PROPERTY REGISTER</p>
          <h2>Submitted claims in view</h2>
        </div>
        {allowRegister && (
          <button className="primary" onClick={allowRegister}>
            + Register property
          </button>
        )}
      </div>
      {properties.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Parcel & property</th>
                <th>Claimant (self-reported)</th>
                <th>Land type</th>
                <th>Review state</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {properties.map((property) => (
                <tr key={property.id} onClick={() => onSelect(property)}>
                  <td>
                    <b>{property.title}</b>
                    <small>
                      {property.parcelNumber} · {property.address}
                    </small>
                  </td>
                  <td>{property.ownerName}</td>
                  <td>
                    {property.landType}
                    <small>{property.areaSqm} sq m</small>
                  </td>
                  <td>
                    <Badge value={property.status} />
                  </td>
                  <td>
                    <button className="row-action">View →</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="No submitted claims found"
          text="Submit a claim to begin the application workflow."
        />
      )}
    </section>
  );
}

function Dashboard({
  user,
  properties,
  transfers,
  analytics,
  onSelect,
  onRegister,
}) {
  const owned = properties.filter((item) => item.ownerId === user.id);
  const pendingTransfers = transfers.filter((item) =>
    ["PROPOSED", "ACCEPTED"].includes(item.status),
  );
  const authority = ["authority", "admin"].includes(user.role);
  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">
            {authority
              ? "AUTHORITY COMMAND CENTER"
              : `${titleCase(user.role)} WORKSPACE`}
          </p>
          <h1>Good day, {user.name.split(" ")[0]}.</h1>
          <p>
            Here is the current application-workflow view. Submitted claims are
            not legal title records.
          </p>
        </div>
        <div className="ledger-pill">
          <span
            className={
              analytics?.integrity?.valid ? "ledger-dot healthy" : "ledger-dot"
            }
          ></span>
          <div>
            <b>Audit ledger</b>
            <small>
              {analytics?.integrity?.valid
                ? `${analytics.integrity.checkedBlocks} blocks verified`
                : "Local audit mode"}
            </small>
          </div>
        </div>
      </section>
      <section className="stats-grid">
        <Stat
          label={
            authority ? "Submitted property claims" : "Claims you submitted"
          }
          value={authority ? analytics?.summary?.totalProperties : owned.length}
          help={
            authority
              ? `${analytics?.summary?.approvedProperties || 0} workflow-reviewed`
              : `${owned.filter((x) => x.status === "APPROVED").length} workflow-reviewed`
          }
          icon="⌂"
          tone="mint"
        />
        <Stat
          label={authority ? "Awaiting review" : "Transfer activity"}
          value={
            authority
              ? analytics?.summary?.pendingApprovals
              : pendingTransfers.length
          }
          help={
            authority
              ? "Require an authority workflow decision"
              : "Open proposals in your inbox"
          }
          icon="◌"
          tone="gold"
        />
        <Stat
          label={authority ? "Integrity flags" : "Available history"}
          value={
            authority
              ? analytics?.conflicts?.totalFlags
              : owned.reduce((n, p) => n + (p.documents?.length || 0), 0)
          }
          help={
            authority
              ? "Duplicates or claims to inspect"
              : "Documents secured off-chain"
          }
          icon="◇"
          tone="rose"
        />
        <Stat
          label="Ledger entries"
          value={analytics?.summary?.ledgerBlocks || "—"}
          help="Tamper-evident event chain"
          icon="↗"
          tone="blue"
        />
      </section>
      <section className="dashboard-grid">
        <PropertyTable
          properties={properties.slice(0, 6)}
          onSelect={onSelect}
          allowRegister={
            ["owner", "seller", "authority", "admin"].includes(user.role)
              ? onRegister
              : null
          }
        />
        <Activity events={analytics?.recentActivity || []} />
      </section>
    </>
  );
}

function Activity({ events }) {
  return (
    <aside className="panel activity">
      <div className="panel-head">
        <div>
          <p className="eyebrow">LEDGER ACTIVITY</p>
          <h2>Recent events</h2>
        </div>
      </div>
      {events.length ? (
        <ol>
          {events.map((event) => (
            <li key={`${event.id}-${event.blockHash}`}>
              <span className="timeline-dot"></span>
              <div>
                <b>{titleCase(event.action)}</b>
                <p>
                  {event.entityType} #{event.entityId}
                </p>
                <small>{dateText(event.timestamp)}</small>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <Empty title="No ledger entries" text="Actions will appear here." />
      )}
    </aside>
  );
}

export { Stat, PropertyTable, Dashboard, Activity };
