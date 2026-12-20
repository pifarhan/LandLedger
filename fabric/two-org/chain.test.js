const test = require("node:test");
const assert = require("node:assert/strict");
const { invoke } = require("./chain");
const seller = "a".repeat(64),
  buyer = "b".repeat(64),
  digest = "c".repeat(64);
async function lab() {
  const state = new Map();
  let seq = 0;
  const call = (mspid, fcn, ...params) =>
    invoke({
      getCreator: () => ({ mspid }),
      getFunctionAndParameters: () => ({ fcn, params }),
      getState: async (key) => state.get(key) ?? Buffer.alloc(0),
      putState: async (k, v) => state.set(k, v),
      getTxID: () => String(seq),
    });
  const r = (...args) => {
    seq++;
    return call("RMSP", ...args);
  };
  const l = (...args) => {
    seq++;
    return call("LMSP", ...args);
  };
  await r("CreateProperty", "p", digest, "", "", seller, "", digest);
  return { r, l };
}
async function proposal() {
  const { r, l } = await lab();
  await l("ApproveProperty", "p");
  await r("ProposeTransfer", "t", "p", seller, buyer);
  return { r, l };
}
test("duplicate parcel fingerprint is rejected", async () => {
  const { r } = await lab();
  await assert.rejects(
    r("CreateProperty", "other", digest, "", "", buyer),
    /duplicate parcel/,
  );
});
test("registration credentials cannot approve", async () => {
  const { r } = await lab();
  await assert.rejects(r("ApproveProperty", "p"), /wrong signing/);
});
test("buyer must match proposal", async () => {
  const { r } = await proposal();
  await assert.rejects(r("AcceptTransfer", "t", seller), /wrong buyer/);
});
test("amendment invalidates accepted consent without changing owner", async () => {
  const { r, l } = await proposal();
  await r("AcceptTransfer", "t", buyer);
  await r("AmendProperty", "p", buyer);
  await assert.rejects(l("FinalizeTransfer", "t"), /stale consent/);
  assert.equal((await r("ReadProperty", "p")).owner, seller);
});
test("finalisation updates both records once", async () => {
  const { r, l } = await proposal();
  await r("AcceptTransfer", "t", buyer);
  await l("FinalizeTransfer", "t");
  const p = await r("ReadProperty", "p"),
    t = await r("ReadTransfer", "t");
  assert.equal(p.owner, buyer);
  assert.equal(p.txId, t.txId);
  assert.equal(t.status, "FINALIZED");
  await assert.rejects(l("FinalizeTransfer", "t"), /invalid transfer state/);
});
