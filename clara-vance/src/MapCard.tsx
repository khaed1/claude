import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';

const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
// Hand-inked sheet: Rome, the Tiber, and the road north to Fidenae. A sketch, not to scale.
export const MapCard: React.FC = () => {
  const f = useCurrentFrame();
  const road = 'M 560 1130 C 590 1010, 650 930, 640 830 C 632 750, 690 690, 700 600';
  const go = interpolate(f, [6, 38], [0, 1], { ...cb, easing: Easing.inOut(Easing.cubic) });
  const zoom = interpolate(f, [0, 80], [1.16, 1.0], { ...cb, easing: Easing.out(Easing.cubic) });
  const ink = '#3d2817';
  return (
    <AbsoluteFill style={{ background: '#e2cfa3', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="1080" height="1920" style={{ scale: String(zoom), rotate: `${interpolate(f, [0, 80], [-2.2, -0.6], cb)}deg` }}>
        <defs>
          <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.016" numOctaves="5" seed="8" /><feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.27  0 0 0 0 0.1  0 0 0 0.75 -0.22" /></filter>
          <filter id="wob"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" /><feDisplacementMap in="SourceGraphic" scale="9" /></filter>
          <radialGradient id="vig"><stop offset=".55" stopColor="#5a3614" stopOpacity="0" /><stop offset="1" stopColor="#4a2a0e" stopOpacity=".55" /></radialGradient>
        </defs>
        <rect x="-200" y="-200" width="1480" height="2320" filter="url(#paper)" />
        <g filter="url(#wob)" fill="none" stroke={ink} strokeLinecap="round">
          <path d="M 760 -60 C 620 160, 800 330, 610 480 C 470 600, 600 760, 480 880 C 380 980, 520 1080, 440 1190 C 380 1290, 250 1330, 190 1500 C 150 1620, 60 1660, -40 1720" stroke="#5f7f86" strokeWidth="46" opacity=".55" />
          <path d="M 760 -60 C 620 160, 800 330, 610 480 C 470 600, 600 760, 480 880 C 380 980, 520 1080, 440 1190 C 380 1290, 250 1330, 190 1500 C 150 1620, 60 1660, -40 1720" strokeWidth="4" strokeDasharray="70 26" opacity=".6" />
          {[[180, 560], [270, 620], [150, 700], [880, 880], [960, 960], [840, 1010], [900, 300], [990, 380], [700, 1420], [800, 1490]].map(([x, y], i) => <path key={i} d={`M ${x - 50} ${y} q 50 -78 100 0 M ${x + 4} ${y - 34} l 16 26`} strokeWidth="5" />)}
          {/* seven hills city */}
          <path d="M 470 1210 l 0 -70 l 36 0 l 0 -34 l 50 0 l 0 34 l 40 0 l 0 -20 l 60 0 l 0 90 z M 500 1210 l 0 -30 a 14 14 0 0 1 28 0 l 0 30 M 556 1210 l 0 -30 a 14 14 0 0 1 28 0 l 0 30 M 610 1210 l 0 -30 a 14 14 0 0 1 28 0 l 0 30" strokeWidth="7" fill="#cdb27c" />
        </g>
        <path d={road} fill="none" stroke="#b02a1a" strokeWidth="15" strokeLinecap="round" strokeDasharray="2 34" opacity=".28" />
        <path d={road} fill="none" stroke="#b02a1a" strokeWidth="16" strokeLinecap="round" pathLength={1} strokeDasharray={`${go} 2`} filter="url(#wob)" />
        <g transform={`translate(712 560) scale(${interpolate(f, [30, 44], [0, 1], { ...cb, easing: Easing.spring({ damping: 11, stiffness: 180 }) })})`} filter="url(#wob)"><ellipse rx="86" ry="56" fill="#cdb27c" stroke={ink} strokeWidth="8" /><ellipse rx="46" ry="26" fill="#efe0b8" stroke={ink} strokeWidth="6" />{Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283; return <line key={i} x1={Math.cos(a) * 46} y1={Math.sin(a) * 26} x2={Math.cos(a) * 86} y2={Math.sin(a) * 56} stroke={ink} strokeWidth="4" />; })}</g>
        <g fontFamily='"IM Fell English"' fill={ink}>
          <text x="570" y="1310" fontSize="104" textAnchor="middle">Rome</text>
          <text x="716" y="470" fontSize="104" textAnchor="middle" opacity={interpolate(f, [30, 38], [0, 1], cb)}>Fidenae</text>
          <text x="560" y="300" fontSize="62" fontStyle="italic" transform="rotate(-72 560 300)" opacity=".8">Tiber</text>
          <text x="540" y="1420" fontSize="38" textAnchor="middle" opacity=".75">sketch, not to scale</text>
        </g>
        <rect x="-200" y="-200" width="1480" height="2320" fill="url(#vig)" />
      </svg>
      <div style={{ position: 'absolute', left: 70, top: 775, scale: String(interpolate(f, [12, 26], [0, 1], { ...cb, easing: Easing.spring({ damping: 11, stiffness: 190 }) })), rotate: '-4deg', fontFamily: '"Alfa Slab One"', color: '#b02a1a', lineHeight: 0.86, textAlign: 'center' }}>
        <div style={{ fontSize: 250 }}>5</div><div style={{ fontSize: 88 }}>MILES</div>
      </div>
    </AbsoluteFill>
  );
};
