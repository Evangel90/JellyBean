'use client';
// Voice for the child's chat, using what the browser has built in (the Web Speech API): the
// microphone turns speech into text, and replies can be read aloud. Nothing here talks to a server
// of ours. In Chrome the browser sends the sound to its own speech service to recognise it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { duckMusic } from '@/lib/music';

const KEY = 'jb-read-aloud';

const Recognition = () => (typeof window === 'undefined' ? null : window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null);
const synth = () => (typeof window === 'undefined' ? null : window.speechSynthesis ?? null);

/** What a reply sounds like: no markdown marks, list dashes or emoji, and "CCD" left as letters. */
export function spoken(text) {
  return String(text ?? '')
    .replace(/\*\*|__|`|#+\s/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\n+/g, '. ')
    .replace(/\.\s*\./g, '.')
    .trim();
}

// The clearest women's voices the common browsers and systems offer, best first. Which of them
// exist depends on the device; the first one found is used.
const PREFERRED = [
  /^Ava \((Premium|Enhanced)\)/, /^Zoe \((Premium|Enhanced)\)/, /^Samantha \(Enhanced\)/, /^Allison \(Enhanced\)/, /^Serena \((Premium|Enhanced)\)/,
  /Microsoft (Aria|Jenny|Sonia|Libby|Ava|Emma) Online/, /^Google UK English Female/, /^Google US English/,
  /^Samantha/, /^Ava/, /^Allison/, /^Karen/, /^Serena/, /^Moira/, /^Tessa/, /^Fiona/, /^Victoria/, /Microsoft (Zira|Hazel|Susan)/,
  /female|woman/i,
];

/** The voice replies are read in: a clear woman's voice in English when the device has one. */
export function pickVoice(voices, lang = 'en') {
  const base = lang.slice(0, 2).toLowerCase();
  const fits = voices.filter((v) => v.lang?.toLowerCase().startsWith(base));
  for (const wanted of PREFERRED) {
    const found = fits.find((v) => wanted.test(v.name));
    if (found) return found;
  }
  return fits.find((v) => v.default) ?? fits[0] ?? null;
}

/** Sentences, so each is said on its own: one long piece is cut off after a few seconds in Chrome. */
export function sentences(text) {
  return (spoken(text).match(/[^.!?]+[.!?]*\s*/g) ?? []).map((s) => s.trim()).filter(Boolean);
}

const WHY = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'blocked',
  'audio-capture': 'no_mic',
  network: 'offline',
  'no-speech': 'quiet',
};

/**
 * Listening: `start()` opens the microphone for one sentence. `onHeard(text)` gets the words once the
 * child stops; `onPartial(text)` gets them as they come. `problem` is null or one of
 * 'blocked' | 'no_mic' | 'offline' | 'quiet' | 'failed'.
 */
export function useListening({ onHeard, onPartial, lang }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState(null);
  const active = useRef(null);
  const handlers = useRef({ onHeard, onPartial });
  handlers.current = { onHeard, onPartial };

  useEffect(() => {
    setSupported(Boolean(Recognition()));
    return () => active.current?.abort();
  }, []);

  const stop = useCallback(() => active.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = Recognition();
    if (!Ctor || active.current) return;
    synth()?.cancel(); // do not listen to our own voice
    const rec = new Ctor();
    rec.lang = lang || navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let heard = '';
    rec.onresult = (event) => {
      let text = '';
      for (const result of event.results) text += result[0].transcript;
      heard = text.trim();
      handlers.current.onPartial?.(heard);
    };
    rec.onerror = (event) => {
      if (event.error !== 'aborted') setProblem(WHY[event.error] ?? 'failed');
    };
    rec.onend = () => {
      active.current = null;
      setListening(false);
      duckMusic(false);
      if (heard) handlers.current.onHeard?.(heard);
    };
    active.current = rec;
    setProblem(null);
    setListening(true);
    duckMusic(true);
    try {
      rec.start();
    } catch {
      active.current = null;
      setListening(false);
      duckMusic(false);
      setProblem('failed');
    }
  }, [lang]);

  return { supported, listening, problem, start, stop };
}

/** Reading aloud: `say(text)` speaks, `hush()` stops. `on` is the child's remembered choice. */
export function useReadAloud({ lang } = {}) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const voice = useRef(null);

  useEffect(() => {
    const engine = synth();
    setSupported(Boolean(engine));
    try {
      setOn(window.localStorage.getItem(KEY) === '1');
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
    if (!engine) return undefined;
    // The list of voices arrives late in some browsers, so choose again when it does.
    const choose = () => {
      voice.current = pickVoice(engine.getVoices(), lang || navigator.language || 'en');
    };
    choose();
    engine.addEventListener?.('voiceschanged', choose);
    return () => {
      engine.removeEventListener?.('voiceschanged', choose);
      engine.cancel();
    };
  }, [lang]);

  const hush = useCallback(() => {
    synth()?.cancel();
    setSpeaking(false);
    duckMusic(false);
  }, []);

  const say = useCallback(
    (text) => {
      const engine = synth();
      const parts = sentences(text);
      if (!engine || !parts.length) return;
      engine.cancel();
      setSpeaking(true);
      duckMusic(true);
      const done = () => {
        setSpeaking(false);
        duckMusic(false);
      };
      parts.forEach((part, n) => {
        const speech = new SpeechSynthesisUtterance(part);
        if (voice.current) {
          speech.voice = voice.current;
          speech.lang = voice.current.lang;
        } else speech.lang = lang || navigator.language || 'en-US';
        speech.rate = 1;
        speech.pitch = 1.05;
        if (n === parts.length - 1) speech.onend = done;
        speech.onerror = done;
        engine.speak(speech);
      });
    },
    [lang],
  );

  const toggle = useCallback(() => {
    setOn((was) => {
      const next = !was;
      try {
        window.localStorage.setItem(KEY, next ? '1' : '0');
      } catch {
        // Ignore: see above.
      }
      if (!next) synth()?.cancel();
      return next;
    });
    setSpeaking(false);
  }, []);

  return { supported, on, speaking, say, hush, toggle };
}
