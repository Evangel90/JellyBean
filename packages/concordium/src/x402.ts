// x402 on Concordium for JellyBean.
// The stock @x402/concordium client never attaches a memo, so the paying side builds its own
// sponsored transfer here. The facilitator and server sides use the stock package unchanged.
import { AccountAddress, CcdAmount, TransactionExpiry } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import {
  CONCORDIUM_TESTNET_CAIP2,
  getConcordiumGrpcUrl,
  parseGrpcUrl,
  toConcordiumFacilitatorSigner,
} from '@x402/concordium';
import { ExactConcordiumScheme as FacilitatorScheme } from '@x402/concordium/exact/facilitator';
import { ExactConcordiumScheme as ServerScheme } from '@x402/concordium/exact/server';
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types';
import { client } from './chain.ts';
import { encodeMemo, type JellyMemo } from './memo.ts';
import type { Account } from './wallet.ts';

export const NETWORK = CONCORDIUM_TESTNET_CAIP2;
export const X402_VERSION = 2;

const server = new ServerScheme();

/** In-process facilitator. It verifies the payment, adds the sponsor signature and pays the fee. */
export function createFacilitator(sponsor: Account): FacilitatorScheme {
  const [host, port] = parseGrpcUrl(getConcordiumGrpcUrl(NETWORK));
  const signer = toConcordiumFacilitatorSigner(sponsor.address, sponsor.signingKey, { host, port, useTls: true });
  return new FacilitatorScheme({ signer });
}

/** Payment requirements a merchant returns with its 402 response. Priced in test CCD. */
export async function buildRequirements(
  facilitator: FacilitatorScheme,
  opts: { payTo: string; amountMicroCcd: bigint },
): Promise<PaymentRequirements> {
  const price = await server.parsePrice({ amount: opts.amountMicroCcd.toString(), asset: 'CCD' }, NETWORK);
  const base = {
    scheme: 'exact',
    network: NETWORK,
    payTo: opts.payTo,
    amount: price.amount,
    asset: price.asset,
    maxTimeoutSeconds: 120,
    extra: price.extra ?? {},
  } as PaymentRequirements;
  return server.enhancePaymentRequirements(
    base,
    { x402Version: X402_VERSION, scheme: 'exact', network: NETWORK, extra: facilitator.getExtra(NETWORK) },
    [],
  );
}

/** Builds and signs a sponsored CCD transfer that carries a JellyBean memo. */
export async function createMemoPayment(
  payer: Account,
  requirements: PaymentRequirements,
  memo: JellyMemo,
): Promise<PaymentPayload> {
  const feePayer = requirements.extra?.feePayer;
  if (typeof feePayer !== 'string' || !feePayer) throw new Error('requirements.extra.feePayer is missing');
  if ((requirements.asset ?? 'CCD').toUpperCase() !== 'CCD') throw new Error('Only CCD payments are supported for now');

  const { nonce } = await client.getNextAccountNonce(payer.accountAddress);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const signable = Transaction.transfer(
    {
      toAddress: AccountAddress.fromBase58(requirements.payTo),
      amount: CcdAmount.fromMicroCcd(BigInt(requirements.amount)),
    },
    encodeMemo(memo),
  )
    .addMetadata({
      sender: payer.accountAddress,
      nonce,
      expiry: TransactionExpiry.fromEpochSeconds(nowSeconds + requirements.maxTimeoutSeconds - 5),
    })
    .addSponsor(AccountAddress.fromBase58(feePayer))
    .build();

  const signed = await Transaction.sign(signable as Transaction.Signable, payer.signer);
  return {
    x402Version: X402_VERSION,
    accepted: requirements,
    payload: { signedTransaction: toJsonSafe(Transaction.toJSON(signed)) },
  } as unknown as PaymentPayload;
}

function toJsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value > Number.MAX_SAFE_INTEGER || value < Number.MIN_SAFE_INTEGER ? value.toString() : Number(value);
  }
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toJsonSafe(v)]));
  }
  return value;
}
