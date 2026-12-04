import { describe, expect, it } from 'vitest';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { EVM_PAY, evmRequirements, payerOf, usdc, verifyEvmPayment, type Authorization, type ChainView, type EvmPayment } from './pay.ts';

const signer = privateKeyToAccount(generatePrivateKey());
const shop = '0xc127668C72517238e6307Fc77D3C3E2CAb546435';
const NOW = 1_800_000_000;
const types = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' }, { name: 'to', type: 'address' }, { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' }, { name: 'validBefore', type: 'uint256' }, { name: 'nonce', type: 'bytes32' },
  ],
} as const;

async function payment(over: Partial<Authorization> = {}, tamper: Partial<Authorization> = {}): Promise<EvmPayment> {
  const a: Authorization = { from: signer.address, to: shop, value: '10000', validAfter: String(NOW - 60), validBefore: String(NOW + 300), nonce: `0x${'ab'.repeat(32)}`, ...over };
  const signature = await signer.signTypedData({
    domain: EVM_PAY.domain, types, primaryType: 'TransferWithAuthorization',
    message: { from: a.from as `0x${string}`, to: a.to as `0x${string}`, value: BigInt(a.value), validAfter: BigInt(a.validAfter), validBefore: BigInt(a.validBefore), nonce: a.nonce as `0x${string}` },
  });
  return { x402Version: 2, scheme: 'exact', network: EVM_PAY.network, payload: { signature, authorization: { ...a, ...tamper } } };
}

const chain = (balance = 1_000_000n, used = false): ChainView => ({ usdcBalance: async () => balance, nonceUsed: async () => used });
const asked = evmRequirements(shop, 10000n);

describe('payerOf', () => {
  it('recovers the signer and its public key', async () => {
    const who = await payerOf(await payment());
    expect(who?.address).toBe(signer.address);
    expect(who?.publicKey).toBe(signer.publicKey.slice(2));
  });
  it('is null when a field was changed after signing', async () => {
    expect(await payerOf(await payment({}, { value: '20000' }))).toBeNull();
  });
  it('is null for a payment that names someone else as the payer', async () => {
    expect(await payerOf(await payment({}, { from: shop }))).toBeNull();
  });
  it('is null for junk', async () => {
    expect(await payerOf(undefined)).toBeNull();
    expect(await payerOf({ payload: { signature: '0x12', authorization: {} } } as never)).toBeNull();
  });
});

describe('verifyEvmPayment', () => {
  it('accepts a payment for what the shop asked', async () => {
    expect(await verifyEvmPayment(await payment(), asked, chain(), NOW)).toMatchObject({ isValid: true, payer: signer.address });
  });
  it.each([
    ['wrong_recipient', { to: signer.address }, chain()],
    ['wrong_amount', { value: '9999' }, chain()],
    ['not_valid_yet', { validAfter: String(NOW + 100) }, chain()],
    ['expired', { validBefore: String(NOW + 5) }, chain()],
    ['already_used', {}, chain(1_000_000n, true)],
    ['insufficient_funds', {}, chain(9_999n)],
  ] as const)('refuses: %s', async (reason, over, view) => {
    expect(await verifyEvmPayment(await payment(over), asked, view, NOW)).toMatchObject({ isValid: false, invalidReason: reason });
  });
  it('refuses a payment for another network or token', async () => {
    expect(await verifyEvmPayment({ ...(await payment()), network: 'eip155:1' }, asked, chain(), NOW)).toMatchObject({ invalidReason: 'wrong_network' });
    expect(await verifyEvmPayment(await payment(), { ...asked, asset: shop }, chain(), NOW)).toMatchObject({ invalidReason: 'wrong_asset' });
  });
});

describe('usdc', () => {
  it('writes amounts with at least two decimals', () => {
    expect(usdc(10000n)).toBe('0.01');
    expect(usdc('1500000')).toBe('1.50');
    expect(usdc(15000n)).toBe('0.015');
  });
});
