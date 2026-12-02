// A goal's picture: one of a small set of icons on a bean-coloured tile.
export const PICTURES = {
  target: { flavour: 'grape', label: 'Target' },
  gift: { flavour: 'tangerine', label: 'Gift' },
  home: { flavour: 'mint', label: 'Home' },
  book: { flavour: 'sky', label: 'Book' },
  bag: { flavour: 'cherry', label: 'Bag' },
  calendar: { flavour: 'honey', label: 'Day out' },
};

export function GoalPicture({ picture, size = 64 }) {
  const look = PICTURES[picture] ?? PICTURES.target;
  const key = PICTURES[picture] ? picture : 'target';
  return (
    <span className={`goal-pic av-${look.flavour}`} style={{ width: size, height: size, borderRadius: Math.round(size / 4) }} aria-hidden="true">
      <span className={`ic i-${key}`} style={{ width: size * 0.46, height: size * 0.46 }}></span>
    </span>
  );
}
