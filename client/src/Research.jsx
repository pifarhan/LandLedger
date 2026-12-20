import React, { useEffect, useState } from "react";
import { request } from "./shared.jsx";
import { Stat } from "./Dashboard.jsx";
function Research({ token }) {
  const [evaluation, setEvaluation] = useState(null);
  const [fabric, setFabric] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([
      request("/research/evaluation", { token }),
      request("/fabric/status", { token }),
    ])
      .then(([e, f]) => active && (setEvaluation(e), setFabric(f)))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [token]);
  if (error)
    return (
      <section className="panel">
        <div className="form-error">{error}</div>
      </section>
    );
  if (!evaluation)
    return (
      <section className="panel">
        <div className="empty">
          <strong>Loading research evaluation…</strong>
        </div>
      </section>
    );
  const w = evaluation.controlledWorkflowEvaluation;
  const fr = evaluation.fraudRiskEvaluation;
  return (
    <>
      <section className="page-heading compact">
        <div>
          <p className="eyebrow">RESEARCH &amp; EVALUATION</p>
          <h1>Evidence, methodology and results</h1>
          <p>
            Official public land-administration data is kept separate from
            controlled transaction experiments.
          </p>
        </div>
        <span className={`status-pill ${fabric?.connected ? "ok" : "warn"}`}>
          {fabric?.connected ? "Fabric connected" : "Fabric not connected"}
        </span>
      </section>
      <section className="stats-grid">
        <Stat
          label="Official records"
          value={evaluation.officialDataset.records}
          help={`${evaluation.officialDataset.states.join(" · ")} · schema validated`}
          icon="▤"
          tone="mint"
        />
        <Stat
          label="Test scenarios"
          value={w.cases}
          help="Controlled workflow evaluation"
          icon="◇"
          tone="blue"
        />
        <Stat
          label="Precision"
          value={`${(w.precision * 100).toFixed(0)}%`}
          help="Conflict/workflow classification"
          icon="✓"
          tone="gold"
        />
        <Stat
          label="F1 score"
          value={`${(w.f1 * 100).toFixed(0)}%`}
          help="Controlled workflow evaluation"
          icon="↗"
          tone="rose"
        />
        <Stat
          label="Fraud-risk F1"
          value={`${(fr.f1 * 100).toFixed(0)}%`}
          help="Synthetic controlled cases only"
          icon="!"
          tone="blue"
        />
      </section>
      <section className="dashboard-grid research-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">METHODOLOGY</p>
              <h2>Two-layer validation</h2>
            </div>
          </div>
          <div className="method-flow">
            <div>
              <b>01</b>
              <span>Official public data</span>
              <small>
                DILRMP CLR snapshot provides real land-administration context
                and provenance.
              </small>
            </div>
            <div>
              <b>02</b>
              <span>Normalization</span>
              <small>
                Common fields are normalized for schema validation and analysis.
              </small>
            </div>
            <div>
              <b>03</b>
              <span>Controlled experiments</span>
              <small>
                Valid transfers, duplicate parcels, conflicting claimant claims
                and rejection paths are tested.
              </small>
            </div>
            <div>
              <b>04</b>
              <span>Blockchain audit</span>
              <small>
                Approved events can be persisted through Hyperledger Fabric when
                Fabric mode is enabled.
              </small>
            </div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">FABRIC STATUS</p>
              <h2>Ledger backend</h2>
            </div>
          </div>
          <div className="fabric-card">
            <div>
              <span>Mode</span>
              <b>{fabric?.mode || "—"}</b>
            </div>
            <div>
              <span>Connection</span>
              <b>{fabric?.connected ? "Connected" : "Not connected"}</b>
            </div>
            <div>
              <span>Channel</span>
              <b>{fabric?.channel || "landchannel"}</b>
            </div>
            <div>
              <span>Chaincode</span>
              <b>{fabric?.chaincode || "landrecords"}</b>
            </div>
          </div>
          <p className="info-note">
            {fabric?.endorsers
              ? "Required endorsements: " + fabric.endorsers.join(" + ")
              : "See the network setup guide for live Fabric mode."}
          </p>
        </section>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">CONTROLLED RESULTS</p>
            <h2>Classification matrix</h2>
          </div>
          <span className="count-chip">Ground truth known</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Result</th>
                <th>Interpretation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>True positives</td>
                <td>{w.truePositives}</td>
                <td>Expected conflict/workflow cases correctly detected</td>
              </tr>
              <tr>
                <td>True negatives</td>
                <td>{w.trueNegatives}</td>
                <td>Expected clean cases correctly accepted</td>
              </tr>
              <tr>
                <td>False positives</td>
                <td>{w.falsePositives}</td>
                <td>Clean cases incorrectly flagged</td>
              </tr>
              <tr>
                <td>False negatives</td>
                <td>{w.falseNegatives}</td>
                <td>Expected problem cases missed</td>
              </tr>
              <tr>
                <td>Recall</td>
                <td>{(w.recall * 100).toFixed(0)}%</td>
                <td>Controlled experiment only</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="info-note">{evaluation.note}</p>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">DOCUMENT INTELLIGENCE</p>
            <h2>Pre-ledger validation</h2>
          </div>
          <span className="count-chip">
            Tesseract OCR · PDF text extraction · pattern-based field checks
          </span>
        </div>
        <p className="info-note">
          Supported PDFs/images are processed using embedded PDF text extraction
          and Tesseract OCR when installed; parcel/name/area candidates are
          extracted using deterministic patterns, not a trained NER model. A
          review flag is a screening signal, not proof of fraud, and requires
          human review.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Signal</th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>OCR / PDF text extraction</td>
                <td>
                  Uses pdftotext for embedded PDF text; Tesseract OCR for
                  scans/images when the binary is installed.
                </td>
              </tr>
              <tr>
                <td>Pattern extraction</td>
                <td>
                  Regular-expression rules locate parcel/survey number,
                  claimant-name, area and address candidates; this is not
                  machine-learning NER.
                </td>
              </tr>
              <tr>
                <td>Anomaly rules</td>
                <td>
                  Flags suspicious terms, missing fields and parcel mismatches.
                </td>
              </tr>
              <tr>
                <td>ML risk</td>
                <td>
                  Logistic-regression risk signal combines duplicate, mismatch,
                  document and workflow features.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">RESEARCH CLAIM</p>
            <h2>What the system actually contributes</h2>
          </div>
        </div>
        <ul className="research-list">
          <li>
            <b>Document integrity:</b> SHA-256 fingerprints provide
            tamper-evident document references.
          </li>
          <li>
            <b>Authority-in-the-loop:</b> claimant-reference changes are
            recorded only after the configured workflow review; statutory title
            remains outside this prototype.
          </li>
          <li>
            <b>Pre-ledger screening:</b> Tesseract/PDF text extraction,
            deterministic pattern matching, cross-field consistency checks and
            explainable risk signals run before ledger commitment; this is not
            trained NER or proof of document authenticity.
          </li>
          <li>
            <b>Conflict screening:</b> duplicate parcel references, multiple
            active owners and repeated document hashes are surfaced for review.
          </li>
          <li>
            <b>Auditability:</b> ledger events provide a traceable history; a
            Fabric Gateway/chaincode path is supplied, but requires separate
            credentials, live deployment and reconciliation before production
            use.
          </li>
          <li>
            <b>Security evidence:</b> the repository includes automated control
            checks plus a threat model; these are not a penetration-test
            certificate.
          </li>
        </ul>
      </section>
    </>
  );
}

export { Research };
