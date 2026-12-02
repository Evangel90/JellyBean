// Step 1 of dev setup: create a seed phrase and a testnet identity request, then wait for the
// identity provider to redirect back to this machine. Saves the result to .secrets/code_uri.txt.
import fs from 'node:fs';
import http from 'node:http';
import { ConcordiumHdWallet, createIdentityRequestWithKeys } from '@concordium/web-sdk';
import { generateMnemonic } from 'bip39';
import { CODE_URI_FILE, SECRETS_DIR, WALLET_PROXY, client, loadState, saveState } from '@jellybean/concordium';

const PORT = 4173;
const REDIRECT = `http://localhost:${PORT}/confirm-identity`;

const state = loadState() ?? { seedPhrase: generateMnemonic(256), ip: 0, identityIndex: 0, accounts: {} };
saveState(state);

if (fs.existsSync(CODE_URI_FILE)) {
  const previous = (await (await fetch(fs.readFileSync(CODE_URI_FILE, 'utf8').trim())).json()) as { status: string };
  if (previous.status !== 'error') {
    console.log(`An identity result is already saved (status: ${previous.status}). Run "pnpm accounts" next.`);
    process.exit(0);
  }
  // A failed issuance cannot be reused. Start again with the next identity index.
  if (Object.keys(state.accounts).length > 0) throw new Error('Accounts already exist for this identity; not replacing it.');
  state.identityIndex += 1;
  saveState(state);
  fs.rmSync(CODE_URI_FILE);
  console.log(`Previous identity attempt failed. Retrying with identity index ${state.identityIndex}.\n`);
}

const globalContext = await client.getCryptographicParameters();
const idps = (await (await fetch(`${WALLET_PROXY}/v1/ip_info`)).json()) as any[];
const idp = idps.find((i) => i.ipInfo.ipIdentity === state.ip);
if (!idp) throw new Error(`Identity provider ${state.ip} not found on testnet`);

const wallet = ConcordiumHdWallet.fromSeedPhrase(state.seedPhrase, 'Testnet');
const idObjectRequest = createIdentityRequestWithKeys({
  arsInfos: idp.arsInfos,
  arThreshold: Math.min(Object.keys(idp.arsInfos).length - 1, 255),
  ipInfo: idp.ipInfo,
  globalContext,
  idCredSec: wallet.getIdCredSec(state.ip, state.identityIndex).toString('hex'),
  prfKey: wallet.getPrfKey(state.ip, state.identityIndex).toString('hex'),
  blindingRandomness: wallet.getSignatureBlindingRandomness(state.ip, state.identityIndex).toString('hex'),
});

const params = new URLSearchParams({
  scope: 'identity',
  response_type: 'code',
  redirect_uri: REDIRECT,
  state: JSON.stringify({ idObjectRequest }),
});
const start = await fetch(`${idp.metadata.issuanceStart}?${params}`, { redirect: 'manual' });
const openUrl = start.headers.get('location');
if (!openUrl) throw new Error(`Identity provider did not return a redirect (status ${start.status})`);

// The provider redirects to REDIRECT#code_uri=<url>. A fragment never reaches the server,
// so the page posts it back.
const page = `<!doctype html><meta charset="utf-8"><title>JellyBean identity</title>
<body style="font-family:system-ui;padding:40px"><p id="m">Saving…</p><script>
const p = new URLSearchParams(location.hash.slice(1));
const v = p.get('code_uri') || p.get('error') || '';
fetch('/save', { method: 'POST', body: location.hash.slice(1) })
  .then(r => r.text()).then(t => document.getElementById('m').textContent = t);
</script></body>`;

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/save') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const p = new URLSearchParams(body);
      const codeUri = p.get('code_uri');
      if (!codeUri) {
        res.end(`The identity provider returned no result: ${body || 'empty response'}`);
        console.error('No code_uri in callback:', body);
        return;
      }
      fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
      fs.writeFileSync(CODE_URI_FILE, codeUri, { mode: 0o600 });
      res.end('Identity saved. You can close this tab and return to the terminal.');
      console.log('Identity result saved. Run "pnpm accounts" next.');
      server.close();
      setTimeout(() => process.exit(0), 200);
    });
    return;
  }
  res.setHeader('content-type', 'text/html');
  res.end(page);
});

server.listen(PORT, () => {
  console.log('Open this URL and complete the test identity verification:\n');
  console.log(openUrl.startsWith('http') ? openUrl : new URL(openUrl, idp.metadata.issuanceStart).toString());
  console.log(`\nWaiting for the redirect back to ${REDIRECT} …`);
});
