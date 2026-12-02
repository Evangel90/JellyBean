import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs';

export const GRPC_HOST = process.env.CCD_GRPC_HOST ?? 'grpc.testnet.concordium.com';
export const GRPC_PORT = Number(process.env.CCD_GRPC_PORT ?? 20000);
export const WALLET_PROXY = process.env.CCD_WALLET_PROXY ?? 'https://wallet-proxy.testnet.concordium.com';

export const client = new ConcordiumGRPCNodeClient(GRPC_HOST, GRPC_PORT, credentials.createSsl());

export const explorerTx = (hash: string) => `https://ccdexplorer.io/testnet/transaction/${hash}`;
export const explorerAccount = (address: string) => `https://ccdexplorer.io/testnet/account/${address}`;
