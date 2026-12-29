import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';

const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const, INKC = '#3d2817', RED = '#b02a1a';
const spring = (f: number, a: number) => interpolate(f, [a, a + 13], [0, 1], { ...cb, easing: Easing.spring({ damping: 11, stiffness: 180 }) });
const Sheet: React.FC<{ children: React.ReactNode; f: number }> = ({ children, f }) => (
  <AbsoluteFill style={{ background: '#e2cfa3', overflow: 'hidden' }}>
    <svg viewBox="0 0 1080 1920" width="1080" height="1920" style={{ scale: String(interpolate(f, [0, 110], [1.12, 1], { ...cb, easing: Easing.out(Easing.cubic) })), rotate: `${interpolate(f, [0, 110], [1.8, 0.4], cb)}deg` }}>
      <defs>
        <filter id="tp"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.016" numOctaves="5" seed="11" /><feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.27  0 0 0 0 0.1  0 0 0 0.75 -0.22" /></filter>
        <filter id="tw"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="5" /><feDisplacementMap in="SourceGraphic" scale="9" /></filter>
        <radialGradient id="tv"><stop offset=".55" stopColor="#5a3614" stopOpacity="0" /><stop offset="1" stopColor="#4a2a0e" stopOpacity=".55" /></radialGradient>
      </defs>
      {children}
      <rect x="-200" y="-200" width="1480" height="2320" filter="url(#tp)" /><rect x="-200" y="-200" width="1480" height="2320" fill="url(#tv)" />
    </svg>
  </AbsoluteFill>
);
const Waves: React.FC<{ seed: number }> = ({ seed }) => <g fill="none" stroke="#3f6470" strokeWidth="5" opacity=".6">{Array.from({ length: 34 }, (_, i) => { const x = ((i * 197 + seed * 60) % 640) - 30, y = 90 + ((i * 331) % 1750); return <path key={i} d={`M ${x} ${y} q 16 -18 32 0 q 16 18 32 0`} />; })}</g>;
const COAST = 'M 760 -60 C 700 160, 800 330, 750 520 C 720 660, 790 780, 760 930 C 740 1060, 800 1190, 740 1330 C 700 1470, 790 1640, 720 2000';
const Hills: React.FC = () => <>{[[900, 380], [990, 460], [880, 700], [980, 1240], [890, 1420], [1000, 1600]].map(([x, y], i) => <path key={i} d={`M ${x - 50} ${y} q 50 -78 100 0 M ${x + 4} ${y - 34} l 16 26`} strokeWidth="5" />)}</>;
const Town: React.FC<{ s: number }> = ({ s }) => (
  <g transform={`translate(330 900) scale(${s})`}>
    <ellipse rx="128" ry="190" fill="#d9c08c" stroke={INKC} strokeWidth="8" /><ellipse rx="100" ry="158" fill="none" stroke={INKC} strokeWidth="5" strokeDasharray="22 9" />
    <path d="M -62 40 l 0 -50 l 44 0 l 0 50 z M 6 58 l 0 -64 l 40 0 l 0 64 z M -30 -40 l 0 -46 l 14 0 l 0 -14 l 40 0 l 0 14 l 14 0 l 0 46 z M -44 108 l 0 -40 l 36 0 l 0 40 z M 18 112 l 0 -34 l 34 0 l 0 34 z" fill="#efe0b8" stroke={INKC} strokeWidth="6" />
  </g>
);
const LAND = `${COAST} L 1300 2000 L 1300 -60 Z`;

