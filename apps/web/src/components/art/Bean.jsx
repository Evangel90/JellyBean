// Jelly bean artwork. Everything here is drawn, not photographed: the product never shows a child's face.
const COLORS = {
  grape: ['#7C4DFF', '#5B2BE0'],
  tangerine: ['#FF7B3A', '#E65A17'],
  mint: ['#14C8A0', '#0A9C7C'],
  cherry: ['#FF4F7B', '#DB2A58'],
  honey: ['#FFC42E', '#E89F00'],
  sky: ['#2FA8FF', '#0F83DB'],
};

const BODY = 'M21 15C39-3 83 0 95 23c10 20-3 44-28 45-11 0-15-9-24-9-10 0-14 9-25 5C2 58 4 31 21 15Z';

/**
 * A glossy jelly bean. With `face` it becomes a character.
 * mood: 'happy' | 'wink' | 'oh' | 'calm'
 */
export function Bean({ color = 'grape', face = false, mood = 'happy', size = 64, rotate = 0, className, style, title }) {
  const [fill, shade] = COLORS[color] ?? COLORS.grape;
  return (
    <svg
      viewBox="0 0 100 72"
      width={size}
      height={size * 0.72}
      className={className}
      style={{ transform: rotate ? `rotate(${rotate}deg)` : undefined, flex: 'none', ...style }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={BODY} fill={fill} />
      <path d="M95 23c10 20-3 44-28 45-11 0-15-9-24-9-10 0-14 9-25 5 20 2 22-10 36-9 12 1 14 8 26 3 14-6 19-20 15-35Z" fill={shade} opacity=".55" />
      <path d="M24 24c7-9 19-14 31-14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".55" />
      <circle cx="66" cy="12" r="2.6" fill="#fff" opacity=".6" />
      {face ? (
        <g>
          {mood === 'wink' ? (
            <path d="M36 34q4-4 8 0" stroke="#1B1340" strokeWidth="3" strokeLinecap="round" fill="none" />
          ) : (
            <circle cx="40" cy="34" r="3.6" fill="#1B1340" />
          )}
          <circle cx="62" cy="34" r="3.6" fill="#1B1340" />
          {mood === 'oh' ? (
            <ellipse cx="51" cy="46" rx="3.4" ry="4.2" fill="#1B1340" />
          ) : mood === 'calm' ? (
            <path d="M46 45h10" stroke="#1B1340" strokeWidth="3" strokeLinecap="round" />
          ) : (
            <path d="M44 43q7 8 14 0" stroke="#1B1340" strokeWidth="3" strokeLinecap="round" fill="none" />
          )}
          <circle cx="33" cy="42" r="3.4" fill="#fff" opacity=".28" />
          <circle cx="69" cy="42" r="3.4" fill="#fff" opacity=".28" />
        </g>
      ) : null}
    </svg>
  );
}

const JAR_BEANS = [
  ['tangerine', 34, 214, -18], ['mint', 84, 222, 12], ['grape', 132, 216, -8], ['honey', 58, 190, 24], ['cherry', 110, 190, -26],
  ['sky', 150, 186, 16], ['grape', 30, 168, 10], ['mint', 76, 160, -14], ['honey', 124, 158, 6], ['cherry', 52, 134, -22],
  ['tangerine', 100, 130, 18], ['sky', 146, 132, -10],
];

/** A glass jar with beans in it. `fill` is how many beans show (0 to 12). */
export function Jar({ fill = 12, size = 220, className }) {
  return (
    <svg viewBox="0 0 220 280" width={size} height={size * (280 / 220)} className={className} aria-hidden="true">
      <rect x="52" y="6" width="116" height="34" rx="12" fill="#FF7B3A" />
      <rect x="52" y="28" width="116" height="12" rx="6" fill="#E65A17" opacity=".7" />
      <path d="M40 62c0-10 8-18 18-18h104c10 0 18 8 18 18v6c14 8 22 22 22 38v124c0 22-18 40-40 40H58c-22 0-40-18-40-40V106c0-16 8-30 22-38v-6Z" fill="var(--glass, rgba(107,59,255,.07))" stroke="var(--glass-edge, rgba(27,19,64,.2))" strokeWidth="3" />
      <g>
        {JAR_BEANS.slice(0, fill).map(([color, x, y, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r} 22 16)`}>
            <svg width="44" height="32" viewBox="0 0 100 72" overflow="visible">
              <path d={BODY} fill={COLORS[color][0]} />
              <path d="M24 24c7-9 19-14 31-14" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".5" />
            </svg>
          </g>
        ))}
      </g>
      <path d="M36 112v104" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".45" />
      <path d="M36 92v6" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".45" />
    </svg>
  );
}

/** Shield with a tick: the "verified adult" mark. */
export function Shield({ size = 72, className }) {
  return (
    <svg viewBox="0 0 72 80" width={size} height={size * (80 / 72)} className={className} aria-hidden="true">
      <path d="M36 4 66 15v24c0 19-13 32-30 37C19 71 6 58 6 39V15L36 4Z" fill="#14C8A0" />
      <path d="M36 4 66 15v24c0 19-13 32-30 37V4Z" fill="#0A9C7C" opacity=".5" />
      <path d="M23 40l9 9 17-19" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/**
 * The bean face used inside every avatar circle. It takes its colour from the surrounding
 * `av-<flavour>` class, so one drawing serves every child, agent and the logo.
 */
export function BeanMark() {
  return (
    <svg viewBox="0 0 100 72" aria-hidden="true">
      <path d={BODY} fill="currentColor" />
      <path d="M24 24c7-9 19-14 31-14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".5" />
      <circle cx="40" cy="34" r="3.8" fill="#1B1340" />
      <circle cx="62" cy="34" r="3.8" fill="#1B1340" />
      <path d="M44 43q7 8 14 0" stroke="#1B1340" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
