const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('../test/helpers');
const gateway = require('../src/services/fabricGatewayService');
const { fabricReference } = require('../src/services/ledgerService');
assert.equal(process.env.FABRIC_PROFILE,'two-org');
test('enforces role authorization, hashes documents, and finalizes a validated transfer', async t => {
  const ctx = await setup('fabric'); t.after(() => ctx.close());
  const { request, login } = ctx;
  const ownerToken = await login('owner@test.local', 'Owner@123');
  const buyerToken = await login('buyer@test.local', 'Buyer@123');
  const authorityToken = await login('authority@test.local', 'Authority@123');
  assert.ok(ownerToken && buyerToken && authorityToken);

  const form = new FormData();
  form.set('parcelNumber', 'TEST-100');
  form.set('title', 'Test Parcel');
  form.set('address', 'Test Address');
  form.set('areaSqm', '150');
  form.set('landType', 'Residential');
  form.set('stateCode', 'WB');
  form.set('stateName', 'West Bengal');
  form.set('districtName', 'KOLKATA');
  form.set('districtSourceLgdCode', '342');
  form.set('document', new Blob([Buffer.from('official-demo-title')], { type: 'text/plain' }), 'title.txt');
  const created = await request('POST', '/api/properties', { token: ownerToken, form });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.property.status, 'PENDING');
  assert.equal(created.body.property.documents[0].sha256.length, 64);
  const propertyId = created.body.property.id;

  const forbidden = await request('POST', `/api/properties/${propertyId}/review`, { token: buyerToken, body: { decision: 'APPROVED' } });
  assert.equal(forbidden.status, 403);
  const review = await request('POST', `/api/properties/${propertyId}/review`, { token: authorityToken, body: { decision: 'APPROVED' } });
  assert.equal(review.status, 200);
  const transfer = await request('POST', '/api/transfers', { token: ownerToken, body: { propertyId, buyerEmail: 'buyer@test.local', notes: 'Academic test transfer' } });
  assert.equal(transfer.status, 201);
  const accepted = await request('POST', `/api/transfers/${transfer.body.transfer.id}/accept`, { token: buyerToken, body: {} });
  assert.equal(accepted.status, 200);

  assert.deepEqual((await gateway.status()).endorsers,['RMSP','LMSP']);
  const amended = new FormData();
  amended.set('document',new Blob(['amended map'],{type:'text/plain'}),'map.txt');
  const upload = await request('POST','/api/properties/'+propertyId+'/documents',{token:ownerToken,form:amended});
  assert.equal(upload.status,201,JSON.stringify(upload.body));
  const act = (id,action,token) => request('POST','/api/transfers/'+id+'/'+action,{token,body:{}});
  const first = transfer.body.transfer.id;
  const stale = await act(first,'finalize',authorityToken);
  assert.equal(stale.status,409,JSON.stringify(stale.body));
  assert.equal((await ctx.store.getProperty(propertyId)).ownerId,ctx.accounts.owner.id);
  assert.equal((await ctx.store.getTransfer(first)).status,'ACCEPTED');
  assert.equal((await act(first,'reject',buyerToken)).status,200);
  const second = await request('POST','/api/transfers',{token:ownerToken,body:{propertyId,buyerEmail:'buyer@test.local'}});
  const id = second.body.transfer.id;
  assert.equal((await act(id,'accept',buyerToken)).status,200);
  const done = await act(id,'finalize',authorityToken);
  assert.equal(done.status,200,JSON.stringify(done.body));
  assert.equal(done.body.property.ownerName,'Buyer');
  const parcel = await gateway.evaluate('ReadProperty',[propertyId]);
  assert.equal(parcel.owner,fabricReference(ctx.accounts.buyer.id,'buyer'));
  assert.equal(parcel.revision,1);
  assert.match(done.txId,/^[a-f0-9]{64}$/);
  assert.equal(parcel.txId,done.txId);
  assert.equal((await gateway.evaluate('ReadTransfer',[id])).txId,done.txId);
  const history = await ctx.store.eventsFor('TRANSFER',id);
  assert.equal(history.at(-1).payload.fabric.txId,done.txId);
  assert.equal((await ctx.store.verifyLedger()).valid,true);
  console.log('Final parcel and transfer commit:',done.txId);
});

test.after(gateway.close);
test('two endorsed finalisations on the same version yield one valid update and one MVCC conflict', async () => {
  const ref = x => fabricReference(x,'race');
  await gateway.submit('CreateProperty',['race',ref('parcel'),'','',ref('owner'),'',ref('map')]);
  await gateway.submit('ApproveProperty',['race'],'authority');
  const { contract } = await gateway.connectFabric('authority');
  const pending = [];
  for (const name of ['raceA','raceB']) {
    await gateway.submit('ProposeTransfer',[name,'race',ref('owner'),ref(name)]);
    await gateway.submit('AcceptTransfer',[name,ref(name)]);
    pending.push(await contract.newProposal('FinalizeTransfer',{
      arguments:[name], endorsingOrganizations:['RMSP','LMSP']
    }).endorse());
  }
  const codes = [];
  for (const tx of pending) codes.push((await (await tx.submit()).getStatus()).code);
  assert.deepEqual(codes,[0,11]);
  assert.equal((await gateway.evaluate('ReadProperty',['race'])).owner,ref('raceA'));
  console.log('Competing transfers, validation codes:',codes);
});
