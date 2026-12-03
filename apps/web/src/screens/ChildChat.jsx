'use client';
// The child's conversation with their agent. The API keeps the talk, so it is still here on the next
// visit and the agent remembers it; "Start a new chat" forgets it. The agent buys only after a clear yes.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Banner } from '@/components/Bits';
import { ChildShell } from '@/components/ChildShell';
import { ChatCard, goHref } from '@/components/kid/ChatCards';
import { sendChat } from '@/components/kid/chatApi';
import { useListening, useReadAloud } from '@/components/kid/voice';
import { ccd, useApi } from '@/lib/live';

const MAX_CHARS = 500;
const CHIPS = ['How much do I have?', 'What can I buy?', 'What lessons are there?', 'My goals'];

const SORRY = {
  off: 'I can’t talk on this computer yet. Please tell your parent or guardian.',
  busy: 'I’m still working on the last thing. Try again in a moment.',
  too_long: 'That message is too long for me. Can you say it in fewer words?',
  lost: 'I lost track of what I was doing. Please ask your parent or guardian to check your jar before we try again.',
  failed: 'I could not answer just now. Nothing was bought. Please try again.',
};

// Why the microphone did not work, in the child's words.
const MIC = {
  blocked: 'I’m not allowed to use the microphone here. Ask your parent or guardian to switch it on, or type instead.',
  no_mic: 'I can’t find a microphone. You can type instead.',
  offline: 'I can’t hear without the internet. You can type instead.',
  quiet: 'I didn’t hear anything. Tap the microphone and try again.',
  failed: 'The microphone didn’t work that time. Try again, or type instead.',
};

/** The agent sometimes marks words as **bold**. Draw them bold instead of showing the stars. */
function Words({ text }) {
  return String(text).split(/\*\*(.+?)\*\*/g).map((part, n) => (n % 2 ? <strong key={n}>{part}</strong> : part));
}

const CSS = `
.kc-log{flex:1;display:flex;flex-direction:column;gap:14px;width:100%;max-width:780px;margin:0 auto;padding-bottom:8px}
.kc-log .bubble{max-width:min(78%,560px);overflow-wrap:anywhere;white-space:pre-wrap}
.kc-bar{position:sticky;bottom:calc(77px + env(safe-area-inset-bottom));z-index:4;margin:0 calc(-1 * clamp(16px,3vw,32px)) -28px;padding:10px clamp(12px,3vw,24px) 12px;background:var(--bg);box-shadow:0 -12px 16px -8px var(--bg)}
.kc-end{scroll-margin-bottom:250px}.kc-end.full{scroll-margin-bottom:310px}
.kc-bar-in{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:10px}
.kc-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:none}
.kc-chips::-webkit-scrollbar{display:none}
.kc-chips .btn{flex:none}
.kc-dots{display:inline-flex;gap:5px;align-items:center;vertical-align:middle;margin-right:8px}
.kc-dots i{width:8px;height:8px;border-radius:50%;background:var(--text-3);animation:kc-dot 1.2s ease-in-out infinite}
.kc-dots i:nth-child(2){animation-delay:.15s}.kc-dots i:nth-child(3){animation-delay:.3s}
@keyframes kc-dot{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
.kc-mic{flex:none;width:44px;height:44px;margin-right:-8px;border-radius:50%;border:0;background:transparent;color:var(--text-2);display:grid;place-items:center;cursor:pointer}
.kc-mic:hover{background:var(--surface-2);color:var(--text)}
.kc-mic:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.kc-mic:disabled{opacity:.45;cursor:default}
.kc-mic[aria-pressed="true"]{background:var(--neg);color:var(--surface);animation:kc-pulse 1.4s ease-in-out infinite}
@keyframes kc-pulse{0%,100%{box-shadow:0 0 0 0 color-mix(in srgb,var(--neg) 45%,transparent)}50%{box-shadow:0 0 0 9px transparent}}
.kc-aloud[aria-pressed="true"]{background:var(--brand-soft);border-color:var(--brand);color:var(--brand)}
@media (min-width:1000px){.kc-bar{bottom:0}.kc-end{scroll-margin-bottom:170px}.kc-end.full{scroll-margin-bottom:230px}}
@media (prefers-reduced-motion:reduce){.kc-dots i,.kc-mic[aria-pressed="true"]{animation:none}}
`;

