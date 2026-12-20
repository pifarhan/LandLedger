const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { MockStore } = require('../src/store/mockStore');
const workflow = require('../src/services/fabricWorkflow');
test('unknown Fabric commit retains a recovery marker and prevents blind retry',async t=>{
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'ll-'));
  t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
  const store = await new MockStore(dir+'/db').init();
  process.env.FABRIC_PENDING_FILE=dir+'/pending';
  process.env.FABRIC_PROFILE='two-org';
  let calls=0;
  const route=workflow(store,{fabricMode:'fabric'},async()=>{
    calls++;
    throw Object.assign(new Error('unknown'),{code:'FABRIC_UNCERTAIN',txId:'test-id'});
  })(async(req,res,staged,write)=>{
    await staged.createProperty({title:'demo'});
    await write({entityType:'PROPERTY',entityId:'1',action:'PROPERTY_REGISTERED',payload:{}});
  });
  const errors=[];
  for(let i=0;i<2;i++) await route({}, {}, e=>errors.push(e.code));
  assert.deepEqual(errors,['FABRIC_UNCERTAIN','RECOVERY_REQUIRED']);
  assert.match(fs.readFileSync(dir+'/pending','utf8'),/test-id/);
  assert.equal(calls,1);
  assert.equal((await store.listProperties()).length,0);
});
