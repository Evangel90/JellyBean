'use client';
import { setMusic, useMusic } from '@/lib/music';

/** Switches the background music on the child's pages on and off, and remembers the choice. */
export function MusicToggle() {
  const on = useMusic();
  const label = on ? 'Turn the music off' : 'Turn the music on';
  return (
    <button type="button" className="theme-toggle" onClick={() => setMusic(!on)} aria-pressed={on} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 17.5V6l10-2v11.5" />
        <circle cx="6.5" cy="17.5" r="2.5" />
        <circle cx="16.5" cy="15.5" r="2.5" />
        {on ? null : <path d="M4 4l16 16" />}
      </svg>
    </button>
  );
}
