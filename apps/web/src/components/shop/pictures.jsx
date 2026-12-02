// Small drawn pictures for shop items. There are no product photos, so each kind of item gets a
// simple drawing. The drawings use fixed, mid-tone colours (an object keeps its colour whatever the
// theme) on a tile whose tint comes from the theme, so they read in light and in dark.
const C = {
  grape: '#7C4DFF',
  grapeDeep: '#5B34D6',
  tangerine: '#FF7B3A',
  mint: '#14C8A0',
  mintDeep: '#0E9E7E',
  cherry: '#FF4F7B',
  honey: '#FFC42E',
  sky: '#2FA8FF',
  skyDeep: '#1B7FD0',
  paper: '#FFF8EC',
  ink: '#2A1E5C',
  night: '#2B2F8F',
};

const STAR = 'M32 9l6.6 13.9 15.2 2-11.1 10.6 2.8 15.1L32 43.2 18.5 50.6l2.8-15.1L10.2 24.9l15.2-2z';

const DRAW = {
  book: (
    <>
      <path d="M14 14a4 4 0 0 1 4-4h30v40H18a4 4 0 0 0-4 4z" fill={C.grape} />
      <path d="M14 54a4 4 0 0 1 4-4h30v6H18a4 4 0 0 1-4-2z" fill={C.paper} />
      <path d="M18 56h30" stroke={C.grapeDeep} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 19l2.8 5.8 6.4.9-4.7 4.4 1.2 6.3-5.7-3.1-5.7 3.1 1.2-6.3-4.7-4.4 6.4-.9z" fill={C.honey} />
    </>
  ),
  comic: (
    <>
      <rect x="12" y="8" width="40" height="48" rx="4" fill={C.paper} />
      <rect x="16" y="12" width="15" height="18" rx="2" fill={C.sky} />
      <rect x="34" y="12" width="14" height="10" rx="2" fill={C.honey} />
      <rect x="34" y="25" width="14" height="5" rx="2" fill={C.cherry} />
      <rect x="16" y="33" width="32" height="19" rx="2" fill={C.cherry} />
      <path d="M22 37h17a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-9l-4 4v-4h-4a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3z" fill={C.paper} />
      <path d="M24 41.5h13" stroke={C.ink} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  screen: (
    <>
      <rect x="8" y="14" width="42" height="32" rx="5" fill={C.grape} />
      <rect x="12" y="18" width="34" height="24" rx="2.5" fill={C.sky} />
      <path d="M26 24.5v11l9-5.5z" fill={C.paper} />
      <circle cx="46" cy="44" r="11" fill={C.honey} />
      <circle cx="46" cy="44" r="7.5" fill={C.paper} />
      <path d="M46 39.5V44l3 2" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  film: (
    <>
      <circle cx="22" cy="20" r="7" fill={C.honey} />
      <circle cx="32" cy="15" r="8" fill={C.paper} />
      <circle cx="42" cy="20" r="7" fill={C.honey} />
      <circle cx="27" cy="24" r="6" fill={C.paper} />
      <circle cx="37" cy="24" r="6" fill={C.honey} />
      <path d="M15 24h34l-4 30a3 3 0 0 1-3 2.6H22a3 3 0 0 1-3-2.6z" fill={C.cherry} />
      <path d="M24.5 24l2 32.6h5V24zM35.5 24v32.6h3.5L42.5 24z" fill={C.paper} />
    </>
  ),
  bell: (
    <>
      <path d="M12 16l-4-3M9 24H4M52 16l4-3M55 24h5" stroke={C.honey} strokeWidth="3" strokeLinecap="round" />
      <path d="M12 42a20 20 0 0 1 40 0z" fill={C.mint} />
      <path d="M20 36a13 13 0 0 1 9-10" stroke={C.paper} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <rect x="8" y="42" width="48" height="7" rx="3.5" fill={C.mintDeep} />
      <circle cx="32" cy="20" r="4" fill={C.mintDeep} />
      <path d="M44 49l8 6" stroke={C.grape} strokeWidth="4" strokeLinecap="round" />
      <circle cx="53" cy="55.5" r="3.5" fill={C.grape} />
    </>
  ),
  ball: (
    <>
      <circle cx="32" cy="32" r="22" fill={C.sky} />
      <path d="M32 10a22 22 0 0 1 0 44c7-6 10-13 10-22s-3-16-10-22z" fill={C.paper} />
      <path d="M12 24c8 4 32 4 40 0M12 40c8-4 32-4 40 0" stroke={C.cherry} strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </>
  ),
  game: (
    <>
      <path d="M18 20h28a12 12 0 0 1 12 12v6a8 8 0 0 1-14.4 4.8L41 39H23l-2.6 3.8A8 8 0 0 1 6 38v-6a12 12 0 0 1 12-12z" fill={C.grape} />
      <path d="M19 26v9M14.5 30.5h9" stroke={C.paper} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="41" cy="33" r="3" fill={C.honey} />
      <circle cx="48" cy="28" r="3" fill={C.cherry} />
    </>
  ),
  sweet: (
    <>
      <path d="M20 32L7 22v20zM44 32l13-10v20z" fill={C.honey} />
      <circle cx="32" cy="32" r="14" fill={C.cherry} />
      <path d="M23 25c6-3 12 3 9 8s3 9 8 6" stroke={C.paper} strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </>
  ),
  star: <path d={STAR} fill={C.honey} stroke={C.honey} strokeWidth="3" strokeLinejoin="round" />,
  gift: (
    <>
      <rect x="12" y="28" width="40" height="27" rx="4" fill={C.tangerine} />
      <rect x="9" y="20" width="46" height="11" rx="3" fill={C.cherry} />
      <rect x="28" y="20" width="8" height="35" fill={C.paper} />
      <path d="M32 20c-3-9-14-10-14-4s9 5 14 4zm0 0c3-9 14-10 14-4s-9 5-14 4z" fill={C.honey} />
    </>
  ),
  paint: (
    <>
      <path d="M30 10C16 10 7 20 7 31s9 21 21 21c5 0 6-3 5-6s1-6 6-6h6c7 0 10-5 10-11C55 18 44 10 30 10z" fill={C.paper} />
      <circle cx="20" cy="26" r="4.5" fill={C.cherry} />
      <circle cx="31" cy="19" r="4.5" fill={C.honey} />
      <circle cx="43" cy="24" r="4.5" fill={C.sky} />
      <circle cx="18" cy="38" r="4.5" fill={C.mint} />
      <path d="M38 52l17-17" stroke={C.grape} strokeWidth="4.5" strokeLinecap="round" />
    </>
  ),
  bike: (
    <>
      <circle cx="16" cy="42" r="10" fill="none" stroke={C.sky} strokeWidth="4" />
      <circle cx="48" cy="42" r="10" fill="none" stroke={C.sky} strokeWidth="4" />
      <path d="M16 42l10-18h16l6 18M26 24l8 18h-18M42 24l-8 18" fill="none" stroke={C.cherry} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 20h8M40 18h7" stroke={C.honey} strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  // Drawings for the outside shop's shelves.
  map: (
    <>
      <rect x="9" y="12" width="46" height="40" rx="5" fill={C.night} />
      <path d="M17 40l9-12 10 6 11-13" stroke={C.sky} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray="1 4" />
      <circle cx="17" cy="40" r="3" fill={C.honey} />
      <circle cx="26" cy="28" r="2.5" fill={C.paper} />
      <circle cx="36" cy="34" r="3" fill={C.honey} />
      <circle cx="47" cy="21" r="3.5" fill={C.paper} />
      <circle cx="20" cy="20" r="1.5" fill={C.paper} />
      <circle cx="45" cy="44" r="1.5" fill={C.paper} />
    </>
  ),
  seeds: (
    <>
      <path d="M32 44V24" stroke={C.mintDeep} strokeWidth="4" strokeLinecap="round" />
      <path d="M32 30c-12 0-15-8-15-13 9 0 15 4 15 13zM32 26c0-9 6-14 15-14 0 8-5 14-15 14z" fill={C.mint} />
      <ellipse cx="32" cy="48" rx="16" ry="9" fill={C.tangerine} />
      <circle cx="26" cy="46" r="1.8" fill={C.paper} />
      <circle cx="37" cy="50" r="1.8" fill={C.paper} />
    </>
  ),
  kite: (
    <>
      <path d="M34 6l16 18-16 24-16-24z" fill={C.cherry} />
      <path d="M34 6l16 18H18z" fill={C.honey} />
      <path d="M34 6v42M18 24h32" stroke={C.paper} strokeWidth="2" />
      <path d="M34 48c-6 3 4 5-3 9" stroke={C.sky} strokeWidth="3" strokeLinecap="round" fill="none" />
    </>
  ),
  puzzle: (
    <path
      d="M12 22h11a6 6 0 1 1 12 0h11v11a6 6 0 1 0 0 12v9H35a6 6 0 1 0-12 0H12V43a6 6 0 1 1 0-10z"
      fill={C.mint}
      transform="translate(1 -3)"
    />
  ),
  console: (
    <>
      <rect x="6" y="18" width="52" height="28" rx="9" fill={C.sky} />
      <rect x="20" y="23" width="24" height="18" rx="2.5" fill={C.ink} />
      <path d="M25 36l5-6 4 4 3-3 4 5z" fill={C.mint} />
      <path d="M13 28v8M9 32h8" stroke={C.paper} strokeWidth="3" strokeLinecap="round" />
      <circle cx="51" cy="29" r="2.5" fill={C.honey} />
      <circle cx="51" cy="36" r="2.5" fill={C.cherry} />
    </>
  ),
  bag: (
    <>
      <path d="M14 22h36l3 30a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z" fill={C.tangerine} />
      <path d="M23 26v-6a9 9 0 0 1 18 0v6" stroke={C.paper} strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </>
  ),
};

/** Every picture a parent can choose for a family shop item, with the word a screen reader hears. */
export const PICTURE_CHOICES = [
  ['book', 'Book'],
  ['comic', 'Comic'],
  ['screen', 'Screen time'],
  ['film', 'Film night'],
  ['bell', 'Bell'],
  ['bike', 'Bike'],
  ['ball', 'Ball'],
  ['game', 'Game'],
  ['paint', 'Painting'],
  ['sweet', 'Sweet'],
  ['star', 'Star'],
  ['gift', 'Present'],
];

// Which tint sits behind each drawing. Chosen so the drawing's main colour stands off its tile.
const TINT = {
  book: 'honey', comic: 'sky', screen: 'mint', film: 'grape', bell: 'grape', bike: 'mint', ball: 'honey', game: 'honey',
  paint: 'grape', sweet: 'mint', star: 'grape', gift: 'sky', map: 'sky', seeds: 'honey', kite: 'sky', puzzle: 'tangerine',
  console: 'cherry', bag: 'grape',
};

export const hasPicture = (key) => Object.hasOwn(DRAW, key);
export const tintOf = (key) => TINT[key] ?? 'grape';

/** The drawing alone. It is decoration: the item's name is always written next to it. */
export function ItemPicture({ picture, size = 72, style }) {
  const key = hasPicture(picture) ? picture : 'bag';
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" style={{ display: 'block', flex: 'none', ...style }}>
      {DRAW[key]}
    </svg>
  );
}

/** A small rounded tile with the drawing on its tint, for rows and lists. */
export function PictureTile({ picture, size = 48 }) {
  const key = hasPicture(picture) ? picture : 'bag';
  return (
    <span className={`pic-tile tint-${tintOf(key)}`} style={{ width: size, height: size }}>
      <ItemPicture picture={key} size={Math.round(size * 0.72)} />
    </span>
  );
}
