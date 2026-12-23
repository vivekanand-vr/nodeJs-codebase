"use client";
/** Optional 8-bit sound effects (§10.6), synthesized so there are no files to load. Off by default. */
import type { Effect, ProgressEvent } from "../progress/engine.ts";

export type Cue = "correct" | "wrong" | "reward" | "level-up";

/** [frequency in Hz, start in s, length in s] */
const NOTES: Record<Cue, [number, number, number][]> = {
  correct: [[660, 0, 0.07], [880, 0.07, 0.1]],
  wrong: [[220, 0, 0.1], [165, 0.1, 0.16]],
  reward: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.14]],
  "level-up": [[523, 0, 0.09], [659, 0.09, 0.09], [784, 0.18, 0.09], [1047, 0.27, 0.25]],
}; // prettier-ignore

let audio: AudioContext | null = null;

export function play(cue: Cue) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    for (const [frequency, start, length] of NOTES[cue]) {
      const at = audio.currentTime + start;
      const tone = new OscillatorNode(audio, { type: "square", frequency });
      const volume = new GainNode(audio, { gain: 0.05 });
      volume.gain.setValueAtTime(0.05, at);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + length);
    }
  } catch {
    /* no audio device, or the browser refuses: stay silent */
  }
}

/** The one sound for a change in progress, or null. The biggest news wins. */
export function cueFor(event: ProgressEvent, effects: Effect[]): Cue | null {
  if (effects.some((e) => e.type === "level-up")) return "level-up";
  if (effects.some((e) => e.type === "achievement" || e.type === "lesson-complete")) return "reward";
  if (event.type === "challenge-result") return event.passed ? "reward" : "wrong";
  if ("correct" in event && typeof event.correct === "boolean") return event.correct ? "correct" : "wrong";
  return null;
}

const RANK: Cue[] = ["wrong", "correct", "reward", "level-up"];
let queued: Cue[] = [];

/** Changes made in the same tick (an exam handing in all its answers) make one sound. */
export function queue(cue: Cue) {
  queued.push(cue);
  if (queued.length > 1) return;
  setTimeout(() => {
    const cues = queued;
    queued = [];
    const best = cues.sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0];
    // many answers at once have no single verdict
    if (cues.length === 1 || best === "reward" || best === "level-up") play(best);
  }, 0);
}
