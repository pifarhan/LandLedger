import React, { useEffect, useState } from "react";
import {
  API,
  request,
  shortHash,
  titleCase,
  dateText,
  Badge,
} from "./shared.jsx";
function PropertyDetail({ property, token, onClose, refresh, toast, user }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [reason, setReason] = useState("");
  const [uploading, setUploading] = useState(false);
  const authority = ["authority", "admin"].includes(user.role);
  useEffect(() => {
    let active = true;
    request(`/properties/${property.id}/history`, { token })
      .then((data) => active && setHistory(data.history))
      .catch((error) => toast(error.message, "error"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [property.id, token]);
  async function review(decision) {
    setReviewing(true);
    try {
      const data = await request(`/properties/${property.id}/review`, {
        token,
        method: "POST",
        body: { decision, reason },
      });
      toast(data.message);
      refresh();
      onClose();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setReviewing(false);
    }
  }
  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("document", file);
    try {
      const data = await request(`/properties/${property.id}/documents`, {
        token,
        method: "POST",
        body: form,
      });
      toast(
        `Document secured with SHA-256 ${shortHash(data.document.sha256)}.`,
      );
      refresh();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="drawer"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="drawer-top">
          <div>
            <p className="eyebrow">PARCEL {property.parcelNumber}</p>
            <h2>{property.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="drawer-section key-grid">
          <div>
            <span>Claimant (self-reported)</span>
            <b>{property.ownerName}</b>
          </div>
          <div>
            <span>Application workflow</span>
            <Badge value={property.status} />
          </div>
          <div>
            <span>Land classification</span>
            <b>{property.landType}</b>
          </div>
          <div>
            <span>Area</span>
            <b>{property.areaSqm} sq m</b>
          </div>
        </div>
        <div className="drawer-section">
          <span className="label">Title / identity boundary</span>
          <p>
            This record is user-submitted. Claimant identity and statutory legal
            title are not verified by this prototype. Workflow approval is not a
            land-registry title decision.
          </p>
        </div>
        <div className="drawer-section">
          <span className="label">Self-reported parcel location</span>
          <p>{property.address}</p>
        </div>
        <div className="drawer-section">
          <div className="split-title">
            <div>
              <span className="label">Off-chain documents</span>
              <p>SHA-256 fingerprints are written to the ledger.</p>
            </div>
            {(property.ownerId === user.id || authority) && (
              <label className="upload-button">
                {uploading ? "Hashing…" : "+ Add document"}
                <input type="file" onChange={upload} />
              </label>
            )}
          </div>
          {property.documents?.length ? (
            <div className="documents">
              {property.documents.map((document) => (
                <div className="document" key={document.id}>
                  <span className="doc-icon">▤</span>
                  <div>
                    <b>{document.fileName}</b>
                    <small>
                      SHA-256 {shortHash(document.sha256)} · validation{" "}
                      {document.validationStatus || "REVIEW"}{" "}
                      {document.validation?.semanticScore !== undefined
                        ? `· score ${Math.round(document.validation.semanticScore * 100)}%`
                        : ""}
                    </small>
                  </div>
                  <a
                    href={`${API}/documents/${document.id}/download`}
                    onClick={(event) => {
                      event.preventDefault();
                      toast(
                        "Downloads require the signed API session; use the API route with your token for this prototype.",
                        "error",
                      );
                    }}
                  >
                    View
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No document has been uploaded yet.</p>
          )}
        </div>
        {authority && property.status === "PENDING" && (
          <div className="review-box">
            <span className="label">Authority decision</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional review note or rejection reason"
            />
            <div>
              <button
                className="secondary danger"
                disabled={reviewing}
                onClick={() => review("REJECTED")}
              >
                Reject
              </button>
              <button
                className="primary"
                disabled={reviewing}
                onClick={() => review("APPROVED")}
              >
                {reviewing ? "Saving…" : "Approve property"}
              </button>
            </div>
          </div>
        )}
        <div className="drawer-section history">
          <span className="label">Tamper-evident history</span>
          {loading ? (
            <p className="muted">Loading history…</p>
          ) : history.length ? (
            <ol>
              {history.map((event) => (
                <li key={`${event.id}-${event.blockHash}`}>
                  <span></span>
                  <div>
                    <b>{titleCase(event.action)}</b>
                    <small>
                      {dateText(event.timestamp)} ·{" "}
                      {event.payload?.fabric
                        ? "Fabric block " +
                          event.payload.fabric.block +
                          " · Tx " +
                          shortHash(event.payload.fabric.txId)
                        : "local block " + shortHash(event.blockHash)}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">No events recorded.</p>
          )}
        </div>
      </aside>
    </div>
  );
}

function RegisterModal({ token, close, refresh, toast }) {
  const [busy, setBusy] = useState(false);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [subDistricts, setSubDistricts] = useState([]);
  const [districtMode, setDistrictMode] = useState("select");
  const [subDistrictMode, setSubDistrictMode] = useState("select");
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [form, setForm] = useState({
    parcelNumber: "",
    title: "",
    address: "",
    areaSqm: "",
    landType: "Residential",
    stateCode: "",
    stateName: "",
    districtName: "",
    districtSourceLgdCode: "",
    subDistrictName: "",
    subDistrictSourceLgdCode: "",
  });
  const [file, setFile] = useState(null);
  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  useEffect(() => {
    let active = true;
    request("/abdb/states", { token })
      .then((result) => active && setStates(result.states || []))
      .catch(
        (error) =>
          active &&
          toast(
            `Administrative data could not be loaded: ${error.message}`,
            "error",
          ),
      );
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    let active = true;
    setDistricts([]);
    setSubDistricts([]);
    if (!form.stateCode)
      return () => {
        active = false;
      };
    setLoadingAdmin(true);
    request(`/abdb/districts?state=${encodeURIComponent(form.stateCode)}`, {
      token,
    })
      .then((result) => active && setDistricts(result.districts || []))
      .catch((error) => active && toast(error.message, "error"))
      .finally(() => active && setLoadingAdmin(false));
    return () => {
      active = false;
    };
  }, [token, form.stateCode]);

  useEffect(() => {
    let active = true;
    setSubDistricts([]);
    if (!form.stateCode || !form.districtName || districtMode === "manual")
      return () => {
        active = false;
      };
    request(
      `/abdb/subdistricts?state=${encodeURIComponent(form.stateCode)}&district=${encodeURIComponent(form.districtName)}&limit=2000`,
      { token },
    )
      .then((result) => active && setSubDistricts(result.records || []))
      .catch((error) => active && toast(error.message, "error"));
    return () => {
      active = false;
    };
  }, [token, form.stateCode, form.districtName, districtMode]);

  function changeState(event) {
    const stateCode = event.target.value;
    const state = states.find((item) => item.code === stateCode);
    setDistrictMode("select");
    setSubDistrictMode("select");
    setForm((current) => ({
      ...current,
      stateCode,
      stateName: state?.name || "",
      districtName: "",
      districtSourceLgdCode: "",
      subDistrictName: "",
      subDistrictSourceLgdCode: "",
    }));
  }
  function changeDistrict(event) {
    const value = event.target.value;
    if (value === "__manual__") {
      setDistrictMode("manual");
      setSubDistrictMode("manual");
      setForm((current) => ({
        ...current,
        districtName: "",
        districtSourceLgdCode: "",
        subDistrictName: "",
        subDistrictSourceLgdCode: "",
      }));
      return;
    }
    const district = districts.find(
      (item) => String(item.sourceFeatureId) === value,
    );
    setDistrictMode("select");
    setSubDistrictMode("select");
    setForm((current) => ({
      ...current,
      districtName: district?.districtName || "",
      districtSourceLgdCode: district?.sourceDistrictLgdCode || "",
      subDistrictName: "",
      subDistrictSourceLgdCode: "",
    }));
  }
  function changeSubDistrict(event) {
    const value = event.target.value;
    if (value === "__manual__") {
      setSubDistrictMode("manual");
      setForm((current) => ({
        ...current,
        subDistrictName: "",
        subDistrictSourceLgdCode: "",
      }));
      return;
    }
    const selected = subDistricts.find(
      (item) => String(item.sourceFeatureId) === value,
    );
    setSubDistrictMode("select");
    setForm((current) => ({
      ...current,
      subDistrictName: selected?.subDistrictName || "",
      subDistrictSourceLgdCode: selected?.sourceSubDistrictLgdCode || "",
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (file) data.append("document", file);
    try {
      const result = await request("/properties", {
        token,
        method: "POST",
        body: data,
      });
      toast(result.message);
      refresh();
      close();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  const selectedState = states.find((item) => item.code === form.stateCode);
  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">NEW SUBMISSION</p>
            <h2>Submit a property claim</h2>
          </div>
          <button type="button" className="icon-button" onClick={close}>
            ×
          </button>
        </div>
        <p className="muted">
          This is a self-reported claim for workflow review. It does not prove
          identity or legal title. The official ABDB hierarchy is used only to
          match administrative location.
        </p>
        <div className="form-grid">
          <label className="span-2">
            State / Union Territory
            <select value={form.stateCode} onChange={changeState} required>
              <option value="">Select State / UT</option>
              {states.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name} ({state.type})
                </option>
              ))}
            </select>
          </label>
          <label className="span-2">
            District
            {districtMode === "select" ? (
              <select
                value={
                  districts.find(
                    (d) =>
                      d.districtName === form.districtName &&
                      String(d.sourceDistrictLgdCode || "") ===
                        String(form.districtSourceLgdCode || ""),
                  )?.sourceFeatureId || ""
                }
                onChange={changeDistrict}
                required
                disabled={!form.stateCode || loadingAdmin}
              >
                <option value="">
                  {loadingAdmin ? "Loading districts…" : "Select district"}
                </option>
                {districts.map((district) => (
                  <option
                    key={district.sourceFeatureId}
                    value={district.sourceFeatureId}
                  >
                    {district.districtName}
                    {district.sourceDistrictLgdCode
                      ? ` · LGD ${district.sourceDistrictLgdCode}`
                      : ""}
                  </option>
                ))}
                <option value="__manual__">
                  District not listed — enter manually
                </option>
              </select>
            ) : (
              <input
                value={form.districtName}
                onChange={set("districtName")}
                placeholder="Enter district exactly as on source document"
                required
              />
            )}
          </label>
          {form.districtName && districtMode === "select" && (
            <label className="span-2">
              Sub-District / Tehsil / Taluk
              {subDistrictMode === "select" ? (
                <select
                  value={
                    subDistricts.find(
                      (item) =>
                        item.subDistrictName === form.subDistrictName &&
                        String(item.sourceSubDistrictLgdCode || "") ===
                          String(form.subDistrictSourceLgdCode || ""),
                    )?.sourceFeatureId || ""
                  }
                  onChange={changeSubDistrict}
                >
                  <option value="">Optional — select sub-district</option>
                  {subDistricts.map((item) => (
                    <option
                      key={item.sourceFeatureId}
                      value={item.sourceFeatureId}
                    >
                      {item.subDistrictName}
                      {item.sourceSubDistrictLgdCode
                        ? ` · LGD ${item.sourceSubDistrictLgdCode}`
                        : ""}
                    </option>
                  ))}
                  <option value="__manual__">
                    Not listed — enter manually
                  </option>
                </select>
              ) : (
                <input
                  value={form.subDistrictName}
                  onChange={set("subDistrictName")}
                  placeholder="Enter sub-district / tehsil name"
                />
              )}
            </label>
          )}
          {form.districtName && districtMode === "manual" && (
            <label className="span-2">
              Sub-District / Tehsil / Taluk (optional)
              <input
                value={form.subDistrictName}
                onChange={set("subDistrictName")}
                placeholder="Enter administrative area"
              />
            </label>
          )}
          <label>
            Parcel / Survey number
            <input
              value={form.parcelNumber}
              onChange={set("parcelNumber")}
              placeholder="Enter identifier exactly as shown on source record"
              required
              maxLength="120"
            />
          </label>
          <label>
            Land type
            <select value={form.landType} onChange={set("landType")}>
              <option>Residential</option>
              <option>Commercial</option>
              <option>Agricultural</option>
              <option>Industrial</option>
              <option>Mixed use</option>
              <option>Other</option>
            </select>
          </label>
          <label className="span-2">
            Property description
            <input
              value={form.title}
              onChange={set("title")}
              placeholder="Description shown in supporting record"
              required
              maxLength="160"
            />
          </label>
          <label className="span-2">
            Self-reported location / address
            <textarea
              value={form.address}
              onChange={set("address")}
              placeholder="Survey number, mouza/locality, post office, PIN, town/city"
              required
              maxLength="1000"
            />
          </label>
          <label>
            Area in sq m
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.areaSqm}
              onChange={set("areaSqm")}
              required
            />
          </label>
          <label>
            Supporting record{" "}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.json"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </label>
        </div>
        {selectedState && (
          <p className="info-note">
            State/UT matched against the Survey of India administrative
            reference: {selectedState.name}. ABDB does not contain private
            ownership or title details. Where the local area is not present in
            ABDB, the application marks it for manual review.
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={busy || !form.stateCode || !form.districtName}
          >
            {busy ? "Securing record…" : "Submit claim for review"} →
          </button>
        </div>
      </form>
    </div>
  );
}

export { PropertyDetail, RegisterModal };
