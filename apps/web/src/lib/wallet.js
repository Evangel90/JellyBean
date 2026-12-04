'use client';
// The Concordium browser wallet (a browser extension), as the pages use it: connect, sign in, send a
// transaction the API asked for, send CCD, and make the 18+ proof.
//
// The Concordium SDK is large, so it is loaded only inside the functions that need it. Pages that
// never touch the wallet do not download it, and nothing here runs on the server.
//
// Every failure is a WalletError with a short `code`:
//   not_installed  the extension is not in this browser
//   locked         the wallet is locked or not set up yet
//   no_account     the wallet has no account connected to this site
//   wrong_network  the wallet is on another network than Testnet
//   wrong_account  the wallet's selected account is not the one this family signed in with
//   no_funds       the account has too little CCD to pay the fee for what it is asked to sign
//   rejected       the person said no in the wallet
//   failed         anything else; `message` carries the reason

/** The genesis block of Concordium Testnet, which is how the wallet names its network. */
export const TESTNET_GENESIS = '4221332d34e1694168c2a0c0b3fd0f273809612cb13d000d5c2e00e85f50f796';

const TEXT = {
  not_installed: 'The Concordium Wallet extension was not found in this browser.',
  locked: 'Your wallet is locked or not set up yet. Open the Concordium Wallet extension, unlock it, and try again.',
  no_account: 'Your wallet has no account connected to this site. Open the wallet, pick an account, and allow this site to connect.',
  wrong_network: 'Your wallet is on another network. Switch it to Testnet (in the wallet: Settings, then Network), and try again.',
  wrong_account: 'Your wallet is on a different account from the one you signed in with. Switch back to that account in the wallet, and try again.',
  no_funds: 'Your wallet account has too little test CCD to pay the network fee. It needs about 30 CCD for each step. Add test CCD to the account, and this carries on by itself.',
  rejected: 'You declined this in your wallet. Nothing was sent.',
  failed: 'The wallet could not do that.',
};

export class WalletError extends Error {
  constructor(code, detail) {
    super(code === 'failed' && detail ? `The wallet could not do that: ${detail}` : TEXT[code] ?? TEXT.failed);
    this.name = 'WalletError';
    this.code = code;
  }
}

/** Turns whatever the wallet threw (an Error, a string, or nothing at all) into a WalletError. */
export function asWalletError(err) {
  if (err instanceof WalletError) return err;
  const detail = typeof err === 'string' ? err : err?.message ? String(err.message) : '';
  if (/reject|denied|declin|cancel/i.test(detail)) return new WalletError('rejected');
  if (/locked/i.test(detail)) return new WalletError('locked');
  if (/not (been )?(connected|allowlisted|whitelisted)|no account/i.test(detail)) return new WalletError('no_account');
  return new WalletError('failed', detail.slice(0, 200));
}

/** The words to show for any error from this file. */
export const walletText = (err) => asWalletError(err).message;

/** The wallet's API object, or a `not_installed` error when the extension is absent. */
async function provider(timeout = 1200) {
  if (typeof window === 'undefined') throw new WalletError('not_installed');
  if (window.concordium) return window.concordium;
  try {
    // The extension injects itself a moment after the page starts, so this waits briefly for it.
    const { detectConcordiumProvider } = await import('@concordium/browser-wallet-api-helpers');
    return await detectConcordiumProvider(timeout);
  } catch {
    throw new WalletError('not_installed');
  }
}

/** Whether the extension is in this browser. */
export async function detect(timeout) {
  try {
    await provider(timeout);
    return true;
  } catch {
    return false;
  }
}

async function ensureTestnetOn(wallet) {
  let chain;
  try {
    chain = await wallet.getSelectedChain();
  } catch (err) {
    throw asWalletError(err);
  }
  if (!chain) throw new WalletError('locked');
  if (String(chain).toLowerCase() !== TESTNET_GENESIS) throw new WalletError('wrong_network');
}

/** Throws `wrong_network` (or `locked`) unless the wallet is on Testnet. */
export async function ensureTestnet() {
  await ensureTestnetOn(await provider());
}

/**
 * Asks the wallet to connect to this site (the wallet prompts the first time) and returns the
 * account it is on. The wallet must be on Testnet.
 */
export async function connect() {
  const wallet = await provider();
  let account;
  try {
    // `connect` prompts to unlock and to allow this site, and answers with the selected account.
    account = await wallet.connect();
    if (!account && typeof wallet.requestAccounts === 'function') account = (await wallet.requestAccounts())?.[0];
  } catch (err) {
    throw asWalletError(err);
  }
  await ensureTestnetOn(wallet);
  if (!account) throw new WalletError('no_account');
  return account;
}

/** The account the wallet is on right now for this site, without prompting. Null when locked or not connected. */
export async function currentAccount() {
  try {
    return (await (await provider()).getMostRecentlySelectedAccount()) ?? null;
  } catch {
    return null;
  }
}

/** The wallet, checked: on Testnet and on `account`. Used before anything is signed for a family. */
async function walletFor(account) {
  const wallet = await provider();
  await ensureTestnetOn(wallet);
  let selected;
  try {
    selected = await wallet.getMostRecentlySelectedAccount();
  } catch (err) {
    throw asWalletError(err);
  }
  if (!selected) throw new WalletError('no_account');
  if (selected !== account) throw new WalletError('wrong_account');
  return wallet;
}

