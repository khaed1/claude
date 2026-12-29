import React from 'react';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import { Circle, Underline } from '@remotion/rough-notation';
import tl from './timeline.json';

export const INK = '#fbf1dc', RED = '#d8452e', AMBER = '#ffc65a';
const clampBoth = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const pop = Easing.spring({ damping: 13, stiffness: 190, mass: 0.6 });
const shadow = '0 3px 5px rgba(20,10,4,.8), 0 8px 40px rgba(20,10,4,.85)';

export type Mark = { text?: string; color?: string; under?: boolean; circle?: boolean; hide?: boolean };
type Chunk = { line: string; from: number; to: number; marks?: Record<number, Mark>; hold?: number };

// Words land when they are spoken. Each one drops in slightly turned, like type set by hand.
const Word: React.FC<{ w: string; s: number; mark?: Mark; i: number }> = ({ w, s, mark, i }) => {
  const f = useCurrentFrame() - s;
  const p = interpolate(f, [-2, 12], [0, 1], { ...clampBoth, easing: pop });
  const body = <span style={{ display: 'inline-block', opacity: interpolate(f, [-2, 1], [0, 1], clampBoth), translate: `0 ${(1 - p) * 46}px`, rotate: `${(1 - p) * (i % 2 ? 9 : -9)}deg`, scale: String(0.7 + 0.3 * p), color: mark?.color ?? INK }}>{mark?.text ?? w}</span>;
  const draw = interpolate(f, [5, 17], [0, 1], { ...clampBoth, easing: Easing.inOut(Easing.quad) });
  if (mark?.under) return <Underline color={RED} strokeWidth={9} padding={{ top: 2 }} progress={draw}>{body}</Underline>;
  if (mark?.circle) return <Circle color={RED} strokeWidth={8} padding={{ top: 10, right: 18, bottom: 10, left: 18 }} progress={draw}>{body}</Circle>;
  return body;
};

export const Captions: React.FC<{ chunks: Chunk[]; top?: number; voice?: typeof tl.voice }> = ({ chunks, top = 270, voice = tl.voice }) => {
  const f = useCurrentFrame();
  const list = chunks.map((c) => { const w = voice.find((v) => v.line === c.line)!.words.slice(c.from, c.to + 1); return { c, w, a: w[0].s - 2, b: w[w.length - 1].e }; });
  const i = list.findIndex((x, k) => f >= x.a && f < Math.min(x.b + (x.c.hold ?? 14), list[k + 1]?.a ?? Infinity));
  if (i < 0) return null;
  const { c, w, b } = list[i], end = Math.min(b + (c.hold ?? 14), list[i + 1]?.a ?? Infinity);
  const out = interpolate(f, [end - 4, end], [1, 0], clampBoth);
  return (
    <div style={{ position: 'absolute', top, left: 80, right: 80, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, rowGap: 4, opacity: out, translate: `0 ${(1 - out) * -24}px`, fontFamily: '"Libre Franklin"', fontWeight: 800, fontSize: 84, lineHeight: 1.16, letterSpacing: '-0.02em', textShadow: shadow }}>
      {w.map((x, k) => (c.marks?.[k]?.hide ? null : <Word key={k} w={x.w} s={x.s} mark={c.marks?.[k]} i={k} />))}
    </div>
  );
};

// Big number that counts up as it is spoken
export const Count: React.FC<{ from: number; to: number; value: number; top: number; suffix?: string; sub?: string; pre?: string; subAt?: number; size?: number; circle?: boolean }> = ({ from, to, value, top, suffix = '', sub, pre, subAt = to, size = 210, circle }) => {
  const f = useCurrentFrame(); if (f < from) return null;
  const p = interpolate(f, [from, to], [0, 1], { ...clampBoth, easing: Easing.out(Easing.cubic) });
  const n = Math.round((value * p) / 100) * 100, hit = interpolate(f, [to - 1, to + 3, to + 14], [1, 1.09, 1], { ...clampBoth, easing: Easing.out(Easing.quad) });
  const num = <span style={{ display: 'inline-block', fontVariantNumeric: 'tabular-nums' }}>{(p >= 1 ? value : n).toLocaleString('en-US')}{p >= 1 ? suffix : ''}</span>;
  return (
    <div style={{ position: 'absolute', top, left: 30, right: 30, textAlign: 'center', color: INK, textShadow: shadow }}>
      {pre ? <div style={{ fontFamily: '"Libre Franklin"', fontWeight: 800, fontSize: 72, letterSpacing: '-0.02em', color: AMBER, position: 'absolute', top: -92, left: 0, right: 0 }}>{pre}</div> : null}
      <div style={{ fontFamily: '"Alfa Slab One"', fontSize: size, lineHeight: 1, scale: String(hit * interpolate(f, [from, from + 8], [0.6, 1], { ...clampBoth, easing: pop })) }}>
        {circle ? <Circle color={RED} strokeWidth={12} padding={{ top: 16, right: 14, bottom: 16, left: 14 }} iterations={2} progress={interpolate(f, [to + 2, to + 20], [0, 1], { ...clampBoth, easing: Easing.inOut(Easing.quad) })}>{num}</Circle> : num}
      </div>
      {sub ? <div style={{ marginTop: 40, fontFamily: '"Libre Franklin"', fontWeight: 800, fontSize: 72, letterSpacing: '-0.02em', opacity: interpolate(f, [subAt, subAt + 5], [0, 1], clampBoth), translate: `0 ${interpolate(f, [subAt, subAt + 12], [40, 0], { ...clampBoth, easing: pop })}px` }}>{sub}</div> : null}
    </div>
  );
};

