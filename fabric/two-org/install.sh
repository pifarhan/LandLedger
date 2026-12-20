#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $(uname -sm) == 'Linux x86_64' ]] || { echo 'Requires x86-64 Linux or WSL2'; exit 1; }
python3 -c 'import yaml'
curl -fLsS https://github.com/hyperledger/fabric/releases/download/v2.5.12/hyperledger-fabric-linux-amd64-2.5.12.tar.gz -o fabric.tgz
echo '248be10de7f030a85eaecee118043e84f7b107aa3a8d3c48e6208f5fce0543b6  fabric.tgz' | sha256sum -c -
tar xzf fabric.tgz
npm ci
npm ci --prefix ../../server
npm ci --prefix ../../client
