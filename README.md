# LandLedger V19 | Team 46

A single-host demonstration of parcel registration and property transfer with two Hyperledger Fabric organisations. All demonstration claims and accounts are synthetic. A change to the application claimant has no statutory effect.

## Run the project

Start with the [Windows and Linux guide](V19.md). Install the listed prerequisites, then launch Start-V19.cmd on Windows or run the following from a fresh Linux checkout under your home directory.

    bash fabric/two-org/install.sh
    bash fabric/two-org/run.sh --pg-demo

After startup, visit http://127.0.0.1:5173. Use the temporary reviewer login printed by the launcher. Register a claimant and a buyer. Submit a parcel, approve it, propose a transfer, accept it and finalise it. Check the buyer’s property list and transaction history. Stop with Ctrl+C. A new launch starts an empty lab.

## Where to look

- [Browser client](client/src/main.jsx) coordinates separate dashboard, login, parcel, transfer, data and research components.
- [Workflow](server/src/services/fabricWorkflow.js) stages PostgreSQL writes, journals pending operations and records ledger receipts. A database and a blockchain cannot share this local commit. An uncertain operation needs manual reconciliation.
- [JavaScript chaincode](fabric/two-org/chain.js) binds a transfer to the parcel revision and evidence digest. Both the registration office (RMSP) and land records office (LMSP) must endorse. Peer validation can reject a competing update.
- [Test report](TEST_REPORT.md) separates server, contract, integration and browser checks. The older Go contract is a separate template.
- [Source provenance](DATA_PROVENANCE.md) documents public reference material. [Archived documentation](docs/archive/) preserves older profiles and test counts for historical comparison.

## Limits

One operator controls both peers, the orderer and the chaincode service. Office credentials do not prove a citizen signed personally. The owner–parcel evidence dataset contains zero cases. Fraud modelling is synthetic only. RBIH and IPR connectors have no live validation. The portal directory and aggregate indicators are not proof of ownership.

Use a trusted machine and synthetic data only. Keep generated network keys, uploads, logs and database files private. The browser launcher does not publish or migrate data.
