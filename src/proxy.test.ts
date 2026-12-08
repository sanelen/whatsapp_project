import assert from 'node:assert/strict';
import test from 'node:test';
import { isCronAuthorizedPath, isPublicPath } from '@/proxy';

test('Meta can reach only the exact WhatsApp webhook API without a user session', () => {
  assert.equal(isPublicPath('/'), true);
  assert.equal(isPublicPath('/privacy'), true);
  assert.equal(isPublicPath('/terms'), true);
  assert.equal(isPublicPath('/data-deletion'), true);
  assert.equal(isPublicPath('/marketing/33-essex'), true);
  assert.equal(isPublicPath('/marketing/quarry-heights'), true);
  assert.equal(isPublicPath('/marketing/westrich'), true);
  assert.equal(isPublicPath('/marketing/hamba-westrich-advert.pdf'), true);
  assert.equal(isPublicPath('/go/quarry-heights'), true);
  assert.equal(isPublicPath('/go/quarry-heights-photos'), true);
  assert.equal(isPublicPath('/staff'), false);
  assert.equal(isPublicPath('/admin'), false);
  assert.equal(isPublicPath('/admin/leases'), false);
  assert.equal(isPublicPath('/api/lease-admin'), false);
  assert.equal(isPublicPath('/sign'), true);
  assert.equal(isPublicPath('/sign/new'), true);
  assert.equal(isPublicPath('/sign/update'), true);
  assert.equal(isPublicPath('/sign/anything'), false);
  assert.equal(isPublicPath('/api/lease-sign'), true);
  assert.equal(isPublicPath('/api/lease-sign/anything'), false);
  assert.equal(isPublicPath('/api/whatsapp/webhook'), true);
  assert.equal(isPublicPath('/api/whatsapp/flows/waiting-list'), true);
  assert.equal(isPublicPath('/api/whatsapp/flows/waiting-list/anything'), false);
  assert.equal(isPublicPath('/api/whatsapp/webhook/anything'), false);
  assert.equal(isPublicPath('/api/chat'), false);
});

test('only the reconciliation cron route bypasses the proxy with an exact bearer secret', () => {
  assert.equal(
    isCronAuthorizedPath('/api/monthly-payments/import/reconcile', 'Bearer scheduler-secret', 'scheduler-secret'),
    true
  );
  assert.equal(
    isCronAuthorizedPath('/api/monthly-payments/import/reconcile', 'Bearer wrong-secret', 'scheduler-secret'),
    false
  );
  assert.equal(
    isCronAuthorizedPath('/api/monthly-payments/import', 'Bearer scheduler-secret', 'scheduler-secret'),
    false
  );
  assert.equal(isCronAuthorizedPath('/api/monthly-payments/import/reconcile', null, 'scheduler-secret'), false);
});
