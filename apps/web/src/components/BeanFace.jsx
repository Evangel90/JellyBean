// A child's or agent's avatar: the shared bean drawing in a coloured circle.
// Colour comes from an `av-<flavour>` class (grape, tangerine, mint, cherry, honey, sky).
import { BeanMark } from './art/Bean';

export function BeanFace({ className = '', style }) {
  return (
    <span className={`avatar ${className}`} style={style}>
      <BeanMark />
    </span>
  );
}
