// Paying on an EVM chain: an x402 "exact" payment in test USDC. The payer signs a transfer
// authorisation (EIP-3009) and never needs ETH; a facilitator submits it and pays the gas.
// Ethereum Sepolia by default. Set JB_EVM_CHAIN=base-sepolia for Base Sepolia.
import { createPublicClient, createWalletClient, hashTypedData, http, parseAbi, parseSignature, recoverPublicKey, type Hex } from 'viem';
import { baseSepolia, sepolia } from 'viem/chains';
import { refuseRealSend, simLedger } from '@jellybean/concordium';
import { serviceSigner, signTypedDataFor } from './keys.ts';
import { addressOfPublicKey, normalAddress } from './resolve.ts';

const CHAINS = {
  sepolia: { chain: sepolia, name: 'Ethereum Sepolia', usdc: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', rpc: 'https://ethereum-sepolia-rpc.publicnode.com', explorer: 'https://sepolia.etherscan.io' },
  'base-sepolia': { chain: baseSepolia, name: 'Base Sepolia', usdc: '0x036CbD53842c5426634e7929541eC2318d3F5dCF', rpc: 'https://sepolia.base.org', explorer: 'https://sepolia.basescan.org' },
} as const;

const picked = CHAINS[(process.env.JB_EVM_CHAIN ?? 'sepolia') as keyof typeof CHAINS] ?? CHAINS.sepolia;

/** The chain payments settle on, and its test USDC. */
export const EVM_PAY = {
  name: picked.name,
  chainId: picked.chain.id,
  /** CAIP-2 name, as x402 writes networks. */
  network: `eip155:${picked.chain.id}`,
  usdc: picked.usdc as Hex,
  rpcUrl: process.env.JB_EVM_RPC ?? picked.rpc,
  /** The EIP-712 domain of the USDC contract (read from the contract on 4 Dec 2026: name "USDC", version "2"). */
  domain: { name: 'USDC', version: '2', chainId: picked.chain.id, verifyingContract: picked.usdc as Hex },
};

export const evmTxUrl = (hash: string) => (hash.startsWith('sim-') ? `/simulated?tx=${hash}` : `${picked.explorer}/tx/${hash}`);
export const evmAddressUrl = (address: string) => `${picked.explorer}/address/${address}`;

/** USDC has 6 decimals: "10000" is 0.01 USDC. */
export const usdc = (units: bigint | string) => (Number(BigInt(units)) / 1e6).toFixed(4).replace(/0{1,2}$/, '');

const USDC_ABI = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function authorizationState(address authorizer, bytes32 nonce) view returns (bool)',
  'function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)',
]);

const AUTH_TYPES = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
} as const;

/** What the payer signs: "move `value` of my USDC to `to`, once, within this time window". All numbers are decimal strings. */
export interface Authorization {
  from: string;
  to: string;
  value: string;
  validAfter: string;
  validBefore: string;
  nonce: string;
}

/** The x402 payment a buyer sends in the `payment-signature` header. */
export interface EvmPayment {
  x402Version: 2;
  scheme: 'exact';
  network: string;
  payload: { signature: string; authorization: Authorization };
}

/** What a shop asks for in its 402 answer. */
export interface EvmRequirements {
  scheme: 'exact';
  network: string;
  asset: string;
  /** USDC units (6 decimals) as a decimal string. */
  amount: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: { name: string; version: string };
}

export function evmRequirements(payTo: string, amount: bigint): EvmRequirements {
  return { scheme: 'exact', network: EVM_PAY.network, asset: EVM_PAY.usdc, amount: amount.toString(), payTo, maxTimeoutSeconds: 300, extra: { name: EVM_PAY.domain.name, version: EVM_PAY.domain.version } };
}

const typed = (a: Authorization) => ({
  domain: EVM_PAY.domain,
  types: AUTH_TYPES,
  primaryType: 'TransferWithAuthorization' as const,
  message: { from: a.from as Hex, to: a.to as Hex, value: BigInt(a.value), validAfter: BigInt(a.validAfter), validBefore: BigInt(a.validBefore), nonce: a.nonce as Hex },
});

const wellFormed = (a: Partial<Authorization> | undefined): a is Authorization =>
  Boolean(a) &&
  [a!.from, a!.to].every((v) => typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v)) &&
  [a!.value, a!.validAfter, a!.validBefore].every((v) => typeof v === 'string' && /^\d{1,30}$/.test(v)) &&
  typeof a!.nonce === 'string' &&
  /^0x[0-9a-fA-F]{64}$/.test(a!.nonce);

/** Has the agent sign a payment for `requirements` with its Ethereum key. Nothing is sent to any chain. */
export async function signEvmPayment(tokenId: string, from: string, requirements: EvmRequirements, keysDir?: string): Promise<EvmPayment> {
  if (requirements.network !== EVM_PAY.network || requirements.asset.toLowerCase() !== EVM_PAY.usdc.toLowerCase()) throw new Error('The shop asked for a network or token this agent does not pay with.');
  const now = Math.floor(Date.now() / 1000);
  const nonce = `0x${Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')}`;
  const authorization: Authorization = { from, to: requirements.payTo, value: requirements.amount, validAfter: String(now - 60), validBefore: String(now + requirements.maxTimeoutSeconds), nonce };
  const signature = await signTypedDataFor(tokenId, typed(authorization), keysDir);
  return { x402Version: 2, scheme: 'exact', network: EVM_PAY.network, payload: { signature, authorization } };
}

