import Link from 'next/link';
import { Bean } from './art/Bean';

export function Logo({ href = '/', size = 34, style }) {
  return (
    <Link className="logo" href={href} style={style}>
      <Bean color="grape" face size={size} rotate={-8} />
      JellyBean
    </Link>
  );
}