/** Throws unless the wallet is on Testnet and on `account`. Sends nothing and shows no prompt. */
export async function checkWallet(account) {
  await walletFor(account);
  // A registry call costs 14 to 27 CCD on testnet. With less, the wallet cannot send it and the request just times out.
  const me = await fetch('/api/families/me').then((res) => (res.ok ? res.json() : null), () => null);
  const balance = me?.parent?.address === account ? me.parent.balanceMicroCcd : null;
  if (balance != null && BigInt(balance) < 30_000_000n) throw new WalletError('no_funds');
}

async function postJson(path, body) {
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('The request could not be sent. Check your connection and try again.');
  }
  const answer = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(answer?.text ?? answer?.error ?? `HTTP ${res.status}`), { status: res.status, code: answer?.error });
  return answer;
}

/**
 * Proves to this site that the wallet holds `address`: asks the server for a short text, has the
 * wallet sign it, and returns what the server needs to check it. No transaction, no fee.
 */
export async function signChallenge(address) {
  const wallet = await provider();
  await ensureTestnetOn(wallet);
  const { message, token } = await postJson('/sign-in/wallet/challenge', { address });
  let signature;
  try {
    signature = await wallet.signMessage(address, message);
  } catch (err) {
    throw asWalletError(err);
  }
  return { address, message, token, signature };
}

/** Signs this browser in as the family of `address`. Resolves with `{ address, next }`. */
export async function signIn(address, next) {
  return postJson('/sign-in/wallet/verify', { ...(await signChallenge(address)), next });
}

/** Leaves child mode for a wallet family: the same proof as sign-in, for the same account. */
export async function leaveChildMode(address) {
  // Connect first, so a wallet that has forgotten this site asks again instead of failing.
  if ((await connect()) !== address) throw new WalletError('wrong_account');
  return postJson('/kid/session/leave', await signChallenge(address));
}

/**
 * Sends one contract call the API is waiting for. `call` is an entry's `call` from GET /wallet/pending:
 * { contract: { index, subindex }, receiveName, maxEnergy, parameters, parameterSchema }.
 * The wallet shows the call, the parent approves, and the wallet sends it. Resolves with the transaction hash.
 */
export async function sendCall(account, call) {
  const wallet = await walletFor(account);
  const sdk = await import('@concordium/web-sdk');
  const payload = {
    amount: sdk.CcdAmount.zero(),
    address: sdk.ContractAddress.create(BigInt(call.contract.index), BigInt(call.contract.subindex ?? 0)),
    receiveName: sdk.ReceiveName.fromString(call.receiveName),
    maxContractExecutionEnergy: sdk.Energy.create(BigInt(call.maxEnergy)),
  };
  try {
    // A call with no parameter has no schema either.
    if (call.parameters === undefined || call.parameters === null || !call.parameterSchema) return await wallet.sendTransaction(account, sdk.AccountTransactionType.Update, payload);
    return await wallet.sendTransaction(account, sdk.AccountTransactionType.Update, payload, call.parameters, { type: 'parameter', value: call.parameterSchema });
  } catch (err) {
    throw asWalletError(err);
  }
}

/** Sends CCD from the parent's account, an ordinary transfer. `microCcd` is a string or bigint. Resolves with the transaction hash. */
export async function sendTransfer(account, toAddress, microCcd) {
  const wallet = await walletFor(account);
  const sdk = await import('@concordium/web-sdk');
  try {
    return await wallet.sendTransaction(account, sdk.AccountTransactionType.Transfer, {
      amount: sdk.CcdAmount.fromMicroCcd(BigInt(microCcd)),
      toAddress: sdk.AccountAddress.fromBase58(toAddress),
    });
  } catch (err) {
    throw asWalletError(err);
  }
}

/**
 * Asks the wallet for a proof. `request` is the `verificationRequest` from POST /proof/request, as JSON.
 * Resolves with the presentation as plain JSON, ready to post to /proof/verify.
 */
export async function requestProof(request, account) {
  const wallet = account ? await walletFor(account) : await provider();
  if (!account) await ensureTestnetOn(wallet);
  if (typeof wallet.requestVerifiablePresentationV1 !== 'function') {
    throw new WalletError('failed', 'this version of the Concordium Wallet cannot make this kind of proof. Update the extension and try again');
  }
  const sdk = await import('@concordium/web-sdk');
  let typed = request;
  try {
    // The wallet takes the SDK's own type; the API hands us its JSON form.
    typed = sdk.VerificationRequestV1.fromJSON(request);
  } catch {
    // Left as JSON: the wallet reports it if it cannot read the request.
  }
  let presentation;
  try {
    presentation = await wallet.requestVerifiablePresentationV1(typed);
  } catch (err) {
    throw asWalletError(err);
  }
  // Through JSON once, so class instances become their JSON form and big numbers become strings.
  return JSON.parse(JSON.stringify(presentation, (_key, value) => (typeof value === 'bigint' ? value.toString() : value)));
}
