import { account, simulatedProofAllowed } from '@jellybean/concordium';
import { EVM_PAY, serviceAddress } from '@jellybean/evm';
import { createMerchant } from './server.ts';

// The shop's own account. It receives payments and signs the refusal reports the shop sends to the facilitator.
const merchant = account(process.env.MERCHANT_ACCOUNT ?? 'merchantOutside');
const payTo = process.env.MERCHANT_ADDRESS ?? merchant.address;
if (payTo !== merchant.address) throw new Error(`MERCHANT_ADDRESS must be the "${merchant.name}" account (${merchant.address}), whose key signs refusal reports.`);
const facilitatorUrl = process.env.FACILITATOR_URL ?? 'http://localhost:4020/facilitator';
const port = Number(process.env.PORT ?? 4021);

// REQUIRE_ADULT_PROOF=1   refuse agents with no verified adult behind them (reason: no_adult_proof).
// TRUSTED_VERIFIERS=a,b   verifier accounts whose attestations count. Left out: JellyBean's verifier.
// ALLOW_SIMULATED_PROOF=0 refuse attestations marked "dev-simulated". They are accepted by default for now
//                         so the testnet demo runs before a wallet is connected; a real shop must set 0.
const requireAdultProof = process.env.REQUIRE_ADULT_PROOF === '1';
const trustedVerifiers = process.env.TRUSTED_VERIFIERS?.split(',').map((address) => address.trim()).filter(Boolean);
const allowSimulatedProof = simulatedProofAllowed();

// Where the shop is paid in USDC on the EVM chain. Its own address, or one made and kept for the demo.
const evmPayTo = process.env.MERCHANT_EVM_ADDRESS ?? serviceAddress('merchantOutside');

createMerchant({ payTo, facilitatorUrl, requireAdultProof, trustedVerifiers, allowSimulatedProof, signer: merchant }, { payTo: evmPayTo, network: EVM_PAY.network, asset: EVM_PAY.usdc, chain: EVM_PAY.name }).listen(port, () =>
  console.log(
    `Outside merchant on http://localhost:${port}, paid to ${payTo} (CCD) and ${evmPayTo} (USDC on ${EVM_PAY.name}). Adult proof ${requireAdultProof ? `required${allowSimulatedProof ? ' (simulated proofs accepted: testing only)' : ''}` : 'not required'}.`,
  ),
);
