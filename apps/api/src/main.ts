import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Local settings (the chat's API key, the proof switches) live in .env at the repo root, which git
// ignores. Values already in the environment win, so a host's own settings are never overridden.
const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const { createApi } = await import('./server.ts');
const port = Number(process.env.PORT ?? 4020);
createApi().listen(port, () => console.log(`JellyBean API on http://localhost:${port}`));
