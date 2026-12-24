// Writes down a ride made with a trainer or a power meter, one point a second, and gives it as a FIT file.
import { place } from './data.js'; import { encodeFit } from './fit.js';
const NOW = 'london-bike-ride', LAST = 'london-bike-last-ride', STALE = 6 * 3600; // s: after such a break it is another ride
const load = k => { try { const p = JSON.parse(localStorage.getItem(k)); return Array.isArray(p) ? p : []; } catch { return []; } }, round = (v, k) => Math.round(v * k) / k;

export class Record {
  /** points: [Unix time (s), x, z, metres, m/s, watts, rpm or null, heart rate or null] */
  constructor() { this.now = () => Math.floor(Date.now() / 1000); this.points = load(NOW); this.last = load(LAST); this.metres = this.points.at(-1)?.[3] ?? 0; this.work = this.time = this.kept = 0; if (this.points.length && this.now() - this.points.at(-1)[0] > STALE) this.finish(); addEventListener('pagehide', () => this.save()); }
  get seconds() { return this.points.length; }
  /** Each step. Starts at the first turn of the pedals and waits while the bike stands still. */
  add(dt, p, v, watts, rpm, bpm) {
    if (!(watts > 0) && (!this.points.length || v < .3)) return; v = Math.max(0, v); this.metres += v * dt; this.work += watts * dt; this.time += dt; const t = this.now(); if (t <= (this.points.at(-1)?.[0] ?? 0)) return;
    this.points.push([t, round(p.x, 10), round(p.z, 10), round(this.metres, 10), round(v, 100), Math.round(this.work / this.time), rpm === undefined ? null : Math.round(rpm), bpm]); this.work = this.time = 0; if (t - this.kept >= 15) { this.kept = t; this.save(); }
  }
  save() { this.put(NOW, this.points); }
  put(k, p) { try { if (p.length) localStorage.setItem(k, JSON.stringify(p)); else localStorage.removeItem(k); } catch (e) { console.warn('record: the ride is not saved,', e.message); } }
  /** The next pedal stroke starts another ride. This one is kept as the last. */
  finish() { if (this.points.length > 1) { this.last = this.points; this.put(LAST, this.last); } this.points = []; this.metres = this.work = this.time = 0; this.save(); }
  fit(points) { return encodeFit(points.map(([time, x, z, distance, speed, power, cadence, heart]) => { const [lat, lon] = place(x, z); return { time, lat, lon, distance, speed, power, cadence, heart }; })); }
  /** Hands the file to the browser, as a download. */
  download(points) { const d = new Date(points[0][0] * 1000), two = n => String(n).padStart(2, '0'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([this.fit(points)], { type: 'application/octet-stream' })); a.download = `boris-bikes-${[d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()].map(two).join('-')}.fit`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
}
