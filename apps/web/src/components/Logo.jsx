import Link from 'next/link';
import { BeanMark } from './art/Bean';

export function Logo({ href = '/', size = 34, style }) {
  return (
    <Link className="logo" href={href} style={style}>
      <span className="avatar av-grape" style={{ width: size, height: size }}><BeanMark /></span>
      JellyBean
    </Link>
  );
}
