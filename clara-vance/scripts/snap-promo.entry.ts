import { Accumulator } from '../src/renderer';
(window as any).snap = async (shot: string, frames: number[], simB64: string, w: number, samples: number) => {
  const sim = new Float32Array(Uint8Array.from(atob(simB64), (c) => c.charCodeAt(0)).buffer), h = Math.round((w * 16) / 9), c = document.createElement('canvas'); c.width = w; c.height = h; const a = new Accumulator(c, w, h, sim, shot), o = document.createElement('canvas'); o.width = w * frames.length; o.height = h; const x = o.getContext('2d')!;
  const t0 = performance.now(); for (let i = 0; i < frames.length; i++) { a.render(frames[i], samples); x.drawImage(c, i * w, 0); x.fillStyle = '#fff'; x.fillText(shot + ' ' + frames[i], i * w + 6, 12); } console.log(shot, ((performance.now() - t0) / frames.length).toFixed(0) + ' ms per frame');
  return o.toDataURL('image/jpeg', 0.9);
};
