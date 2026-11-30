/** Only application-generated image derivatives are eligible for automatic deletion. */
export function isEvidenceDerivativeKey(key: string) {
  return /^bank-evidence-previews\/[a-f0-9-]{36}\/[a-f0-9]{64}\/(?:v1-page-[1-9][0-9]*-960\.png|v2-(?:detail|page)-[1-9][0-9]*-960\.webp)$/.test(key);
}
export function previewExpired(expiresAt: string | null, now = Date.now()) {
  return !expiresAt || !Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= now;
}