export default function ChildChat({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const modeApi = useApi('/chat/mode');
  const agent = agentApi.data;
  const bean = agent?.profile?.agent ?? 'Your helper';
  const child = agent?.profile?.child;

  const [messages, setMessages] = useState([]); // { role, content, cards?, sorry? }; the API keeps all but the "sorry" notes
  const [forgetting, setForgetting] = useState(false);
  const [opening, setOpening] = useState(null); // index of the message whose page is about to open
  const router = useRouter();
  const goTimer = useRef(null);
  useEffect(() => () => clearTimeout(goTimer.current), []);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(null); // null | { since }
  const [slow, setSlow] = useState(false);
  const [mode, setMode] = useState(null);
  const [jarAfter, setJarAfter] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false); // set at once on send, so a double tap or a fast Enter cannot start a second turn

  const viaVoice = useRef(false); // the turn in progress was spoken, so its answer is spoken too
  const [tapNote, setTapNote] = useState(false);

  const full = draft.length >= MAX_CHARS; // the composer grows by one line of help, so the talk scrolls up to stay in view
  const shownMode = mode ?? modeApi.data?.mode ?? null;
  const jar = jarAfter ?? agent?.balanceMicroCcd ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, waiting, slow, full]);

  // Bring back what was said on earlier visits.
  useEffect(() => {
    let live = true;
    fetch(`/api/agents/${encodeURIComponent(tokenId)}/chat/history`)
      .then((res) => (res.ok ? res.json() : null))
      .then((saved) => {
        if (!live || !Array.isArray(saved?.messages) || !saved.messages.length) return;
        // Anything said while this was loading stays at the end.
        setMessages((now) => [...saved.messages.map(({ role, content, cards }) => ({ role, content, cards })), ...now]);
      })
      .catch(() => undefined); // No saved talk is not a problem: the chat just starts fresh.
    return () => {
      live = false;
    };
  }, [tokenId]);

  const forget = async () => {
    if (waiting || forgetting) return;
    setForgetting(true);
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(tokenId)}/chat/history`, { method: 'DELETE' });
      if (res.ok) {
        setMessages([]);
        setTapNote(false);
      } else setMessages((list) => [...list, { role: 'assistant', content: 'I could not start a new chat just now. Please try again.', sorry: true }]);
    } catch {
      setMessages((list) => [...list, { role: 'assistant', content: 'I could not start a new chat just now. Please try again.', sorry: true }]);
    } finally {
      setForgetting(false);
    }
  };

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting]);

  const aloud = useReadAloud();

  const send = async (text, { voice = false } = {}) => {
    const content = text.trim();
    if (!content || waiting || sendingRef.current) return;
    aloud.hush();
    clearTimeout(goTimer.current); // saying something new cancels a page that was about to open
    setOpening(null);
    setTapNote(false);
    viaVoice.current = voice;
    if (content.length > MAX_CHARS) {
      setMessages((list) => [...list, { role: 'assistant', content: SORRY.too_long, sorry: true }]);
      return;
    }
    sendingRef.current = true;
    const history = [...messages, { role: 'user', content }];
    setMessages(history);
    setDraft('');
    setWaiting({ since: Date.now() });
    try {
      // Only what was really said goes to the agent; "sorry" notes from this screen stay here.
      const said = history.filter((m) => !m.sorry).map(({ role, content: c }) => ({ role, content: c }));
      const answer = await sendChat(tokenId, said);
      setMode(answer.mode);
      setMessages((list) => [...list, { role: 'assistant', content: answer.reply, cards: answer.cards }]);
      const speaking = viaVoice.current || aloud.on;
      if (speaking) aloud.say(answer.reply);
      // The agent is taking the child somewhere: let them read (or hear) the reply first, then go.
      const href = answer.cards.map((card) => goHref(card, tokenId)).find(Boolean);
      if (href) {
        setOpening(history.length);
        const started = Date.now();
        const go = () => {
          const stillTalking = speaking && window.speechSynthesis?.speaking && Date.now() - started < 12_000;
          if (stillTalking) goTimer.current = setTimeout(go, 400);
          else router.push(href);
        };
        goTimer.current = setTimeout(go, 1800);
      }
      const receipt = answer.cards.find((card) => card.type === 'receipt' && card.balanceMicroCcd);
      if (receipt) setJarAfter(receipt.balanceMicroCcd);
      else if (answer.cards.some((card) => card.type === 'goal' || card.type === 'receipt')) agentApi.reload();
    } catch (error) {
      setMessages((list) => [...list, { role: 'assistant', content: SORRY[error.code] ?? SORRY.failed, sorry: true }]);
    } finally {
      sendingRef.current = false;
      setWaiting(null);
      if (!viaVoice.current) inputRef.current?.focus({ preventScroll: true });
    }
  };

  // A spoken word never buys anything: while the agent is asking "shall I buy it?", what the child
  // says is only written in the box, and the answer has to be a tap.
  const lastMessage = messages[messages.length - 1];
  const asking = lastMessage?.role === 'assistant' && (lastMessage.cards ?? []).some((card) => card.offer);
  const ear = useListening({
    onPartial: (text) => setDraft(text.slice(0, MAX_CHARS)),
    onHeard: (text) => {
      if (asking) {
        setDraft(text.slice(0, MAX_CHARS));
        setTapNote(true);
      } else send(text.slice(0, MAX_CHARS), { voice: true });
    },
  });

  const submit = (event) => {
    event.preventDefault();
    send(draft);
  };

  const last = messages.length - 1;
  const aside =
    jar != null ? (
      <span className="amt" style={{ fontSize: 18 }} aria-label={`In my jar: ${ccd(jar)} CCD`}>{ccd(jar)}<span className="cur">CCD</span></span>
    ) : null;

  return (
    <ChildShell current="chat" agent={tokenId} title={`Talk to ${bean}`} avatar={agent?.profile?.avatar} aside={aside}>
      <style>{CSS}</style>

      {agentApi.error && !agent ? (
        <Banner kind="neg">
          <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
          {agentApi.error.status === 404 ? 'Please ask your parent or guardian for help.' : (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={agentApi.reload}>Try again</button>
          )}
        </Banner>
      ) : null}

      <div className="kc-log" role="log" aria-live="polite" aria-label={`Conversation with ${bean}`}>
        {shownMode === 'simple' ? (
          <p className="t-sm t-2 row" style={{ gap: 8, alignItems: 'flex-start', margin: 0 }}>
            <span className="pill pill-unverified" style={{ flex: 'none' }}>Simple mode</span>
            <span>{bean} knows only a few set answers right now. This is not the AI helper.</span>
          </p>
        ) : null}

        <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
          <Bean color={agent?.profile?.avatar ?? "grape"} face size={64} title={bean} />
          <div className="bubble agent">
            {child ? `Hi ${child}! ` : 'Hi! '}I’m {bean}, your money helper. Ask me about your jar, the shop, your lessons or your goals.
          </div>
        </div>
        {messages.length ? (
          <p className="t-sm t-3 row wrap" style={{ gap: 8, margin: 0, justifyContent: 'center' }}>
            <span>{bean} remembers what you said before.</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={forget} disabled={Boolean(waiting) || forgetting}>{forgetting ? 'Starting…' : 'Start a new chat'}</button>
          </p>
        ) : null}

        {messages.map((message, index) =>
          message.role === 'user' ? (
            <div key={index} className="bubble me">{message.content}</div>
          ) : (
            <div key={index} className="col" style={{ gap: 12 }}>
              <div className="bubble agent"><Words text={message.content} /></div>
              {(message.cards ?? []).map((card, n) => (
                <ChatCard key={n} card={card} agent={tokenId} onAnswer={index === last && !waiting ? send : undefined} opening={opening === index} />
              ))}
            </div>
          ),
        )}

        {waiting ? (
          <div className="bubble agent" role="status">
            <span className="kc-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            {slow ? `${bean} is still working. A shop can take half a minute to answer.` : `${bean} is thinking…`}
          </div>
        ) : null}
        <div ref={endRef} className={`kc-end ${full ? 'full' : ''}`} aria-hidden="true"></div>
      </div>

      <div className="kc-bar">
        <div className="kc-bar-in">
          <div className="kc-chips" role="group" aria-label="Quick questions">
            {aloud.supported ? (
              <button type="button" className="btn btn-secondary btn-sm kc-aloud" aria-pressed={aloud.on} onClick={aloud.toggle}>
                <span className="ic i-speaker sm" aria-hidden="true"></span>
                {aloud.on ? 'Reading aloud' : 'Read aloud'}
              </button>
            ) : null}
            {CHIPS.map((chip) => (
              <button key={chip} type="button" className="btn btn-secondary btn-sm" disabled={Boolean(waiting)} onClick={() => send(chip)}>{chip}</button>
            ))}
          </div>
          {full ? <p className="t-sm t-2" role="status" style={{ margin: 0 }}>That is as long as one message can be. Send it, then write more.</p> : null}
          {ear.problem ? <p className="t-sm t-2" role="status" style={{ margin: 0 }}>{MIC[ear.problem]}</p> : null}
          {tapNote && asking ? <p className="t-sm t-2" role="status" style={{ margin: 0 }}>To answer, tap “Yes, buy it” or “Not now”. Buying always needs a tap.</p> : null}
          <form className="row" style={{ gap: 10 }} onSubmit={submit}>
            <label htmlFor="chat-in" style={{ position: 'absolute', left: -9999 }}>Message {bean}</label>
            <div className="input-group grow" style={{ borderRadius: 999, borderWidth: 2, minHeight: 56 }}>
              <input
                id="chat-in"
                ref={inputRef}
                value={draft}
                maxLength={MAX_CHARS}
                autoComplete="off"
                enterKeyHint="send"
                placeholder={ear.listening ? 'Listening…' : `Ask ${bean}…`}
                onChange={(event) => setDraft(event.target.value)}
                style={{ fontFamily: 'var(--font-read)', fontSize: 18 }}
              />
              {ear.supported ? (
                <button
                  type="button"
                  className="kc-mic"
                  aria-pressed={ear.listening}
                  aria-label={ear.listening ? 'Stop listening' : `Talk to ${bean}`}
                  disabled={Boolean(waiting)}
                  onClick={ear.listening ? ear.stop : ear.start}
                >
                  <span className="ic i-mic lg" aria-hidden="true"></span>
                </button>
              ) : null}
            </div>
            <button type="submit" className="btn btn-primary btn-icon" aria-label="Send" disabled={Boolean(waiting) || !draft.trim()} style={{ width: 56, minHeight: 56, flex: 'none' }}>
              <span className="ic i-arrow lg" aria-hidden="true"></span>
            </button>
          </form>
        </div>
      </div>
    </ChildShell>
  );
}
