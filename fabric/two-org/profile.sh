# Sourced only by run.sh after channel creation.
export FABRIC_MODE=fabric FABRIC_PROFILE=two-org FABRIC_CHANNEL=land FABRIC_CHAINCODE=ll
export FABRIC_MSP_ID=RMSP FABRIC_AUTHORITY_MSP_ID=LMSP
export FABRIC_PEER_ENDPOINT=127.0.0.1:7051 FABRIC_TLS_SERVER_NAME=peer0.r.test
export FABRIC_TLS_CERT="$CORE_PEER_TLS_ROOTCERT_FILE"
r=$PWD/crypto-config/peerOrganizations/r.test/users/User1@r.test/msp
l=$PWD/crypto-config/peerOrganizations/l.test/users/User1@l.test/msp
export FABRIC_IDENTITY_CERT=$(find "$r/signcerts" -type f | head -1)
export FABRIC_IDENTITY_KEY_DIR="$r/keystore"
export FABRIC_AUTHORITY_IDENTITY_CERT=$(find "$l/signcerts" -type f | head -1)
export FABRIC_AUTHORITY_IDENTITY_KEY_DIR="$l/keystore"
export FABRIC_REFERENCE_HMAC_SECRET=$(openssl rand -hex 32)
export JWT_SECRET=$(openssl rand -hex 32)
export DATABASE_MODE=mock FABRIC_DATA_FILE="$PWD/store.json" UPLOAD_DIR="$PWD/uploads"
for var in FABRIC_MODE FABRIC_PROFILE FABRIC_CHANNEL FABRIC_CHAINCODE FABRIC_MSP_ID FABRIC_AUTHORITY_MSP_ID FABRIC_PEER_ENDPOINT FABRIC_TLS_SERVER_NAME FABRIC_TLS_CERT FABRIC_IDENTITY_CERT FABRIC_IDENTITY_KEY_DIR FABRIC_AUTHORITY_IDENTITY_CERT FABRIC_AUTHORITY_IDENTITY_KEY_DIR FABRIC_REFERENCE_HMAC_SECRET JWT_SECRET DATABASE_MODE FABRIC_DATA_FILE UPLOAD_DIR; do
  printf 'export %s=%q\n' "$var" "${!var}"
done >api.env
export FABRIC_PENDING_FILE="$PWD/pending.jsonl"
printf "export FABRIC_PENDING_FILE=%q\\n" "$FABRIC_PENDING_FILE" >>api.env
