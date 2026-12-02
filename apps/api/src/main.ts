import { createApi } from './server.ts';

const port = Number(process.env.PORT ?? 4020);
createApi().listen(port, () => console.log(`JellyBean API on http://localhost:${port}`));
