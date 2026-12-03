'use client';
// Soft background music for the child's pages. The tune is our own and is made in the browser with
// the Web Audio API, so there is no sound file to download or license. One player lives outside
// React, so the music carries on while the child moves between pages.
//
// Browsers only allow sound after the person has touched the page, so with music switched on it
// starts at the first tap or key press. It goes quiet while the agent is listening or speaking, and
// stops when the tab is hidden.
import { useSyncExternalStore } from 'react';

const KEY = 'jb-music';
const BPM = 92;
const BEAT = 60 / BPM;
const LOUD = 0.07;
const QUIET = 0.012;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// Eight bars of four beats in C major pentatonic. 0 is a rest.
const TUNE = [
  72, 76, 79, 76, 81, 79, 76, 0,
  74, 76, 79, 81, 79, 0, 76, 0,
  72, 76, 79, 84, 81, 79, 76, 74,
  76, 79, 74, 76, 72, 0, 0, 0,
];
// One low note per bar, with the fifth above it on the third beat.
const BASS = [48, 45, 41, 43, 48, 45, 43, 48];

let ctx = null;
let master = null;
let timer = null;
let nextBeat = 0; // which beat of the loop is scheduled next
let nextTime = 0; // when it sounds, in the audio clock
let on = false;
let ducked = false;
let ready = false; // the saved choice has been read
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());

function readChoice() {
  if (ready || typeof window === 'undefined') return;
  ready = true;
  try {
    on = window.localStorage.getItem(KEY) !== '0'; // on unless the child switched it off
  } catch {
    on = true;
  }
}

function note(frequency, at, length, type, level) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(master);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

function schedule() {
  // Line up the beats for the next third of a second; the timer below calls this more often than that.
  while (nextTime < ctx.currentTime + 0.35) {
    const melody = TUNE[nextBeat % TUNE.length];
    if (melody) {
      note(hz(melody), nextTime, BEAT * 1.7, 'triangle', 0.5);
      note(hz(melody + 12), nextTime, BEAT * 0.9, 'sine', 0.12); // a little sparkle, like a music box
    }
    const inBar = nextBeat % 4;
    const bass = BASS[Math.floor(nextBeat / 4) % BASS.length];
    if (inBar === 0) note(hz(bass), nextTime, BEAT * 3.6, 'sine', 0.55);
    if (inBar === 2) note(hz(bass + 7), nextTime, BEAT * 1.8, 'sine', 0.3);
    nextBeat = (nextBeat + 1) % TUNE.length;
    nextTime += BEAT;
  }
}

function play() {
  if (!on || timer || typeof window === 'undefined' || document.hidden) return;
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return;
  try {
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      const soften = ctx.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 2600;
      master.connect(soften).connect(ctx.destination);
    }
    void ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(ducked ? QUIET : LOUD, ctx.currentTime + 1.2); // fade in
    nextTime = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 100);
    schedule();
  } catch {
    // No sound on this device; the pages work the same without it.
  }
}

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  try {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => {
      if (!timer) void ctx.suspend();
    }, 900);
  } catch {
    // Nothing to stop.
  }
}

let wired = false;
function wire() {
  if (wired || typeof window === 'undefined') return;
  wired = true;
  // Sound needs a touch first. These stay on, so music also comes back after the tab was hidden.
  const touched = () => play();
  window.addEventListener('pointerdown', touched, { passive: true });
  window.addEventListener('keydown', touched);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
}

/** Turns the music down while someone is talking or listening, and back up after. */
export function duckMusic(quiet) {
  ducked = Boolean(quiet);
  if (!timer || !ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(ducked ? QUIET : LOUD, ctx.currentTime, 0.25);
}

export function setMusic(wanted) {
  readChoice();
  on = Boolean(wanted);
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // The choice then lasts for this visit only.
  }
  if (on) play();
  else stop();
  tell();
}

function subscribe(listener) {
  readChoice();
  wire();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True when the child has music switched on. Use on the child's pages only: it also sets the music up. */
export function useMusic() {
  return useSyncExternalStore(
    subscribe,
    () => {
      readChoice();
      return on;
    },
    () => true,
  );
}
