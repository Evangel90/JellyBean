// Puts the wallet and family state where the apps expect them (.secrets/ at the repo root) on a host
// that starts with an empty disk. Run before the API or the outside shop starts. It never overwrites a
// file that is already there, and never prints what the files hold.
//
//   node scripts/seed-secrets.mjs             write missing files from the environment
//   node scripts/seed-secrets.mjs pack <out>  on your machine: bundle .secrets/*.json|txt into <out> for JB_STATE_SEED_B64
//
// JB_WALLET_JSON_B64  base64 of .secrets/wallet.json (the seed phrase and account list)
// JB_STATE_SEED_B64   optional: base64 of a JSON object { "<file name>": "<file text>" } made by `pack`
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.secrets');
const SAFE_NAME = /^[\w-]+\.(json|txt)$/;

if (process.argv[2] === 'pack') {
  const out = process.argv[3];
  if (!out) throw new Error('usage: node scripts/seed-secrets.mjs pack <output file>');
  const names = fs.readdirSync(dir).filter((name) => SAFE_NAME.test(name));
  const bundle = Object.fromEntries(names.map((name) => [name, fs.readFileSync(path.join(dir, name), 'utf8')]));
  fs.writeFileSync(out, Buffer.from(JSON.stringify(bundle)).toString('base64'), { mode: 0o600 });
  console.log(`Packed ${names.length} files (${names.join(', ')}) into ${out}. Paste its contents into JB_STATE_SEED_B64, then delete it.`);
  process.exit(0);
}

fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const write = (name, text) => {
  const file = path.join(dir, name);
  if (fs.existsSync(file)) return console.log(`seed-secrets: ${name} is already there, left alone`);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
  console.log(`seed-secrets: wrote ${name}`);
};

const state = process.env.JB_STATE_SEED_B64?.trim();
if (state) {
  const bundle = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
  for (const [name, text] of Object.entries(bundle)) {
    if (!SAFE_NAME.test(name) || typeof text !== 'string') throw new Error(`seed-secrets: refusing odd entry "${name}"`);
    write(name, text);
  }
}

const wallet = process.env.JB_WALLET_JSON_B64?.trim();
if (wallet) {
  const text = Buffer.from(wallet, 'base64').toString('utf8');
  const parsed = JSON.parse(text); // fails loudly on a bad paste
  if (!parsed.seedPhrase || !parsed.accounts) throw new Error('seed-secrets: JB_WALLET_JSON_B64 does not look like wallet.json');
  write('wallet.json', text);
}

if (!fs.existsSync(path.join(dir, 'wallet.json'))) {
  console.error('seed-secrets: there is no .secrets/wallet.json and JB_WALLET_JSON_B64 is not set. The app cannot sign anything and will stop.');
  process.exit(1);
}
