import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import { woodTexture } from './textures';

let plank = '';
const plankUrl = () => (plank ||= (woodTexture({ base: '#b98450', dark: '#6e4322', seed: 4, rings: 22 }).image as HTMLCanvasElement).toDataURL('image/jpeg', 0.9));
type P = TransitionPresentationComponentProps<Record<string, never>>;
const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const make = (component: React.FC<P>): TransitionPresentation<Record<string, never>> => ({ component, props: {} });

// The next scene is a sheet of paper dropped onto the bench
export const sheetDrop = () => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  const e = Easing.out(Easing.cubic)(p);
  return d === 'exiting' ? <AbsoluteFill style={{ filter: `brightness(${1 - e * 0.5})` }}>{children}</AbsoluteFill>
    : <AbsoluteFill style={{ translate: `${(1 - e) * 240}px ${(1 - e) * -2150}px`, rotate: `${(1 - e) * 17}deg`, boxShadow: '0 40px 160px rgba(0,0,0,.8)' }}>{children}</AbsoluteFill>;
});
// ...and whisked away again
export const sheetPull = () => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  const e = Easing.in(Easing.cubic)(p);
  return d === 'entering' ? <AbsoluteFill style={{ filter: `brightness(${0.5 + p * 0.5})`, scale: String(1.08 - 0.08 * p) }}>{children}</AbsoluteFill>
    : <AbsoluteFill style={{ zIndex: 2, translate: `${e * -1500}px ${e * 260}px`, rotate: `${e * -24}deg`, boxShadow: '0 40px 160px rgba(0,0,0,.8)' }}>{children}</AbsoluteFill>;
});
// Fast pan along the workbench, smeared by the shutter
export const whip = (dir: 1 | -1 = 1) => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  const e = Easing.bezier(0.7, 0, 0.2, 1)(p), blur = Math.sin(p * Math.PI) * 70, id = `w${d}${dir}`;
  return <AbsoluteFill style={{ translate: `${(d === 'exiting' ? -e : 1 - e) * 100 * dir}% 0`, filter: blur > 1 ? `url(#${id})` : undefined }}>{children}<svg width="0" height="0" style={{ position: 'absolute' }}><filter id={id} x="-20%" width="140%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter></svg></AbsoluteFill>;
});
// Boards slam shut across the frame, then drop away on the next scene
export const planks = () => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  if (d === 'exiting') return <AbsoluteFill style={{ opacity: p < 0.5 ? 1 : 0 }}>{children}</AbsoluteFill>;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: p < 0.5 ? 0 : 1 }}>{children}</AbsoluteFill>
      {Array.from({ length: 6 }, (_, i) => {
        const k = i * 0.035, a = interpolate(p, [k, 0.26 + k], [i % 2 ? 105 : -105, 0], { ...cb, easing: Easing.out(Easing.cubic) }), b = interpolate(p, [0.56 + k, 0.82 + k], [0, i % 2 ? -110 : 110], { ...cb, easing: Easing.in(Easing.cubic) });
        return <div key={i} style={{ position: 'absolute', left: -20, right: -20, top: `${i * 16.67}%`, height: '16.9%', translate: `${a + b}% 0`, backgroundImage: `linear-gradient(180deg, rgba(255,235,200,.28), rgba(0,0,0,0) 7%, rgba(0,0,0,0) 90%, rgba(20,8,0,.6)), url(${plankUrl()})`, backgroundSize: '100% 100%, 1500px 700px', backgroundPosition: `0 0, ${i * -230}px ${i * -260}px`, boxShadow: '0 12px 40px rgba(0,0,0,.6)' }} />;
      })}
    </AbsoluteFill>
  );
});

// A wave washes across the frame and leaves the next scene behind it
const crest = (x: number, dir: number, off: number) => Array.from({ length: 41 }, (_, i) => { const y = i * 48; return `${(dir > 0 ? x : 1080 - x) + off + Math.sin(y * 0.0105 + x * 0.006) * 46 + Math.sin(y * 0.027) * 17},${y}`; });
export const wave = (dir: 1 | -1 = 1) => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  if (d === 'exiting') return <AbsoluteFill>{children}</AbsoluteFill>;
  const x = interpolate(Easing.inOut(Easing.quad)(p), [0, 1], [-620, 1500]), side = dir > 0 ? 0 : 1080, band = (a: number, b: number, c: string) => <polygon points={[...crest(x + a, dir, 0), ...crest(x + b, dir, 0).reverse()].join(' ')} fill={c} />;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `path("M ${side} 0 L ${crest(x, dir, 0).join(' L ').replace(/,/g, ' ')} L ${side} 1920 Z")` }}>{children}</AbsoluteFill>
      <AbsoluteFill><svg viewBox="0 0 1080 1920" width="1080" height="1920">{band(-24, 380, '#0f3b43')}{band(-24, 250, '#17555c')}{band(60, 130, '#1f6d70')}{band(-60, -8, '#f3e8cd')}{band(352, 392, '#f3e8cd')}</svg></AbsoluteFill>
    </AbsoluteFill>
  );
});

// The red theatre curtain closes on one scene and opens on the next
export const curtain = () => make(({ children, presentationDirection: d, presentationProgress: p }) => {
  if (d === 'exiting') return <AbsoluteFill style={{ opacity: p < 0.5 ? 1 : 0 }}>{children}</AbsoluteFill>;
  const k = p < 0.5 ? interpolate(p, [0, 0.42], [0, 1], { ...cb, easing: Easing.out(Easing.cubic) }) : interpolate(p, [0.56, 1], [1, 0], { ...cb, easing: Easing.in(Easing.cubic) });
  const half = (s: 1 | -1) => <div style={{ position: 'absolute', top: -20, bottom: -20, [s > 0 ? 'right' : 'left']: -40, width: 600, translate: `${s * (1 - k) * 108}% 0`, background: 'repeating-linear-gradient(90deg,#5e1512 0,#a5281f 34px,#c23a2b 52px,#8c1f18 80px,#5e1512 100px)', boxShadow: '0 0 60px rgba(0,0,0,.75)', [s > 0 ? 'borderLeft' : 'borderRight']: '14px solid #c79a3b' }} />;
  return <AbsoluteFill><AbsoluteFill style={{ opacity: p < 0.5 ? 0 : 1 }}>{children}</AbsoluteFill>{half(-1)}{half(1)}</AbsoluteFill>;
});
