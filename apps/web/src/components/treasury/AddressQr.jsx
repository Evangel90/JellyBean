'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code of an account address, for scanning with a wallet app. Always dark on white so it scans in both themes. */
export function AddressQr({ address, size = 168, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!address) return;
    QRCode.toDataURL(address, { margin: 2, width: size * 2, color: { dark: '#1C1A2B', light: '#FFFFFF' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [address, size]);
  const frame = { width: size, height: size, maxWidth: '100%', borderRadius: 10, border: '1px solid var(--border)', background: '#fff' };
  return src ? <img src={src} alt={label ?? 'QR code of the account address'} style={frame} /> : <div className="sk" style={frame} aria-hidden="true"></div>;
}
