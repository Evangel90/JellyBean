// The jelly bean avatar. Colour comes from an `av-<flavour>` class (grape, tangerine, mint, cherry, honey, sky).
export function BeanFace({ className = '', style }) {
  return (
    <span className={`avatar ${className}`} style={style}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M22 8c13-5 33 2 35 19 2 15-9 27-25 29C17 58 6 49 7 34 8 22 12 12 22 8z" fill="currentColor"></path>
        <circle cx="26" cy="32" r="3.2" fill="#1C1A2B"></circle>
        <circle cx="40" cy="32" r="3.2" fill="#1C1A2B"></circle>
        <path d="M28 41q5 4 10 0" stroke="#1C1A2B" strokeWidth="2.6" fill="none" strokeLinecap="round"></path>
      </svg>
    </span>
  );
}
