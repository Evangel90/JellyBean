import { account } from '@jellybean/concordium';
import { createMerchant } from './server.ts';

// The shop's own account. It receives payments and signs the refusal reports the shop sends to the facilitator.
const merchant = account(process.env.MERCHANT_ACCOUNT ?? 'merchantOutside');
const payTo = process.env.MERCHANT_ADDRESS ?? merchant.address;
if (payTo !== merchant.address) throw new Error(`MERCHANT_ADDRESS must be the "${merchant.name}" account (${merchant.address}), whose key signs refusal reports.`);
const facilitatorUrl = process.env.FACILITATOR_URL ?? 'http://localhost:4020/facilitator';
const port = Number(process.env.PORT ?? 4021);

createMerchant({ payTo, facilitatorUrl, requireAdultProof: process.env.REQUIRE_ADULT_PROOF === '1', signer: merchant }).listen(port, () =>
  console.log(`Outside merchant on http://localhost:${port}, paid to ${payTo}`),
);
