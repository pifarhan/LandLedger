#!/usr/bin/env bash
set -e
umask 077
cd "$(dirname "$0")"
base=$PWD
work=$(mktemp -d "$base/run.XXXXXX")
echo "$work" >last
cd "$work"
for item in bin config builders; do ln -s "$base/$item" .; done
cp "$base"/{env.sh,start.sh,init.py,chain.js} .
source env.sh
trap 'if [ -f "$work/pids" ];then kill $(cat "$work/pids") 2>/dev/null || true;fi' EXIT
bash start.sh >start.log 2>&1 &
# Wait for all local listeners before sending channel requests.
python3 - <<'CHECK'
import socket,time,sys
for port in (7050,7051,8051):
    for attempt in range(90):
        try:
            with socket.create_connection(("127.0.0.1",port),timeout=1):break
        except OSError:time.sleep(0.5)
    else:sys.exit(f"Port {port} unavailable. Check start.log, ord.log, r.log and l.log.")
CHECK
sleep 1
org r 7051
peer channel create -o 127.0.0.1:7050 --tls --cafile "$ORDERER_CA" -c land -f land.tx --outputBlock land.block
echo '{"address":"127.0.0.1:9999","dial_timeout":"10s","tls_required":false}' >connection.json
echo '{"type":"ccaas","label":"ll_1","path":""}' > metadata.json
tar czf code.tar.gz connection.json
tar czf pack.tgz metadata.json code.tar.gz
id=$(peer lifecycle chaincode calculatepackageid pack.tgz)
node chain.js "$id" >chain.log 2>&1 &
echo $! >>pids
opts=( -o 127.0.0.1:7050 --tls --cafile "$ORDERER_CA" -C land -n ll -v 1 --sequence 1 --signature-policy "AND('RMSP.peer','LMSP.peer')" )
for x in r l;do
 if [ "$x" = r ];then org r 7051;else org l 8051;fi
 peer channel join -b land.block
 configtxgen -profile App -channelID land -asOrg "$CORE_PEER_LOCALMSPID" -outputAnchorPeersUpdate "$x.tx"
 peer channel update -o 127.0.0.1:7050 --tls --cafile "$ORDERER_CA" -c land -f "$x.tx"
 sleep 1
 peer lifecycle chaincode install pack.tgz
 peer lifecycle chaincode approveformyorg "${opts[@]}" --package-id "$id"
done
sleep 2
LCA=$CORE_PEER_TLS_ROOTCERT_FILE; org r 7051
peer lifecycle chaincode commit "${opts[@]}" --peerAddresses 127.0.0.1:7051 --peerAddresses 127.0.0.1:8051 --tlsRootCertFiles "$CORE_PEER_TLS_ROOTCERT_FILE" --tlsRootCertFiles "$LCA"
sleep 9
org r 7051
peer lifecycle chaincode querycommitted -C land -n ll
source "$base"/profile.sh
if [[ ${1:-} == --pg* ]]; then source "$base/database.sh"; fi
echo "Ready. In another terminal run: source $PWD/api.env"
if [[ ${1:-} == --test || ${1:-} == --pg-test ]]; then
  cd "$base/../../server"
  node --test scripts/two-org.test.js
  exit 0
fi
if [[ ${1:-} == --pg-demo ]]; then
  cd "$base/../../server"
  export BOOTSTRAP_AUTHORITY_NAME="Demo Reviewer" BOOTSTRAP_AUTHORITY_EMAIL=reviewer@example.org
  export BOOTSTRAP_AUTHORITY_PASSWORD=$(openssl rand -hex 16)
  echo "Temporary reviewer login: $BOOTSTRAP_AUTHORITY_EMAIL   $BOOTSTRAP_AUTHORITY_PASSWORD"
  node src/server.js &
  api=$!; echo "$api" >> "$work/pids"
  cd ../client
  node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort &
  ui=$!; echo "$ui" >> "$work/pids"
  wait -n "$api" "$ui"
  exit 0
fi
wait