// Tyre as an island, with Alexander's road of march coming down the coast. A sketch, not to scale.
export const IslandMap: React.FC = () => {
  const f = useCurrentFrame(), go = interpolate(f, [34, 78], [0, 1], { ...cb, easing: Easing.inOut(Easing.cubic) }), march = 'M 900 40 C 830 200, 900 340, 850 520 C 820 660, 870 760, 830 890';
  return (
    <Sheet f={f}>
      <rect x="-200" y="-200" width="1480" height="2320" fill="#9db0a4" /><Waves seed={1} />
      <g filter="url(#tw)" fill="none" stroke={INKC} strokeLinecap="round"><path d={LAND} fill="#e2cfa3" stroke="none" /><path d={COAST} strokeWidth="9" /><path d={COAST} strokeWidth="4" stroke="#3f6470" transform="translate(-26 0)" opacity=".7" /><Hills /><Town s={spring(f, 6)} /></g>
      <path d={march} fill="none" stroke={RED} strokeWidth="17" strokeLinecap="round" pathLength={1} strokeDasharray={`${go} 2`} filter="url(#tw)" />
      <path d="M 790 850 L 830 905 L 880 860" fill="none" stroke={RED} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" opacity={go > 0.97 ? 1 : 0} />
      <g fontFamily='"IM Fell English"' fill={INKC}>
        <text x="330" y="1210" fontSize="124" textAnchor="middle" opacity={interpolate(f, [8, 14], [0, 1], cb)}>Tyre</text>
        <text x="900" y="1010" fontSize="66" textAnchor="middle" fill={RED} opacity={interpolate(f, [74, 80], [0, 1], cb)}>Alexander</text>
        <text x="300" y="1420" fontSize="58" fontStyle="italic" textAnchor="middle" fill="#2f5460">the sea</text>
        <text x="470" y="1520" fontSize="40" textAnchor="middle" opacity=".75">sketch, not to scale</text>
      </g>
    </Sheet>
  );
};
// The same sheet today: the gap is land
export const TodayMap: React.FC = () => {
  const f = useCurrentFrame(), k = interpolate(f, [4, 24], [0, 1], { ...cb, easing: Easing.inOut(Easing.cubic) }), h = 60 + 190 * k;
  return (
    <Sheet f={f}>
      <rect x="-200" y="-200" width="1480" height="2320" fill="#9db0a4" /><Waves seed={1} />
      <g filter="url(#tw)" fill="none" stroke={INKC} strokeLinecap="round"><path d={LAND} fill="#e2cfa3" stroke="none" /><path d={COAST} strokeWidth="9" />
        <path d={`M 330 ${900 - h * 0.62} C 480 ${900 - h * 0.5}, 640 ${900 - h * 0.75}, 830 ${900 - h * 1.35} L 830 ${900 + h * 1.35} C 640 ${900 + h * 0.75}, 480 ${900 + h * 0.5}, 330 ${900 + h * 0.62} Z`} fill="#e2cfa3" strokeWidth="9" />
        <rect x="764" y={900 - h * 1.34} width="90" height={h * 2.68} fill="#e2cfa3" stroke="none" /><rect x="800" y={900 - h * 1.5} width="70" height={h * 3} fill="#e2cfa3" stroke="none" />
        <Hills /><Town s={1} />
        {Array.from({ length: 16 }, (_, i) => { const s = spring(f, 14 + i * 1.1), x = 480 + ((i * 0.618) % 1) * 280, y = [820, 850, 935, 965][i % 4] + ((i * 0.37) % 1) * 14; return <rect key={i} x={x} y={y} width={30 * s} height={26 * s} fill="#efe0b8" strokeWidth="5" />; })}
      </g>
      <path d="M 470 900 L 800 905" stroke={RED} strokeWidth="13" strokeDasharray="24 18" opacity={0.85} filter="url(#tw)" />
      <g fontFamily='"IM Fell English"' fill={INKC}><text x="330" y="1210" fontSize="124" textAnchor="middle">Tyre</text><text x="300" y="1420" fontSize="58" fontStyle="italic" textAnchor="middle" fill="#2f5460">the sea</text><text x="470" y="1520" fontSize="40" textAnchor="middle" opacity=".75">sketch, not to scale</text></g>
    </Sheet>
  );
};
