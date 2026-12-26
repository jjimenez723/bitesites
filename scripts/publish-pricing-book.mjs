// Publish the approved price bands Byte and Bit may quote (pricingBook/default).
//
//   node scripts/publish-pricing-book.mjs             show what would be written
//   node scripts/publish-pricing-book.mjs --publish   write it to production
//
// The bands come from functions/service-pricing.js, the same list as /pricing.
// Run it when the matching site version goes live, so agents and page agree.
// Uses gcloud Application Default Credentials, like set-role.mjs.
import { PRICING_BOOK } from '../functions/service-pricing.js';

const PROJECT_ID = 'bitesites-org';
console.log(JSON.stringify(PRICING_BOOK, null, 2));

if (!process.argv.includes('--publish')) {
  console.log('\nDry run. Nothing was written. Add --publish to write to production.');
} else {
  process.env.GOOGLE_CLOUD_QUOTA_PROJECT ||= PROJECT_ID;
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
  // Merge, so a band someone published by hand for another track survives.
  await getFirestore().doc('pricingBook/default').set({ ...PRICING_BOOK, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  console.log(`\nPublished to ${PROJECT_ID}.`);
}
