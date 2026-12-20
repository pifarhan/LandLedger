# LandLedger V19 | Validation report, revision 2

The test profile uses Linux x86-64, Node.js 24, a disposable PostgreSQL cluster, Fabric 2.5.12, channel land and JavaScript chaincode ll. The sandbox peer used a loopback-only local IP discovery adjustment. The normal installer verifies the standard release checksum. This test environment does not establish Windows or WSL2 compatibility.

| Check | Result | Evidence |
|---|---|---|
| Backend | 49 of 49 passed | [Test output](server/test-results-v19.txt) |
| JavaScript chaincode | 5 of 5 passed | [Unit output](fabric/two-org/unit-results.txt) |
| Separate legacy Go template | 3 of 3 passed | [Go output](fabric/chaincode/landrecords/unit-results.txt) |
| Frontend production build | Passed | [Build output](client/build-results.txt) |
| PostgreSQL plus Fabric | 2 of 2 passed | [Re-run](fabric/two-org/integration-r2.txt) |
| Chromium parcel transfer | Five distinct transaction receipts | [Original browser evidence](fabric/two-org/postgres-results.txt) |

## Interpretation

The API test uploaded a document after buyer acceptance. The old request returned HTTP 409 without changing the claimant. Rejection and renewed consent allowed completion. The competing-transfer test bypassed API serialisation and submitted separately endorsed updates on the same parcel version. One validated (0). The other failed the read-version check (11). Neither test estimates a production failure rate.

The first Chromium run registered WB-19-19 and transferred it to Buyer. Blocks 23 through 27 belong only to that run. The PostgreSQL claimant reference matched the on-chain owner. The final parcel and transfer transaction IDs matched. A new run should produce new IDs.

## Repeat from the project root

After the dependencies in [V19.md](V19.md) are installed, run each command separately. Keep the interactive demo stopped.

    npm test
    npm run build
    node --test fabric/two-org/chain.test.js
    (cd fabric/chaincode/landrecords && go test -v ./...)
    bash fabric/two-org/run.sh --pg-test
    bash rehearse.sh

The Go tests use a mock stub and require Go 1.21 or newer. The rehearsal requires Python Playwright with Chromium. Do not combine the contract counts with the 49 backend tests. No production deployment, independent institutional control, live RBIH/IPR query, real fraud model accuracy or verified legal ownership is claimed.
