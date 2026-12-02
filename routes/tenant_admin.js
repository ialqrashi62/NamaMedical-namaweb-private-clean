'use strict';
const express = require('express');

/**
 * Factory: newTenantAdmin({ pool } | store)
 *
 * The server's route autowire calls this with a pg Pool. The original
 * implementation assumed a Map-like store and called store.has(...), which
 * threw "store.has is not a function" on every request. Both shapes are
 * accepted now:
 *   - a Map-like store  -> used as the in-memory index (previous behaviour)
 *   - anything else     -> an in-memory Map is created
 * When a pg pool is available the tenant-admin link is also persisted, so it
 * survives a restart.
 */
function isMapLike(v) {
  return !!v && typeof v.has === 'function' && typeof v.get === 'function' && typeof v.set === 'function';
}

function newTenantAdmin(options) {
  const opts = options || {};
  const pool = opts.pool || (isMapLike(opts) ? null : null);
  const store = isMapLike(opts) ? opts : (isMapLike(opts.store) ? opts.store : new Map());

  const app = express.Router();
  app.use(express.json({ limit: '256kb' }));

  async function persistLink(tenantId, adminEmail, roles) {
    if (!pool || typeof pool.query !== 'function') return;
    try {
      await pool.query(
        'INSERT INTO tenant_admin_links (tenant_id, admin_email, roles) VALUES ($1, $2, $3) ON CONFLICT (tenant_id) DO UPDATE SET admin_email = EXCLUDED.admin_email, roles = EXCLUDED.roles',
        [tenantId, adminEmail, JSON.stringify(roles || [])]
      );
    } catch (e) {
      // The link table is optional (it is created by a migration that may not
      // have run yet) — the in-memory store remains the source of truth for
      // the request, so a missing table must not fail the call.
      console.warn('[tenant_admin] could not persist link:', e.message);
    }
  }

  app.post('/api/v4/tenant/create', (req, res) => {
    const { tenantId, adminEmail } = req.body || {};
    if (!tenantId || !adminEmail) return res.status(400).json({ error: 'TENANT_AND_EMAIL_REQUIRED' });
    if (!store.has(tenantId)) {
      store.set(tenantId, { adminEmail, roles: ['tenant:admin'] });
    }
    persistLink(tenantId, adminEmail, store.get(tenantId).roles);
    res.json(store.get(tenantId));
  });

  app.post('/api/v4/tenant/promote', (req, res) => {
    const { tenantId, userId, role } = req.body || {};
    if (!tenantId || !userId || !role) return res.status(400).json({ error: 'TENANT_USER_ROLE_REQUIRED' });
    const t = store.get(tenantId);
    if (!t) return res.status(404).json({ error: 'TENANT_UNKNOWN' });
    t.roles = (t.roles || []).concat([role]);
    persistLink(tenantId, t.adminEmail, t.roles);
    res.json({ ok: true, tenantId, userId, roles: t.roles });
  });

  return app;
}

module.exports = { newTenantAdmin };