// Red ink stamp: comes down hard, sits a little crooked, ink breaks up
export const Stamp: React.FC<{ at: number; out: number; text: string; top: number; size?: number; angle?: number }> = ({ at, out, text, top, size = 190, angle = -7 }) => {
  const f = useCurrentFrame(); if (f < at - 5 || f > out + 6) return null;
  const s = interpolate(f, [at - 5, at, at + 3, at + 8], [2.6, 0.95, 1.03, 1], clampBoth);
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: interpolate(f, [at - 5, at, out, out + 6], [0, 1, 1, 0], clampBoth) }}>
      <svg width="0" height="0"><filter id="ink"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves="3" seed="4" result="n" /><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.6" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter></svg>
      <div style={{ rotate: `${angle}deg`, scale: String(s), background: '#efe3c6', padding: '26px 54px 30px', boxShadow: '0 18px 50px rgba(15,8,3,.7), 0 3px 8px rgba(15,8,3,.6)' }}>
        <div style={{ filter: 'url(#ink)', fontFamily: '"Alfa Slab One"', fontSize: size, lineHeight: 1, color: '#b02a1a', border: '12px solid #b02a1a', borderRadius: 18, padding: '18px 44px 26px' }}>{text}</div>
      </div>
    </div>
  );
};

// Numbered paper tag, the same card as the approved pilot
export const Tag: React.FC<{ at: number; n: string; text: string; top: number; left?: number; out?: number }> = ({ at, n, text, top, left = 0, out = 1e9 }) => {
  const f = useCurrentFrame(); if (f < at || f > out + 8) return null;
  const p = interpolate(f, [at, at + 16], [0, 1], { ...clampBoth, easing: pop }) * interpolate(f, [out, out + 8], [1, 0], clampBoth);
  return (
    <div style={{ position: 'absolute', top, left, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ transformOrigin: '50% -40px', rotate: `${(1 - p) * 26 - 1.5 + Math.sin(f * 0.07) * 0.6}deg`, translate: `0 ${(1 - p) * -260}px`, opacity: Math.min(1, p * 3), display: 'flex', alignItems: 'center', gap: 30, background: 'linear-gradient(100deg,#f3e8cd,#e6d6b2)', padding: '24px 52px 24px 30px', boxShadow: '0 16px 40px rgba(15,8,3,.6), 0 2px 5px rgba(15,8,3,.5)', color: '#2a1a10' }}>
        <div style={{ width: 104, height: 104, borderRadius: 52, background: '#a83222', color: '#f6ecd4', display: 'grid', placeItems: 'center', fontFamily: '"Libre Franklin"', fontWeight: 800, fontSize: 66 }}>{n}</div>
        <div style={{ fontFamily: '"IM Fell English"', fontSize: 92, lineHeight: 1 }}>{text}</div>
      </div>
    </div>
  );
};

export const Source: React.FC<{ from: number; to: number; text: string; top?: number }> = ({ from, to, text, top = 1430 }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', top, left: 0, right: 0, textAlign: 'center', fontFamily: '"IM Fell English"', fontSize: 46, color: '#f6e9cd', opacity: interpolate(f, [from, from + 8, to - 6, to], [0, 1, 1, 0], clampBoth) }}><span style={{ background: 'rgba(24,13,6,.72)', padding: '10px 28px 14px', borderRadius: 8 }}>{text}</span></div>;
};

// Painted name blocks that hop with the crowd
export const Blocks: React.FC<{ items: { text: string; at: number; color: string }[]; top: number; out: number }> = ({ items, top, out }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', top, left: 90, right: 90, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, opacity: interpolate(f, [out, out + 6], [1, 0], clampBoth) }}>
      {items.map((b, i) => { const p = interpolate(f, [b.at - 2, b.at + 14], [0, 1], { ...clampBoth, easing: pop }); return <div key={b.text} style={{ opacity: interpolate(f, [b.at - 2, b.at], [0, 1], clampBoth), translate: `0 ${(1 - p) * -170 - Math.max(0, Math.sin((f - b.at) * 0.42 + i)) * 7}px`, rotate: `${(1 - p) * (i % 2 ? 16 : -16) + [-1.6, 1.2, 1.4, -1][i]}deg`, background: b.color, color: INK, fontFamily: '"Alfa Slab One"', fontSize: 82, lineHeight: 1, textAlign: 'center', padding: '26px 0 32px', borderRadius: 12, boxShadow: 'inset 0 5px 0 rgba(255,255,255,.22), inset 0 -9px 0 rgba(0,0,0,.24), 0 16px 34px rgba(15,8,3,.6)' }}>{b.text}</div>; })}
    </div>
  );
};