/**
 * Who signed a payment: the public key recovered from the signature, and its address.
 * Null when the payment is malformed or was not signed by the `from` address it names.
 */
export async function payerOf(payment: EvmPayment | undefined): Promise<{ address: string; publicKey: string } | null> {
  const a = payment?.payload?.authorization;
  const signature = payment?.payload?.signature;
  if (!wellFormed(a) || typeof signature !== 'string' || !/^0x[0-9a-fA-F]{130}$/.test(signature)) return null;
  try {
    const publicKey = (await recoverPublicKey({ hash: hashTypedData(typed(a)), signature: signature as Hex })).slice(2);
    const address = addressOfPublicKey(publicKey);
    return address && address === normalAddress(a.from) ? { address, publicKey } : null;
  } catch {
    return null;
  }
}

export interface ChainView {
  usdcBalance(address: string): Promise<bigint>;
  nonceUsed(address: string, nonce: string): Promise<boolean>;
}

const reader = () => createPublicClient({ chain: picked.chain, transport: http(EVM_PAY.rpcUrl, { timeout: 20_000 }) });

export const liveChain: ChainView = {
  usdcBalance: (address) => reader().readContract({ address: EVM_PAY.usdc, abi: USDC_ABI, functionName: 'balanceOf', args: [address as Hex] }),
  nonceUsed: (address, nonce) => reader().readContract({ address: EVM_PAY.usdc, abi: USDC_ABI, functionName: 'authorizationState', args: [address as Hex, nonce as Hex] }),
};

/** Test-USDC balance. In a demo sandbox, with the sandbox's simulated payments applied. */
export const usdcBalanceOf = (address: string): Promise<bigint> => {
  const sim = simLedger();
  return sim ? sim.usdcBalance(address, () => liveChain.usdcBalance(address)) : liveChain.usdcBalance(address);
};
export const ethBalanceOf = (address: string) => reader().getBalance({ address: address as Hex });

export type EvmVerdict = { isValid: true; payer: string; publicKey: string } | { isValid: false; invalidReason: string; payer?: string };

/** Checks a payment against what the shop asked for, and that the payer can cover it. Sends nothing. */
export async function verifyEvmPayment(payment: EvmPayment, requirements: EvmRequirements, chain: ChainView = liveChain, nowSeconds = Math.floor(Date.now() / 1000)): Promise<EvmVerdict> {
  if (payment?.scheme !== 'exact' || payment.network !== EVM_PAY.network || requirements.network !== EVM_PAY.network) return { isValid: false, invalidReason: 'wrong_network' };
  if (requirements.asset.toLowerCase() !== EVM_PAY.usdc.toLowerCase()) return { isValid: false, invalidReason: 'wrong_asset' };
  const payer = await payerOf(payment);
  if (!payer) return { isValid: false, invalidReason: 'bad_signature' };
  const a = payment.payload.authorization;
  const failed = (invalidReason: string): EvmVerdict => ({ isValid: false, invalidReason, payer: payer.address });
  if (normalAddress(a.to) !== normalAddress(requirements.payTo)) return failed('wrong_recipient');
  if (BigInt(a.value) !== BigInt(requirements.amount)) return failed('wrong_amount');
  if (BigInt(a.validAfter) > BigInt(nowSeconds)) return failed('not_valid_yet');
  // A few seconds of margin, so it does not expire while the transaction is on its way.
  if (BigInt(a.validBefore) < BigInt(nowSeconds + 20)) return failed('expired');
  if (await chain.nonceUsed(payer.address, a.nonce)) return failed('already_used');
  if ((await chain.usdcBalance(payer.address)) < BigInt(a.value)) return failed('insufficient_funds');
  return { isValid: true, ...{ payer: payer.address, publicKey: payer.publicKey } };
}

/** The facilitator's address: the account that submits payments and pays their gas. It needs a little ETH. */
export const facilitatorEvmAddress = () => serviceSigner('facilitator').address;

/**
 * Submits a verified payment: the USDC moves from the payer to the shop, and the facilitator pays the gas.
 * Returns the transaction hash once it is mined. Throws with a plain reason if it could not be sent or reverted.
 */
export async function settleEvmPayment(payment: EvmPayment): Promise<string> {
  refuseRealSend('a USDC payment');
  const a = payment.payload.authorization;
  const { v, r, s, yParity } = parseSignature(payment.payload.signature as Hex);
  const signer = serviceSigner('facilitator');
  const wallet = createWalletClient({ account: signer, chain: picked.chain, transport: http(EVM_PAY.rpcUrl, { timeout: 30_000 }) });
  const args = [a.from as Hex, a.to as Hex, BigInt(a.value), BigInt(a.validAfter), BigInt(a.validBefore), a.nonce as Hex, Number(v ?? BigInt(27 + yParity)), r, s] as const;
  const client = reader();
  // A dry run first, so a payment the contract would reject costs no gas and gives its reason.
  await client.simulateContract({ account: signer, address: EVM_PAY.usdc, abi: USDC_ABI, functionName: 'transferWithAuthorization', args });
  const hash = await wallet.writeContract({ address: EVM_PAY.usdc, abi: USDC_ABI, functionName: 'transferWithAuthorization', args });
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (receipt.status !== 'success') throw new Error(`The transfer was mined but reverted (${hash}).`);
  return hash;
}
