export PATH=$PWD/bin:$PATH FABRIC_CFG_PATH=$PWD FABRIC_LOGGING_SPEC=info
org(){
 local x=$1 port=$2
 export CORE_PEER_TLS_ROOTCERT_FILE=$PWD/crypto-config/peerOrganizations/$x.test/peers/peer0.$x.test/tls/ca.crt
 export CORE_PEER_LOCALMSPID=${x^^}MSP CORE_PEER_ADDRESS=127.0.0.1:$port CORE_PEER_MSPCONFIGPATH=$PWD/crypto-config/peerOrganizations/$x.test/users/Admin@$x.test/msp
}
export CORE_PEER_TLS_ENABLED=true
export ORDERER_CA=$PWD/crypto-config/ordererOrganizations/ord.test/orderers/orderer.ord.test/tls/ca.crt
