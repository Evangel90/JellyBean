'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code that opens the public badge check for this badge. */
export function BadgeQr({ badge, size = 168, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!badge) return;
    const url = `${window.location.origin}/check?badge=${encodeURIComponent(badge)}`;
    QRCode.toDataURL(url, { margin: 2, width: size * 2, color: { dark: '#1C1A2B', light: '#FFFFFF' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [badge, size]);
  const frame = { width: size, height: size, borderRadius: 10, border: '1px solid var(--border)', background: '#fff' };
  return src ? <img src={src} alt={label ?? 'QR code for this badge'} style={frame} /> : <div className="sk" style={frame} aria-hidden="true"></div>;
}
