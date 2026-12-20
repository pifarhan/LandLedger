import React, { useState } from "react";
import { request, shortHash, dateText, Badge, Empty } from "./shared.jsx";
function Transfers({ token, user, transfers, properties, refresh, toast }) {
  const [showForm, setShowForm] = useState(false);
  const [propertyId, setPropertyId] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const canCreate = ["owner", "seller"].includes(user.role);
  const owned = properties.filter(
    (property) =>
      property.ownerId === user.id && property.status === "APPROVED",
  );
  async function action(id, action, body = {}) {
    try {
      const result = await request(`/transfers/${id}/${action}`, {
        token,
        method: "POST",
        body,
      });
      toast(result.message || `Transfer ${action}ed.`);
      refresh();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await request("/transfers", {
        token,
        method: "POST",
        body: { propertyId, buyerEmail, notes },
      });
      toast(result.message);
      setShowForm(false);
      setPropertyId("");
      setBuyerEmail("");
      setNotes("");
      refresh();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="page-heading compact">
        <div>
          <p className="eyebrow">CLAIMANT WORKFLOW</p>
          <h1>Property transfers</h1>
          <p>
            Claimant-reference workflows require a seller proposal, buyer
            acceptance and authority workflow review; they do not perform
            statutory mutation.
          </p>
        </div>
        {canCreate && (
          <button className="primary" onClick={() => setShowForm(true)}>
            + Propose transfer
          </button>
        )}
      </section>
      <section className="panel transfers-panel">
        {transfers.length ? (
          <div className="transfer-list">
            {transfers.map((transfer) => (
              <article className="transfer-card" key={transfer.id}>
                <div className="transfer-main">
                  <div className="transfer-badge">⇄</div>
                  <div>
                    <div className="transfer-title">
                      <h3>
                        {transfer.property?.title ||
                          `Property #${transfer.propertyId}`}
                      </h3>
                      <Badge value={transfer.status} />
                    </div>
                    <p>
                      {transfer.property?.parcelNumber} ·{" "}
                      {transfer.property?.address}
                    </p>
                    <small>
                      From <b>{transfer.seller?.name || "Seller"}</b> to{" "}
                      <b>{transfer.buyer?.name || "Buyer"}</b> · initiated{" "}
                      {dateText(transfer.createdAt)}
                    </small>
                    {transfer.notes && (
                      <blockquote>{transfer.notes}</blockquote>
                    )}
                  </div>
                </div>
                <div className="transfer-actions">
                  {transfer.status === "PROPOSED" &&
                    transfer.buyerId === user.id && (
                      <button
                        className="primary"
                        onClick={() => action(transfer.id, "accept")}
                      >
                        Accept
                      </button>
                    )}
                  {transfer.status === "ACCEPTED" &&
                    ["authority", "admin"].includes(user.role) && (
                      <button
                        className="primary"
                        onClick={() => action(transfer.id, "finalize")}
                      >
                        Validate & finalize
                      </button>
                    )}
                  {["PROPOSED", "ACCEPTED"].includes(transfer.status) &&
                    (transfer.buyerId === user.id ||
                      ["authority", "admin"].includes(user.role)) && (
                      <button
                        className="secondary danger"
                        onClick={() =>
                          action(transfer.id, "reject", {
                            reason: "Rejected through portal.",
                          })
                        }
                      >
                        Reject
                      </button>
                    )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title="No transfers in view"
            text={
              canCreate
                ? "Choose an approved property to start a controlled transfer."
                : "New transfer proposals addressed to you will appear here."
            }
          />
        )}
      </section>
      {showForm && (
        <div className="modal-backdrop">
          <form className="modal transfer-form" onSubmit={submit}>
            <div className="modal-head">
              <div>
                <p className="eyebrow">NEW WORKFLOW</p>
                <h2>Propose transfer</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>
            <label>
              Verified property
              <select
                value={propertyId}
                onChange={(event) => setPropertyId(event.target.value)}
                required
              >
                <option value="">Select a workflow-reviewed claim</option>
                {owned.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.parcelNumber} — {property.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Registered buyer email
              <input
                type="email"
                value={buyerEmail}
                onChange={(event) => setBuyerEmail(event.target.value)}
                placeholder="buyer@example.in"
                required
              />
            </label>
            <label>
              Transfer note
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional reference or note for the authority"
              />
            </label>
            <p className="info-note">
              The buyer must accept before an authority can finalise this
              application's workflow state. This does not update the government
              title register or establish legal ownership.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Sending…" : "Send to buyer"} →
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function Authority({ token, properties, analytics, refresh, toast, onSelect }) {
  const pending = properties.filter(
    (property) => property.status === "PENDING",
  );
  const [integrity, setIntegrity] = useState(analytics?.integrity);
  async function verify() {
    try {
      const data = await request("/ledger/verify", { token });
      setIntegrity(data);
      toast(
        data.valid
          ? `Ledger verified: ${data.checkedBlocks} blocks are intact.`
          : "Ledger verification found an issue.",
        data.valid ? "" : "error",
      );
    } catch (error) {
      toast(error.message, "error");
    }
  }
  return (
    <>
      <section className="page-heading compact">
        <div>
          <p className="eyebrow">AUTHORIZED AUTHORITY PORTAL</p>
          <h1>Review & integrity control</h1>
          <p>
            Review self-submitted claims, investigate screening signals, and
            maintain the prototype audit chain.
          </p>
        </div>
        <button className="secondary" onClick={verify}>
          ⌁ Verify ledger
        </button>
      </section>
      <section className="authority-top">
        <div className="panel integrity-card">
          <span
            className={integrity?.valid ? "big-check healthy" : "big-check"}
          >
            {integrity?.valid ? "✓" : "!"}
          </span>
          <div>
            <p className="eyebrow">TAMPER CHECK</p>
            <h2>
              {integrity?.valid
                ? "Ledger integrity intact"
                : "Verification required"}
            </h2>
            <p>
              {integrity?.valid
                ? `${integrity.checkedBlocks} linked blocks recomputed successfully.`
                : "Run a verification to inspect the mock ledger chain."}
            </p>
          </div>
        </div>
        <div className="panel flag-card">
          <span className="flag-count">
            {analytics?.conflicts?.totalFlags ?? "—"}
          </span>
          <div>
            <p className="eyebrow">REVIEW SIGNALS</p>
            <h2>Conflict monitor</h2>
            <p>
              Duplicate parcels, active conflicting claimant claims, and
              repeated document fingerprints.
            </p>
          </div>
        </div>
      </section>
      <section className="authority-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">PENDING CLAIMS</p>
              <h2>Awaiting your decision</h2>
            </div>
            <span className="count-chip">{pending.length}</span>
          </div>
          {pending.length ? (
            <div className="review-list">
              {pending.map((property) => (
                <button key={property.id} onClick={() => onSelect(property)}>
                  <span>⌂</span>
                  <div>
                    <b>{property.title}</b>
                    <small>
                      {property.parcelNumber} · submitted by{" "}
                      {property.ownerName}
                    </small>
                  </div>
                  <Badge value="PENDING" />
                  <i>→</i>
                </button>
              ))}
            </div>
          ) : (
            <Empty
              title="All caught up"
              text="There are no pending property claims."
            />
          )}
        </section>
        <section className="panel conflict-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">ANALYTICS FLAGS</p>
              <h2>Potential conflicts</h2>
            </div>
          </div>
          <ConflictGroup
            title="Duplicate parcel references"
            flags={analytics?.conflicts?.duplicateParcels}
            render={(item) =>
              `${item.parcelNumber} · ${item.propertyIds.length} records`
            }
          />
          <ConflictGroup
            title="Multiple active owners"
            flags={analytics?.conflicts?.conflictingOwnership}
            render={(item) =>
              `${item.parcelNumber} · ${item.ownerNames.join(", ")}`
            }
          />
          <ConflictGroup
            title="Repeated document hashes"
            flags={analytics?.conflicts?.duplicateDocuments}
            render={(item) =>
              `${shortHash(item.sha256)} · ${item.propertyIds.length} properties`
            }
          />
        </section>
      </section>
    </>
  );
}

function ConflictGroup({ title, flags = [], render }) {
  return (
    <div className="conflict-group">
      <span>{title}</span>
      {flags.length ? (
        flags.map((item, index) => (
          <div className="conflict-item" key={`${title}-${index}`}>
            <i>!</i>
            <p>{render(item)}</p>
          </div>
        ))
      ) : (
        <p className="clear-item">No flags detected.</p>
      )}
    </div>
  );
}

export { Transfers, Authority, ConflictGroup };
