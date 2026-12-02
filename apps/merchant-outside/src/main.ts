import { createMerchant } from './server.ts';

const payTo = process.env.MERCHANT_ADDRESS;
if (!payTo) throw new Error('Set MERCHANT_ADDRESS to the account that receives payments.');
const facilitatorUrl = process.env.FACILITATOR_URL ?? 'http://localhost:4020/facilitator';
const port = Number(process.env.PORT ?? 4021);

createMerchant({ payTo, facilitatorUrl, requireAdultProof: process.env.REQUIRE_ADULT_PROOF === '1' }).listen(port, () =>
  console.log(`Outside merchant on http://localhost:${port}, paid to ${payTo}`),
);
