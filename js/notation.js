// Real rhythm notation for a piece: note values, beams, flags, dots and ties.
// Notes are spaced by time (one sixteenth = U px), so the picture also shows the rhythm.
// events: [{ at, bar, notes: [{ key, finger, clef, dur }] }], times in sixteenths, one bar = 16.
import { svgEl, el, drawStaff, drawTimeSig, yOf } from "./staff.js";
import { TREBLE_BY_KEY, BASS_BY_KEY } from "./music.js";

const INK = "#1d1b18", U = 24, X0 = 92, STEM = 32;
const VALUES = [16, 12, 8, 6, 4, 3, 2, 1];                 // durations that one note can show

// Split a note so no part crosses a beat (except whole beats), and every part is a plain value.
function split(at, dur) {
  const parts = [];
  while (dur > 0) {
    const toBeat = 4 - (at % 4);
    let d = at % 4 === 0 ? dur : Math.min(dur, toBeat);
    d = VALUES.find(v => v <= d);
    parts.push({ at, dur: d });
    at += d; dur -= d;
  }
  return parts;
}

export function drawRhythm(card, events, { staves }) {
  const grand = staves === "grand";
  card.innerHTML = "";
  const start = Math.floor(events[0].at / 16) * 16;
  const end = Math.max(...events.flatMap(e => e.notes.map(n => e.at + n.dur)));
  const xOf = at => X0 + (at - start) * U + U / 2;
  const width = xOf(end) + 10;
  const svg = svgEl(grand ? `0 18 ${width} 340` : staves === "bass" ? `0 30 ${width} 170` : `0 10 ${width} 180`);
  card.appendChild(svg);
  const top = el("g", {}, svg), bot = grand ? el("g", { transform: "translate(0 140)" }, svg) : null;
  const staffOf = clef => (clef === "bass" && grand ? bot : top);
  [top, bot].filter(Boolean).forEach((g, i) => {
    drawStaff(g, { x1: 8, x2: width - 6, clef: (i === 1 || staves === "bass") ? "bass" : "treble" });
    drawTimeSig(g, 66);
    for (let b = start + 16; b < end; b += 16) {
      const bx = X0 + (b - start) * U - 2;
      el("line", { x1: bx, x2: bx, y1: yOf(8), y2: yOf(0), stroke: INK, "stroke-width": 1.2 }, g);
    }
  });
  if (grand) el("line", { x1: 8, x2: 8, y1: yOf(8), y2: yOf(0) + 140, stroke: INK, "stroke-width": 2 }, svg);

  const groups = events.map(() => []);
  ["treble", "bass"].forEach(clef => {
    const map = clef === "bass" ? BASS_BY_KEY : TREBLE_BY_KEY, svgG = staffOf(clef);
    // one chord per event for this hand, split into tied parts
    const segs = [];
    events.forEach((e, i) => {
      const ns = e.notes.filter(n => n.clef === clef);
      if (!ns.length) return;
      const g = el("g", { class: "chord" }, svgG);
      groups[i].push(g);
      const steps = ns.map(n => map[n.key].step), fingers = ns.map(n => n.finger);
      split(e.at, Math.max(...ns.map(n => n.dur))).forEach((p, k) => segs.push({ ...p, steps, g, first: k === 0, fingers }));
    });
    segs.sort((a, b) => a.at - b.at);
    // beam groups: notes shorter than a quarter, inside one beat
    const beams = [];
    segs.forEach(s => {
      if (s.dur >= 4) return;
      const last = beams[beams.length - 1], prev = last && last[last.length - 1];
      if (prev && Math.floor(prev.at / 4) === Math.floor(s.at / 4) && prev.at + prev.dur === s.at) last.push(s);
      else beams.push([s]);
    });
    // stem direction: by the average pitch of the beam group (or the note), around the middle line
    const avg = ss => ss.flatMap(s => s.steps).reduce((a, b) => a + b, 0) / ss.flatMap(s => s.steps).length;
    beams.forEach(b => { const up = avg(b) < 4; b.forEach(s => (s.up = up)); });
    segs.forEach(s => { if (s.up === undefined) s.up = avg([s]) < 4; });

    segs.forEach((s, i) => {
      const x = xOf(s.at), lo = Math.min(...s.steps), hi = Math.max(...s.steps), g = s.g;
      for (let t = -2; t >= lo; t -= 2) el("line", { x1: x - 12, x2: x + 12, y1: yOf(t), y2: yOf(t), stroke: INK, "stroke-width": 1.2 }, g);
      for (let t = 10; t <= hi; t += 2) el("line", { x1: x - 12, x2: x + 12, y1: yOf(t), y2: yOf(t), stroke: INK, "stroke-width": 1.2 }, g);
      const hollow = s.dur >= 8;
      s.steps.forEach(t => el("ellipse", { class: hollow ? "head hollow" : "head", cx: x, cy: yOf(t), rx: 7, ry: 5, fill: hollow ? "none" : INK,
        stroke: INK, "stroke-width": hollow ? 1.8 : 0, transform: `rotate(-20 ${x} ${yOf(t)})` }, g));
      if ([3, 6, 12].includes(s.dur)) s.steps.forEach(t => el("circle", { class: "head", cx: x + 12, cy: yOf(t % 2 ? t : t + 1), r: 2, fill: INK }, g));
      // tie to the next part of the same note
      const nx = segs[i + 1];
      if (nx && !nx.first && nx.g === g) s.steps.forEach(t => {
        const y = yOf(t) + (s.up ? 8 : -8), x2 = xOf(nx.at), c = s.up ? 7 : -7;
        el("path", { d: `M${x + 5} ${y} Q${(x + x2) / 2} ${y + c} ${x2 - 5} ${y}`, fill: "none", stroke: INK, "stroke-width": 1.4 }, g);
      });
      if (s.dur < 16) {
        s.sx = s.up ? x + 6.3 : x - 6.3;
        s.y0 = s.up ? yOf(lo) : yOf(hi);
        s.y1 = s.up ? yOf(hi) - STEM : yOf(lo) + STEM;
      }
      if (s.first && s.fingers.some(f => f != null)) {
        if (clef === "bass") [...s.fingers].reverse().forEach((f, k) =>
          el("text", { x, y: Math.max(yOf(lo) + (s.up ? 20 : 48), yOf(0) + 22) + k * 12, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#3d5a80", class: "finger" }, g).textContent = f);
        else s.fingers.forEach((f, k) =>
          el("text", { x, y: Math.min(yOf(hi) - (s.up ? 44 : 14), yOf(8) - 12) - k * 12, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#3d5a80", class: "finger" }, g).textContent = f);
      }
    });

    // stems, beams and flags
    beams.forEach(b => {
      const up = b[0].up;
      if (b.length > 1) {                                   // flat beam at the outermost stem end
        const y = up ? Math.min(...b.map(s => s.y1)) : Math.max(...b.map(s => s.y1)), dir = up ? 1 : -1;
        b.forEach(s => (s.y1 = y));
        const beam = (x1, x2, yy) => el("path", { d: `M${x1} ${yy}h${x2 - x1}v${dir * 4.5}h${x1 - x2}z`, fill: INK, stroke: INK, "stroke-width": 0.6 }, svgG);
        beam(b[0].sx, b[b.length - 1].sx, y);
        b.forEach((s, k) => {                                // second beam for sixteenths
          if (s.dur !== 1) return;
          const p = b[k - 1], n = b[k + 1], y2 = y + dir * 7.5;
          if (n && n.dur === 1) beam(s.sx, n.sx, y2);
          else if (!(p && p.dur === 1)) beam(...(n || !p ? [s.sx, s.sx + 9] : [s.sx - 9, s.sx]), y2);
        });
      } else {                                              // single note: flags
        const s = b[0], n = s.dur === 1 ? 2 : 1, dir = up ? 1 : -1;
        for (let k = 0; k < n; k++) {
          const y = s.y1 + dir * k * 8;
          el("path", { class: "stem", d: `M${s.sx} ${y} c 2 ${dir * 8} 12 ${dir * 10} 8 ${dir * 22}`, fill: "none", stroke: INK, "stroke-width": 2 }, s.g);
        }
      }
    });
    segs.forEach(s => { if (s.sx != null) el("line", { class: "stem", x1: s.sx, x2: s.sx, y1: s.y0 + (s.up ? -1 : 1), y2: s.y1, stroke: INK, "stroke-width": 1.5 }, s.g); });
  });
  return groups;
}
