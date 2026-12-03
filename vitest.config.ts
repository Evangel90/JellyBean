import { defineConfig } from 'vitest/config';

// Unit tests only: nothing here touches the network. The live check is scripts/e2e-purchase.ts.
export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/api/src/**/*.test.ts', 'apps/web/src/lib/**/*.test.ts', 'apps/merchant-outside/src/**/*.test.ts'],
    environment: 'node',
  },
});
