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
import { chainBalanceOf, client } from './chain.ts';
import { simLedger } from './sim.ts';
import { decodeMemo, encodeMemo, type JellyMemo } from './memo.ts';
import type { Account } from './wallet.ts';

export const NETWORK = CONCORDIUM_TESTNET_CAIP2;
export const X402_VERSION = 2;

const server = new ServerScheme();

/** In-process facilitator. It verifies the payment, adds the sponsor signature and pays the fee. */
export function createFacilitator(sponsor: Account): FacilitatorScheme {
  const [host, port] = parseGrpcUrl(getConcordiumGrpcUrl(NETWORK));
  const signer = toConcordiumFacilitatorSigner(sponsor.address, sponsor.signingKey, { host, port, useTls: true });
  const facilitator = new FacilitatorScheme({ signer });
  // A payment made inside a demo sandbox (see createMemoPayment) is settled in the sandbox's ledger.
  // Any other payment inside a sandbox is refused rather than sent.
  const verify = facilitator.verify.bind(facilitator);
  const settle = facilitator.settle.bind(facilitator);
  facilitator.verify = (async (payment: PaymentPayload, requirements: PaymentRequirements) => {
    const simulated = simPaymentOf(payment);
    if (simLedger()) {
      return simulated ? { isValid: true, payer: simulated.from } : { isValid: false, invalidReason: 'demo sandbox: only simulated payments are accepted here' };
    }
    if (simulated) return { isValid: false, invalidReason: 'a simulated payment is only valid inside a demo sandbox' };
    return verify(payment, requirements);
  }) as typeof facilitator.verify;
  facilitator.settle = (async (payment: PaymentPayload, requirements: PaymentRequirements) => {
    const simulated = simPaymentOf(payment);
    const sim = simLedger();
    if (simulated && sim) {
      try {
        const transaction = await sim.transfer(simulated.from, simulated.to, BigInt(simulated.amount), simulated.memo, chainBalanceOf);
        return { success: true, transaction, network: NETWORK, payer: simulated.from };
      } catch (err) {
        return { success: false, errorReason: String((err as Error).message ?? err), transaction: '', network: NETWORK, payer: simulated.from };
      }
    }
    if (simulated || sim) return { success: false, errorReason: 'demo sandbox: this payment was not sent', transaction: '', network: NETWORK };
    return settle(payment, requirements);
  }) as typeof facilitator.settle;
  return facilitator;
}

interface SimPayment {
  from: string;
  to: string;
  amount: string;
  memo: JellyMemo;
}
const simPaymentOf = (payment: PaymentPayload): SimPayment | undefined => (payment?.payload as { simulated?: SimPayment } | undefined)?.simulated;

/** What a facilitator advertises for this network: the account that sponsors fees. */
export function facilitatorExtra(facilitator: FacilitatorScheme): Record<string, unknown> {
  return facilitator.getExtra(NETWORK) ?? {};
}

/**
 * Payment requirements a merchant returns with its 402 response. Priced in test CCD.
 * `extra` comes from the facilitator (in process, or its /supported endpoint) and names the fee payer.
 */
export async function buildRequirements(
  extra: Record<string, unknown>,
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
  return server.enhancePaymentRequirements(base, { x402Version: X402_VERSION, scheme: 'exact', network: NETWORK, extra }, []);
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
  // In a demo sandbox nothing is signed: the payment says what it would move, and the facilitator settles it in the sandbox.
  if (simLedger()) {
    const simulated: SimPayment = { from: payer.address, to: requirements.payTo, amount: String(requirements.amount), memo };
    return { x402Version: X402_VERSION, accepted: requirements, payload: { simulated } } as unknown as PaymentPayload;
  }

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

/** Reads the JellyBean memo out of an x402 payment payload, before it is settled. */
export function memoFromPayment(payment: PaymentPayload): JellyMemo | undefined {
  const simulated = simPaymentOf(payment);
  if (simulated) return simulated.memo;
  const tx = (payment.payload as { signedTransaction?: { payload?: { memo?: unknown } } }).signedTransaction;
  const hex = tx?.payload?.memo;
  if (typeof hex !== 'string') return undefined;
  // The SDK serialises a memo with a 2-byte length prefix; accept it with or without.
  return decodeMemo(hex) ?? decodeMemo(hex.slice(4));
}

export const encodeHeader = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64');
export function decodeHeader<T = unknown>(value: unknown): T | undefined {
  try {
    return JSON.parse(Buffer.from(String(value), 'base64').toString('utf8')) as T;
  } catch {
    return undefined;
  }
}
