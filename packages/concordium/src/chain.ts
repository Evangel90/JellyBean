import { AccountAddress } from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';

export const GRPC_HOST = process.env.CCD_GRPC_HOST ?? 'grpc.testnet.concordium.com';
export const GRPC_PORT = Number(process.env.CCD_GRPC_PORT ?? 20000);
export const WALLET_PROXY = process.env.CCD_WALLET_PROXY ?? 'https://wallet-proxy.testnet.concordium.com';

export const client = new ConcordiumGRPCNodeClient(GRPC_HOST, GRPC_PORT, credentials.createSsl());

export const explorerTx = (hash: string) => `https://ccdexplorer.io/testnet/transaction/${hash}`;
export const explorerAccount = (address: string) => `https://ccdexplorer.io/testnet/account/${address}`;

/** Current balance of an account in microCCD. */
export async function balanceOf(address: string): Promise<bigint> {
  const info = await client.getAccountInfo(AccountAddress.fromBase58(address));
  return info.accountAmount.microCcdAmount;
}

/** GET that returns JSON, retried a few times because public testnet endpoints drop connections. */
export async function getJson<T>(url: string, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`${new URL(url).host} could not be reached (${(lastError as Error).message})`);
}
