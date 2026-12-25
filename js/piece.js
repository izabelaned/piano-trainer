// A short piece for hands together, learned in parts (each hand alone, then together).
// The notes come from the private lesson file (see private.js) — nothing about the piece is in this code.
// Data: rh = [[key, at, dur, finger]], lh = [[[keys], at, dur, [fingers]]]; times in sixteenths
// from the start of the section, one part = one bar = 16.
import { midiOf } from "./music.js";

const midiOfKey = k => midiOf(k[0], +k.slice(1));
const partOf = at => Math.floor(at / 16) + 1;

export function makePiece(data) {
  const rh = data.rh.map(([key, at, dur, finger]) => ({ keys: [key], at, dur, finger: [finger] }));
  const lh = data.lh.map(([keys, at, dur, finger]) => ({ keys, at, dur, finger }));
  const pick = (hands, parts) => [
    ...(hands !== "L" ? rh.filter(n => parts.includes(partOf(n.at))).map(n => ({ ...n, clef: "treble" })) : []),
    ...(hands !== "R" ? lh.filter(n => parts.includes(partOf(n.at))).map(n => ({ ...n, clef: "bass" })) : []),
  ];

  // Events for the exercise: notes that start together are played together.
  function events(hands, parts) {
    const notes = pick(hands, parts).flatMap(n => n.keys.map((k, i) => ({ at: n.at, dur: n.dur, key: k, finger: n.finger[i], clef: n.clef })));
    const times = [...new Set(notes.map(n => n.at))].sort((a, b) => a - b);
    return times.map((at, i) => {
      const ns = notes.filter(n => n.at === at).sort((a, b) => midiOfKey(a.key) - midiOfKey(b.key));
      return {
        at, part: partOf(at),
        bar: i > 0 && partOf(times[i - 1]) !== partOf(at),             // bar line before this event
        notes: ns.map(n => ({ key: n.key, finger: n.finger, clef: n.clef, dur: n.dur })),
        midis: [...new Set(ns.map(n => midiOfKey(n.key)))],
      };
    });
  }

  // Notes with their real rhythm, for listening: [{ midi, at, dur }], starting at 0.
  function score(hands, parts) {
    const start = (Math.min(...parts) - 1) * 16;
    return pick(hands, parts).flatMap(n => n.keys.map(k => ({ midi: midiOfKey(k), at: n.at - start, dur: n.dur })));
  }

  return { events, score, bpm: data.bpm || 60 };
}

export const staffFor = hands => (hands === "R" ? "treble" : hands === "L" ? "bass" : "grand");
