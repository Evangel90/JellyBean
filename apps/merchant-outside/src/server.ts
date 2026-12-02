// An independent shop. It has its own receiving account and no access to JellyBean's database.
// Everything it knows about a buyer comes from the badge the agent presents and the chain.
import express from 'express';
import { sell, type Item } from '@jellybean/guard';

export const CATALOGUE: Item[] = [
  { id: 'book-001', name: 'The Money Tree (picture book)', priceMicroCcd: 1_000_000n },
  { id: 'game-13', name: 'Space Raiders (ages 13+)', priceMicroCcd: 1_500_000n, minAge: 13 },
  { id: 'console-001', name: 'Handheld game console', priceMicroCcd: 50_000_000n },
];

export function createMerchant(config: { payTo: string; facilitatorUrl: string; requireAdultProof?: boolean }) {
  const app = express();

  app.get('/items', (_req, res) => {
    res.json(CATALOGUE.map((i) => ({ id: i.id, name: i.name, priceMicroCcd: i.priceMicroCcd.toString(), minAge: i.minAge ?? null })));
  });

  app.get(
    '/items/:id',
    sell(
      config,
      (req) => CATALOGUE.find((i) => i.id === req.params.id),
      (item) => `Order confirmed: ${item.name}`,
    ),
  );

  return app;
}
