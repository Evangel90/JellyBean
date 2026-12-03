'use client';
// Voice for the child's chat, using what the browser has built in (the Web Speech API): the
// microphone turns speech into text, and replies can be read aloud. Nothing here talks to a server
// of ours. In Chrome the browser sends the sound to its own speech service to recognise it.
import { useCallback, useEffect, useRef, useState } from 'react';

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
      if (heard) handlers.current.onHeard?.(heard);
    };
    active.current = rec;
    setProblem(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      active.current = null;
      setListening(false);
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

  useEffect(() => {
    setSupported(Boolean(synth()));
    try {
      setOn(window.localStorage.getItem(KEY) === '1');
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
    return () => synth()?.cancel();
  }, []);

  const hush = useCallback(() => {
    synth()?.cancel();
    setSpeaking(false);
  }, []);

  const say = useCallback(
    (text) => {
      const engine = synth();
      const words = spoken(text);
      if (!engine || !words) return;
      engine.cancel();
      const speech = new SpeechSynthesisUtterance(words);
      speech.lang = lang || navigator.language || 'en-US';
      speech.rate = 0.95;
      speech.onend = () => setSpeaking(false);
      speech.onerror = () => setSpeaking(false);
      setSpeaking(true);
      engine.speak(speech);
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
