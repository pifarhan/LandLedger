set -e
source env.sh
python3 init.py
cp config/orderer.yaml .
cryptogen generate --config=orgs.yaml
configtxgen -profile Sys -channelID system -outputBlock genesis.block
configtxgen -profile App -channelID land -outputCreateChannelTx land.tx
export ORDERER_GENERAL_LOCALMSPDIR=$PWD/crypto-config/ordererOrganizations/ord.test/orderers/orderer.ord.test/msp ORDERER_GENERAL_LOCALMSPID=OrdMSP ORDERER_FILELEDGER_LOCATION=$PWD/orddata ORDERER_GENERAL_BOOTSTRAPFILE=$PWD/genesis.block
otls=$PWD/crypto-config/ordererOrganizations/ord.test/orderers/orderer.ord.test/tls
export ORDERER_GENERAL_TLS_ENABLED=true ORDERER_GENERAL_TLS_PRIVATEKEY=$otls/server.key ORDERER_GENERAL_TLS_CERTIFICATE=$otls/server.crt ORDERER_GENERAL_TLS_ROOTCAS=[$otls/ca.crt]
orderer >ord.log 2>&1 &
echo $! > pids
for x in r l; do
 port=7051; if [ "$x" = l ]; then port=8051; fi
 org $x $port
 ptls=$PWD/crypto-config/peerOrganizations/$x.test/peers/peer0.$x.test/tls
 CORE_PEER_TLS_KEY_FILE=$ptls/server.key CORE_PEER_TLS_CERT_FILE=$ptls/server.crt CORE_PEER_MSPCONFIGPATH=$PWD/crypto-config/peerOrganizations/$x.test/peers/peer0.$x.test/msp CORE_PEER_ID=peer0.$x.test CORE_PEER_LISTENADDRESS=$CORE_PEER_ADDRESS CORE_PEER_CHAINCODELISTENADDRESS=127.0.0.1:$((port+1)) CORE_PEER_CHAINCODEADDRESS=127.0.0.1:$((port+1)) CORE_PEER_GOSSIP_EXTERNALENDPOINT=$CORE_PEER_ADDRESS CORE_PEER_GOSSIP_BOOTSTRAP=$CORE_PEER_ADDRESS CORE_PEER_FILESYSTEMPATH=$PWD/data$x CORE_OPERATIONS_LISTENADDRESS=127.0.0.1:$((port+400)) peer node start >$x.log 2>&1 &
 echo $! >>pids
done
wait
