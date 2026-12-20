const fs = require('node:fs');
const { AppError } = require('../errors');

// Stage the local projection while Fabric evaluates the shared parcel key.
// Serialise this prototype's writers, including the file store's ID allocation.
module.exports = function workflowFactory(base, options, record) {
  const journal = process.env.FABRIC_PENDING_FILE;
  let queue = Promise.resolve();
  const enabled = options.fabricMode === 'fabric' && process.env.FABRIC_PROFILE === 'two-org';
  return handler => async (req, res, next) => {
    if (!enabled) return handler(req, res, base, record, () => {}).catch(next);
    const execute = async () => {
      if (journal && fs.existsSync(journal)) throw new AppError('Unresolved ledger operation. Reconcile before writing.',409,'RECOVERY_REQUIRED');
      const staged = Object.create(base);
      const db = base.pool && await base.pool.connect();
      const files = [];
      let committed = false;
      try {
        if (db) {
          staged.pool = staged.transactionClient = db;
          await db.query('BEGIN');
          await db.query('SELECT pg_advisory_xact_lock(1917051)');
        } else {
          staged.data = structuredClone(base.data);
          staged.save = () => {};
        }
        const publish = async event => {
          if (journal) fs.writeFileSync(journal,JSON.stringify({
            entity:event.entityType, id:event.entityId, parcel:event.payload.propertyId, action:event.action, files
          }), { mode:0o600, flag:'wx' });
          const receipt = await record(event);
          committed = true;
          res.set('X-Fabric-Tx-Id', receipt.result.txId);
          if (journal) fs.appendFileSync(journal,'\n'+JSON.stringify(receipt.result));
          const document = event.entityType === 'DOCUMENT';
          await staged.appendEvent({
            ...event, entityType: document ? 'PROPERTY' : event.entityType,
            entityId: document ? event.payload.propertyId : event.entityId,
            payload: { fabric: receipt.result }
          });
          if (db) await db.query('COMMIT');
          else {
            for (const k of ['properties','documents','transfers','events']) base.data[k] = staged.data[k];
            for (const k of ['property','document','transfer','event']) base.data.nextIds[k] = staged.data.nextIds[k];
            base.save();
          }
          if (journal) fs.unlinkSync(journal);
        };
        await handler(req, res, staged, publish, file => files.push(file));
      } catch (error) {
        if (!committed) {
          if (db) await db.query('ROLLBACK');
          if (error.code === 'FABRIC_UNCERTAIN') {
            if (journal) fs.appendFileSync(journal,'\n'+JSON.stringify({txId:error.txId}));
            throw error;
          }
          if (journal) fs.rmSync(journal,{force:true});
          for (const file of files) fs.rmSync(file, { force:true });
        } else {
          if (db) await db.query('ROLLBACK').catch(() => {});
          console.error('Fabric committed. Check local projection for', res.get('X-Fabric-Tx-Id'), error);
          throw new AppError('Ledger committed. Reconcile the local record before retrying.', 409, 'PROJECTION_FAILED');
        }
        throw error;
      } finally { db?.release(); }
    };
    const current = queue.then(execute);
    queue = current.catch(() => {});
    await current.catch(next);
  };
};
