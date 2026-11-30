import assert from 'node:assert/strict';
import test from 'node:test';
import { isEvidenceDerivativeKey,previewExpired } from './evidence-lifecycle';
import { evidencePreviewKey } from './room-review';
import { isCronAuthorizedPath } from '@/proxy';
test('retention expires exactly at immutable expiry and cannot accept missing anchors',()=>{
  const expiry='2027-02-28T08:30:00Z';
  assert.equal(previewExpired(expiry,Date.parse(expiry)-1),false);
  assert.equal(previewExpired(expiry,Date.parse(expiry)),true);
  assert.equal(previewExpired(null),true);assert.equal(previewExpired('invalid'),true);
});
test('cleanup allowlist cannot target originals, unrelated cache, folders or arbitrary paths',()=>{
  const org='11111111-1111-4111-8111-111111111111',hash='a'.repeat(64);
  assert.equal(isEvidenceDerivativeKey(evidencePreviewKey(org,hash,1)),true);
  assert.equal(isEvidenceDerivativeKey(`bank-evidence-previews/${org}/${hash}/v1-page-1-960.png`),true);
  for(const key of ['uploads','bank-imports/source.pdf',`bank-evidence-previews/${org}/${hash}/source.pdf`,`bank-evidence-previews/${org}/${hash}/v2-detail-0-960.webp`,`bank-evidence-previews/${org}/${hash}/../../original.pdf`])assert.equal(isEvidenceDerivativeKey(key),false);
});
test('only the exact maintenance route accepts the existing cron secret',()=>{
  assert.equal(isCronAuthorizedPath('/api/monthly-payments/evidence-maintenance','Bearer fixture','fixture'),true);
  assert.equal(isCronAuthorizedPath('/api/monthly-payments/evidence-maintenance','Bearer wrong','fixture'),false);
  assert.equal(isCronAuthorizedPath('/api/monthly-payments/evidence','Bearer fixture','fixture'),false);
});
