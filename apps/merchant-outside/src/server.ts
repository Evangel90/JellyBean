// An independent shop. It has its own receiving account and no access to JellyBean's database.
// Everything it knows about a buyer comes from the badge the agent presents and the chain.
import express from 'express';
import { sell, type GuardConfig, type Item } from '@jellybean/guard';

/** A catalogue entry: what the guard needs to decide, plus the words the shop window shows. */
export interface Listing extends Item {
  /** One short line for the product grid. */
  note: string;
  /** A sentence or two for the product page. */
  description: string;
}

export const CATALOGUE: Listing[] = [
  {
    id: 'book-001',
    name: 'The Money Tree',
    priceMicroCcd: 1_000_000n,
    note: 'Picture book',
    description: 'A picture book about a girl who plants a coin and learns what really makes money grow. 32 pages, hardback.',
  },
  {
    id: 'starmap-001',
    name: 'Star map',
    priceMicroCcd: 1_000_000n,
    minAge: 6,
    note: 'Glows in the dark',
    description: 'A fold-out map of the night sky that glows after dark. Comes with a card of easy things to find.',
  },
  {
    id: 'seeds-001',
    name: 'Seed bombs',
    priceMicroCcd: 800_000n,
    minAge: 6,
    note: 'Wildflowers, set of 6',
    description: 'Six clay balls packed with wildflower seeds. Throw them on bare soil in spring and wait.',
  },
  {
    id: 'kite-001',
    name: 'Kite kit',
    priceMicroCcd: 1_800_000n,
    minAge: 6,
    note: 'Build and fly',
    description: 'Paper, sticks, string and a tail. Takes about an hour to build and needs a breezy day to fly.',
  },
  {
    id: 'puzzle-001',
    name: 'Puzzle box',
    priceMicroCcd: 3_000_000n,
    minAge: 8,
    note: '500 pieces, a map',
    description: 'A 500-piece jigsaw of an old sea chart, in a wooden box with a sliding lid.',
  },
  {
    id: 'game-13',
    name: 'Space Raiders',
    priceMicroCcd: 1_500_000n,
    minAge: 13,
    note: 'Video game, ages 13+',
    description: 'A fast space shooter with online play. Rated for ages 13 and up.',
  },
  {
    id: 'console-001',
    name: 'Handheld game console',
    priceMicroCcd: 50_000_000n,
    note: 'With two games',
    description: 'A pocket-sized console with a colour screen and two games built in.',
  },
];

export function createMerchant(config: GuardConfig) {
  const app = express();

  app.get('/items', (_req, res) => {
    res.json(
      CATALOGUE.map((i) => ({
        id: i.id,
        name: i.name,
        priceMicroCcd: i.priceMicroCcd.toString(),
        minAge: i.minAge ?? null,
        note: i.note,
        description: i.description,
      })),
    );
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
