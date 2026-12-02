import type { ReactNode } from 'react';

// Kite & Pebble is an independent shop with its own look, so it brings its own typefaces.
const SHOP_FONTS = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500..700&family=Work+Sans:wght@400..600&display=swap';

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <link rel="stylesheet" href={SHOP_FONTS} precedence="default" />
      {children}
    </>
  );
}
