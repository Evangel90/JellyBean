import Link from 'next/link';
import { BeanMark } from './art/Bean';

export function Logo({ href = '/', size = 34, style }) {
  return (
    <Link className="logo" href={href} style={style}>
      <span className="logo-mark" style={{ width: Math.round(size * 1.4) }}><BeanMark /></span>
      JellyBean
    </Link>
  );
}
