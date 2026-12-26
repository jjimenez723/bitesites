import { memo, useEffect, useId, useMemo, useRef } from 'react';
import bitClosedEyes from '../assets/bit-closed-eyes.svg';
import { bitMarkup, startBitGaze } from '../lib/bit-gaze';

// Memoised because React rewrites dangerouslySetInnerHTML on every re-render,
// which would swap out the pupil elements the gaze effect is animating.
export const BitMascot = memo(function BitMascot({
  className = '',
  decorative = true,
  label = 'Bit, the BiteSites mascot',
  eyesClosed = false
}) {
  const rootRef = useRef(null);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markup = useMemo(() => bitMarkup(`bit-${instanceId}`), [instanceId]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    return startBitGaze(root);
  }, []);

  return <span
    ref={rootRef}
    className={`bit-mascot ${eyesClosed ? 'bit-mascot-eyes-closed' : ''} ${className}`.trim()}
    role={decorative ? undefined : 'img'}
    aria-hidden={decorative ? 'true' : undefined}
    aria-label={decorative ? undefined : label}
  >
    <span className="bit-mascot-art" dangerouslySetInnerHTML={{ __html: markup }} />
    <img className="bit-mascot-closed-eyes" src={bitClosedEyes} alt="" aria-hidden="true" />
  </span>;
});
