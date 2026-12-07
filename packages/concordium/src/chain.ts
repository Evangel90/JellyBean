import { AccountAddress } from '@concordium/web-sdk';
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';
import { simLedger } from './sim.ts';

export const GRPC_HOST = process.env.CCD_GRPC_HOST ?? 'grpc.testnet.concordium.com';
export const GRPC_PORT = Number(process.env.CCD_GRPC_PORT ?? 20000);
export const WALLET_PROXY = process.env.CCD_WALLET_PROXY ?? 'https://wallet-proxy.testnet.concordium.com';

export const client = new ConcordiumGRPCNodeClient(GRPC_HOST, GRPC_PORT, credentials.createSsl());

/** The explorer page for a transaction. A transaction simulated in a demo sandbox gets the web app's page that says so instead. */
export const explorerTx = (hash: string) => (hash.startsWith('sim-') ? `/simulated?tx=${hash}` : `https://ccdexplorer.io/testnet/transaction/${hash}`);
/** The explorer page for an account. An account that exists only in a demo sandbox gets the web app's page that says so. */
export const explorerAccount = (address: string) => (simLedger()?.isSimAccount(address) ? `/simulated?account=${address}` : `https://ccdexplorer.io/testnet/account/${address}`);

/** Current balance of an account in microCCD, as the chain has it. */
export async function chainBalanceOf(address: string): Promise<bigint> {
  const info = await client.getAccountInfo(AccountAddress.fromBase58(address));
  return info.accountAmount.microCcdAmount;
}

/** Current balance of an account in microCCD. In a demo sandbox, with the sandbox's simulated transfers applied. */
export async function balanceOf(address: string): Promise<bigint> {
  const sim = simLedger();
  return sim ? sim.balance(address, () => chainBalanceOf(address)) : chainBalanceOf(address);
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
