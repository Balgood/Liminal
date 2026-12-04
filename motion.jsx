import React, { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

function MotionMark() {
  const outer = useRef(null);
  const inner = useRef(null);
  const core = useRef(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animations = [];
    const updateMotion = () => {
      animations.forEach(animation => animation.cancel());
      animations = [];
      if (reducedMotion.matches) return;
      animations = [
        outer.current.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 30000, iterations: Infinity }),
        inner.current.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-360deg)' }], { duration: 22000, iterations: Infinity }),
        core.current.animate([{ transform: 'rotate(45deg) scale(.93)' }, { transform: 'rotate(45deg) scale(1.05)' }, { transform: 'rotate(45deg) scale(.93)' }], { duration: 6000, iterations: Infinity, easing: 'ease-in-out' })
      ];
    };
    updateMotion();
    reducedMotion.addEventListener('change', updateMotion);
    return () => {
      animations.forEach(animation => animation.cancel());
      reducedMotion.removeEventListener('change', updateMotion);
    };
  }, []);

  return <div className="orbit-art">
    <span ref={outer} className="orbit orbit-outer"><i /></span>
    <span ref={inner} className="orbit orbit-inner"><i /></span>
    <span ref={core} className="orbit-core"><span /></span>
  </div>;
}

const mount = document.getElementById('motion-mark');
if (mount) createRoot(mount).render(<MotionMark />);
