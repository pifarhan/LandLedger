'use strict';
const shim = require('fabric-shim');
const { createHash } = require('node:crypto');

function requireState(ok, message) {
  if (!ok) throw new Error(message);
}
function reference(value) {
  requireState(/^[a-f0-9]{64}$/.test(value), 'invalid commitment');
  return value;
}
function id(value) {
  requireState(typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value), 'invalid identifier');
  return value;
}

async function invoke(stub) {
  const { fcn, params: a } = stub.getFunctionAndParameters();
  const msp = stub.getCreator().mspid;
  const authority = ['ApproveProperty','RejectProperty','FinalizeTransfer','RecordSourceEvidence'].includes(fcn);
  requireState(msp === (authority ? 'LMSP' : 'RMSP'), 'wrong signing organisation');
  if (fcn === 'Health') return { policy: ['RMSP','LMSP'] };
  const key = id(a[0]);
  const read = async k => {
    const bytes = await stub.getState(k);
    return bytes.length ? JSON.parse(bytes.toString()) : null;
  };
  const write = async (k, value) => {
    value.txId = stub.getTxID();
    await stub.putState(k, Buffer.from(JSON.stringify(value)));
    return value;
  };
  if (fcn === 'RecordSourceEvidence') {
    return write('source:'+reference(key), { document:a[1] ? reference(a[1]) : '', verification:a[2] ? reference(a[2]) : '' });
  }
  const transferKey = 'transfer:'+key;
  const t = await read(transferKey);
  if (fcn === 'ReadTransfer') return t;
  const parcelId = fcn === 'ProposeTransfer' ? id(a[1]) :
    ['AcceptTransfer','RejectTransfer','FinalizeTransfer'].includes(fcn) ? id(t?.parcelId) : key;
  const pk = 'parcel:'+parcelId;
  const p = await read(pk);
  if (fcn === 'ReadProperty') return p;
  if (fcn === 'CreateProperty') {
    const index = 'index:'+reference(a[1]);
    requireState(!p && !await read(index), 'duplicate parcel');
    await write(index,{ parcelId });
    return write(pk,{ parcelId, owner:reference(a[4]), revision:0, digest:a[6] ? reference(a[6]) : '', status:'PENDING' });
  }
  requireState(p, 'unknown parcel');
  switch (fcn) {
    case 'ApproveProperty':
    case 'RejectProperty':
      requireState(p.status === 'PENDING','already reviewed');
      p.status = fcn === 'ApproveProperty' ? 'APPROVED' : 'REJECTED';
      return write(pk,p);
    case 'AmendProperty':
      requireState(p.status !== 'REJECTED','rejected parcel');
      p.revision++;
      p.digest = createHash('sha256').update(JSON.stringify([p.digest,reference(a[1])])).digest('hex');
      return write(pk,p);
    case 'ProposeTransfer':
      requireState(!t && p.status === 'APPROVED' && p.owner === reference(a[2]) && p.owner !== reference(a[3]), 'invalid proposal');
      return write(transferKey,{ parcelId, seller:p.owner, buyer:a[3], revision:p.revision, digest:p.digest, status:'PROPOSED' });
    case 'RejectTransfer':
      requireState(['PROPOSED','ACCEPTED'].includes(t.status),'closed transfer');
      t.status = 'REJECTED';
      return write(transferKey,t);
    case 'AcceptTransfer':
    case 'FinalizeTransfer': {
      const accepting = fcn === 'AcceptTransfer';
      requireState(t.status === (accepting ? 'PROPOSED' : 'ACCEPTED'), 'invalid transfer state');
      requireState(p.status === 'APPROVED' && p.owner === t.seller, 'seller changed');
      requireState(t.revision === p.revision && t.digest === p.digest, 'stale consent');
      if (accepting) {
        requireState(t.buyer === reference(a[1]), 'wrong buyer');
        t.status = 'ACCEPTED';
      } else {
        p.owner = t.buyer;
        t.status = 'FINALIZED';
        await write(pk,p);
      }
      return write(transferKey,t);
    }
    default: throw new Error('unsupported transaction');
  }
}

const contract = {
  async Init() { return shim.success(); },
  async Invoke(stub) {
    try { return shim.success(Buffer.from(JSON.stringify(await invoke(stub)))); }
    catch (error) { return shim.error(error.message); }
  }
};
module.exports = { invoke };
if (require.main === module) shim.server(contract,{ccid:process.argv[2],address:'127.0.0.1:9999'}).start();
