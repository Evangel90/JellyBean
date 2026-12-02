'use client';
// The child's conversation with their agent. The talk is kept in this page's memory only: leaving
// or reloading the page starts a fresh one. The agent buys only after a clear yes.
import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { Banner } from '@/components/Bits';
import { ChildShell } from '@/components/ChildShell';
import { ChatCard } from '@/components/kid/ChatCards';
import { sendChat } from '@/components/kid/chatApi';
import { ccd, useApi } from '@/lib/live';

const MAX_CHARS = 500;
const CHIPS = ['How much do I have?', 'What can I buy?', 'What lessons are there?', 'My goals'];

const SORRY = {
  off: 'I can’t talk on this computer yet. Please tell your grown-up.',
  busy: 'I’m still working on the last thing. Try again in a moment.',
  too_long: 'That message is too long for me. Can you say it in fewer words?',
  lost: 'I lost track of what I was doing. Please ask your grown-up to check your jar before we try again.',
  failed: 'I could not answer just now. Nothing was bought. Please try again.',
};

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
@media (min-width:1000px){.kc-bar{bottom:0}.kc-end{scroll-margin-bottom:170px}.kc-end.full{scroll-margin-bottom:230px}}
@media (prefers-reduced-motion:reduce){.kc-dots i{animation:none}}
`;

export default function ChildChat({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const modeApi = useApi('/chat/mode');
  const agent = agentApi.data;
  const bean = agent?.profile?.agent ?? 'Your helper';
  const child = agent?.profile?.child;

  const [messages, setMessages] = useState([]); // { role, content, cards?, sorry? } in memory only
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(null); // null | { since }
  const [slow, setSlow] = useState(false);
  const [mode, setMode] = useState(null);
  const [jarAfter, setJarAfter] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false); // set at once on send, so a double tap or a fast Enter cannot start a second turn

  const full = draft.length >= MAX_CHARS; // the composer grows by one line of help, so the talk scrolls up to stay in view
  const shownMode = mode ?? modeApi.data?.mode ?? null;
  const jar = jarAfter ?? agent?.balanceMicroCcd ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, waiting, slow, full]);

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || waiting || sendingRef.current) return;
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
      const receipt = answer.cards.find((card) => card.type === 'receipt' && card.balanceMicroCcd);
      if (receipt) setJarAfter(receipt.balanceMicroCcd);
      else if (answer.cards.some((card) => card.type === 'goal' || card.type === 'receipt')) agentApi.reload();
    } catch (error) {
      setMessages((list) => [...list, { role: 'assistant', content: SORRY[error.code] ?? SORRY.failed, sorry: true }]);
    } finally {
      sendingRef.current = false;
      setWaiting(null);
      inputRef.current?.focus({ preventScroll: true });
    }
  };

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
          {agentApi.error.status === 404 ? 'Please ask your grown-up for help.' : (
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

        {messages.map((message, index) =>
          message.role === 'user' ? (
            <div key={index} className="bubble me">{message.content}</div>
          ) : (
            <div key={index} className="col" style={{ gap: 12 }}>
              <div className="bubble agent">{message.content}</div>
              {(message.cards ?? []).map((card, n) => (
                <ChatCard key={n} card={card} agent={tokenId} onAnswer={index === last && !waiting ? send : undefined} />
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
            {CHIPS.map((chip) => (
              <button key={chip} type="button" className="btn btn-secondary btn-sm" disabled={Boolean(waiting)} onClick={() => send(chip)}>{chip}</button>
            ))}
          </div>
          {full ? <p className="t-sm t-2" role="status" style={{ margin: 0 }}>That is as long as one message can be. Send it, then write more.</p> : null}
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
                placeholder={`Ask ${bean}…`}
                onChange={(event) => setDraft(event.target.value)}
                style={{ fontFamily: 'var(--font-read)', fontSize: 18 }}
              />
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
