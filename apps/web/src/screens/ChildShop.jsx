'use client';
// The child's shop. Two shops: the family's own and one outside shop. What the child can buy is worked
// out from the agent's on-chain rules, and things they can't buy say why. Buying is: ask, say yes,
// wait, receipt. Spending is never celebrated; a "no" from the shop is explained kindly.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ChildShell, kidHref } from '@/components/ChildShell';
import { buyWithAgent } from '@/components/shop/buy';
import { ageLabel, eligibility, pictureOf, plain, refusalWords } from '@/components/shop/catalogue';
import { ItemPicture, tintOf } from '@/components/shop/pictures';
import '@/components/shop/shop.css';
import { ccd, useApi } from '@/lib/live';

const SHOPS = [
  { id: 'family', name: 'Family shop' },
  { id: 'outside', name: 'Kite & Pebble' },
];
const WHY_ICON = { age_gate: 'i-lock', paused: 'i-pause', over_cap: 'i-info', short: 'i-info' };

export default function ChildShop({ tokenId = '1628' }) {
  const agentApi = useApi(`/agents/${tokenId}`);
  const familyApi = useApi('/shops/family/items');
  const outsideApi = useApi('/shops/outside/items');
  const [shopId, setShopId] = useState('family');
  const [step, setStep] = useState({ phase: 'idle' }); // idle | confirm | buying | receipt | refused | error
  const [jarAfter, setJarAfter] = useState(null); // the jar after a purchase made on this screen
  const panelRef = useRef(null);
  const sending = useRef(false); // true from the tap on "Yes" until the shop answers, so two fast taps buy once

  // When Bean asks "Shall I buy it?", or has an answer, move keyboard and screen-reader focus to the panel.
  useEffect(() => {
    if (step.phase === 'confirm' || step.phase === 'receipt' || step.phase === 'refused' || step.phase === 'error') panelRef.current?.focus({ preventScroll: true });
  }, [step.phase]);

  const agent = agentApi.data;
  const shopApi = shopId === 'family' ? familyApi : outsideApi;
  const shop = SHOPS.find((s) => s.id === shopId);
  const items = shopApi.data?.items ?? [];
  const bean = agent?.profile?.agent ?? 'Bean';
  const jar = jarAfter ?? agent?.balanceMicroCcd ?? null;
  const rules = agent ? { ...agent, balanceMicroCcd: jar } : null;
  const buying = step.phase === 'buying';

  const pickShop = (id) => {
    setShopId(id);
    // A question about an item in the other shop no longer makes sense. A purchase under way carries on.
    if (step.phase === 'confirm') setStep({ phase: 'idle' });
  };

  const ask = (item) => {
    if (buying) return;
    setStep({ phase: 'confirm', item, shop });
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const buy = async () => {
    if (step.phase !== 'confirm' || sending.current) return;
    sending.current = true;
    const { item, shop: from } = step;
    setStep({ phase: 'buying', item, shop: from });
    try {
      const result = await buyWithAgent(tokenId, item.id, from.id);
      if (result.outcome === 'bought') {
        const left = result.balanceMicroCcd ?? (jar != null ? (BigInt(jar) - BigInt(item.priceMicroCcd)).toString() : null);
        setJarAfter(left);
        setStep({ phase: 'receipt', item, shop: from, result, left, at: new Date() });
      } else {
        setStep({ phase: 'refused', item, shop: from, result });
      }
      // The shop's answer may mean the rules changed (for example buying was paused), so read them again.
      agentApi.reload();
    } catch (error) {
      setStep({ phase: 'error', item, shop: from, unsure: Boolean(error.unsure) });
    } finally {
      sending.current = false;
    }
  };
  const done = () => setStep({ phase: 'idle' });

  const stepOf = { idle: 1, confirm: 2, buying: 3, receipt: 4, refused: 3, error: 3 }[step.phase];
  const stepClass = (n) => (n < stepOf ? 'done' : n === stepOf && step.phase !== 'refused' && step.phase !== 'error' ? 'current' : undefined);

  const says =
    step.phase === 'confirm'
      ? `${step.item.name} costs ${ccd(step.item.priceMicroCcd)} CCD. You will have ${ccd(BigInt(jar ?? '0') - BigInt(step.item.priceMicroCcd))} CCD left in your jar. Shall I buy it?`
      : step.phase === 'buying'
        ? `I’m asking the shop for ${step.item.name}. This takes about half a minute.`
        : step.phase === 'receipt'
          ? `I bought ${step.item.name}. Here is your receipt.`
          : step.phase === 'refused'
            ? 'The shop said no. Here is why.'
            : step.phase === 'error'
              ? 'I could not finish that.'
              : agent
                ? 'Pick something and I’ll tell you what it costs. You choose if we buy it.'
                : 'I’m getting your jar ready.';

  const refusal = step.phase === 'refused' ? refusalWords(step.result.reason, step.item, agent, 'kid') : null;

  const jarNow = (
    <span className="row" style={{ gap: 8 }}>
      <span className="t-sm t-3 hide-phone">My jar</span>
      {jar != null ? (
        <span className="amt" style={{ fontSize: 20 }} aria-label={`My jar has ${ccd(jar)} CCD`}>{ccd(jar)}<span className="cur">CCD</span></span>
      ) : (
        <span className="sk" style={{ width: 72, height: 24 }} aria-hidden="true"></span>
      )}
    </span>
  );

  return (
    <ChildShell current="shop" agent={tokenId} title="Shop" avatar={agent?.profile?.avatar ?? 'tangerine'} aside={jarNow}>
      {agentApi.error && !agent ? (
        <Banner kind="neg">
          <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
          {agentApi.error.status === 404 ? 'Please ask your parent or guardian for help.' : 'You can look at the shop, but we can’t buy yet.'}{' '}
          {agentApi.error.status === 404 ? null : (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={agentApi.reload}>Try again</button>
          )}
        </Banner>
      ) : null}
      {agent && agent.status !== 'active' ? (
        <Banner kind="warn" icon="i-pause">
          <strong>Buying is paused.</strong> {agent.status === 'paused' ? 'Your parent or guardian paused it for now.' : 'Please talk to your parent or guardian.'} You can still look.
        </Banner>
      ) : null}

      <div className="seg shop-tabs" role="group" aria-label="Which shop">
        {SHOPS.map((s) => (
          <button key={s.id} type="button" aria-pressed={s.id === shopId} onClick={() => pickShop(s.id)}>{s.name}</button>
        ))}
      </div>

      <div className="kshop">
        <section className="kshop-shelves" aria-label={shop.name}>
          <p className="t-2" style={{ fontSize: 16 }}>
            {shopId === 'family' ? 'Things and treats from your parent or guardian. ' : 'A shop outside your family. '}
            {agent?.status === 'active' && agent.maxPerPurchaseMicroCcd ? (
              <>You can spend up to <strong>{plain(agent.maxPerPurchaseMicroCcd)} at a time</strong>. </>
            ) : null}
            Things for older kids are marked.
          </p>

          {shopApi.error && !shopApi.data ? (
            <Banner kind="neg">
              <strong>{shop.name} is not answering right now.</strong> It’s not your fault.{' '}
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={shopApi.reload}>Try again</button>
            </Banner>
          ) : null}

          <div className="kshop-grid">
            {shopApi.loading && !shopApi.data
              ? [0, 1, 2, 3].map((n) => <div key={n} className="sk" style={{ height: 280, borderRadius: 'var(--r-lg)' }} aria-hidden="true"></div>)
              : items.map((item) => {
                  const picture = pictureOf(item);
                  const verdict = rules ? eligibility(item, rules) : null;
                  const locked = verdict && !verdict.can;
                  return (
                    <article key={item.id} className={`shop ${locked ? 'locked' : ''}`}>
                      <div className={`pic tint-${tintOf(picture)}`}>
                        <span className={`age ${verdict?.code === 'age_gate' ? 'blocked' : ''}`}>{ageLabel(item.minAge)}</span>
                        <ItemPicture picture={picture} size={84} />
                      </div>
                      <div className="body">
                        <strong>{item.name}</strong>
                        <span className="row wrap" style={{ gap: 8 }}>
                          <span className="amt" style={{ fontSize: 18 }}>{ccd(item.priceMicroCcd)}<span className="cur">CCD</span></span>
                          {item.kind === 'treat' ? <span className="pill pill-verified">Treat</span> : null}
                        </span>
                        {verdict ? (
                          <span className="why" style={{ color: verdict.can ? 'var(--pos)' : 'var(--text-2)' }}>
                            <span className={`ic ${verdict.can ? 'i-check' : WHY_ICON[verdict.code] ?? 'i-info'} sm`} aria-hidden="true" style={{ marginTop: 3 }}></span>
                            {verdict.can ? 'You can buy this' : verdict.why}
                          </span>
                        ) : null}
                        {verdict?.can ? (
                          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }} disabled={buying} onClick={() => ask(item)}>
                            Ask {bean}
                          </button>
                        ) : null}
                        {locked && verdict.saveable ? (
                          <Link className="btn btn-secondary btn-sm" style={{ marginTop: 'auto' }} href={kidHref('/kid/goals', tokenId)}>
                            Save for it
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
          </div>
          {shopApi.loading && !shopApi.data ? <p className="t-sm t-3" role="status">Looking at the shelves…</p> : null}
          {shopApi.data && !items.length ? (
            <div className="well col" style={{ alignItems: 'center', textAlign: 'center', gap: 6, padding: 28 }}>
              <ItemPicture picture="bag" size={56} />
              <strong>Nothing on the shelves today.</strong>
              <span className="t-2">{shopId === 'family' ? 'Your parent or guardian has not put anything here yet.' : 'You can look again later.'}</span>
            </div>
          ) : null}
        </section>

        <aside ref={panelRef} tabIndex={-1} className="card col kshop-panel" style={{ gap: 16, borderWidth: 2, borderRadius: 'var(--r-xl)', outline: 'none' }} aria-label={`Buying with ${bean}`}>
          <span className="t-label" style={{ fontSize: 13 }}>Buying with {bean}</span>
          <div aria-live="polite" className="col" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <BeanFace className={`av-${agent?.profile?.avatar ?? 'grape'}`} />
              <div className="bubble agent" style={{ maxWidth: 'none', fontSize: 16 }}>{says}</div>
            </div>

            {step.phase === 'confirm' ? (
              <div className="row wrap" style={{ gap: 10 }}>
                <button type="button" className="btn btn-primary" style={{ flex: '1 1 130px' }} onClick={buy}>Yes, buy it</button>
                <button type="button" className="btn btn-secondary" style={{ flex: '1 1 130px' }} onClick={done}>Not now</button>
              </div>
            ) : null}

            {step.phase === 'buying' ? (
              <div className="col" style={{ gap: 8 }}>
                <div className="sk kshop-wait" aria-hidden="true"></div>
                <span className="t-sm t-3">The shop is checking my badge and your rules. Please keep this page open.</span>
              </div>
            ) : null}

            {step.phase === 'receipt' ? (
              <div className="well col" style={{ gap: 6, borderRadius: 18 }}>
                <div className="row between">
                  <strong className="row" style={{ gap: 6 }}>
                    <span className="ic i-check" aria-hidden="true" style={{ color: 'var(--pos)' }}></span>
                    Receipt
                  </strong>
                  <span className="t-sm t-3">{step.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{step.item.name}</span>
                  <span className="amt" style={{ flex: 'none' }}>−{ccd(step.item.priceMicroCcd)}<span className="cur">CCD</span></span>
                </div>
                <span className="t-sm t-3">{step.left != null ? `Jar now ${ccd(step.left)} CCD · ` : ''}from {step.shop.name}</span>
                {step.shop.id === 'family' ? <span className="t-sm t-2">Ask your parent or guardian for it. They can see that you paid.</span> : null}
                <ExplorerLink href={step.result.explorerUrl}>See the record</ExplorerLink>
              </div>
            ) : null}

            {step.phase === 'refused' ? (
              <div className="refusal">
                <span className="ri"><span className="ic i-info lg" aria-hidden="true"></span></span>
                <div className="col" style={{ gap: 6, minWidth: 0 }}>
                  <h4 style={{ fontSize: 18 }}>Not this time</h4>
                  <p style={{ fontSize: 15 }}>{refusal.text}</p>
                  <p style={{ fontSize: 15 }}>Nothing was taken from your jar.{step.result.auditTransaction ? ' Your parent or guardian can see the shop said no.' : ''}</p>
                  {step.result.auditTransaction ? <ExplorerLink href={step.result.auditUrl}>See the record</ExplorerLink> : null}
                </div>
              </div>
            ) : null}

            {step.phase === 'error' ? (
              <div className="refusal" role="alert">
                <span className="ri"><span className="ic i-alert lg" aria-hidden="true"></span></span>
                <div className="col" style={{ gap: 6, minWidth: 0 }}>
                  <h4 style={{ fontSize: 18 }}>Something went wrong</h4>
                  <p style={{ fontSize: 15 }}>
                    {step.unsure
                      ? 'I’m not sure if the shop took the money. Please ask your parent or guardian to check your jar before we try again.'
                      : 'I could not reach the shop. Nothing was taken from your jar. We can try again later.'}
                  </p>
                </div>
              </div>
            ) : null}

            {step.phase === 'receipt' || step.phase === 'refused' || step.phase === 'error' ? (
              <button type="button" className="btn btn-secondary" onClick={done}>OK</button>
            ) : null}
          </div>

          <hr className="divider" />
          <ol className="steps">
            {[`Ask ${bean}`, 'Say yes', 'Get your receipt'].map((label, i) => {
              const cls = stepClass(i + 1);
              return (
                <li key={label} className={cls} aria-current={cls === 'current' ? 'step' : undefined}>
                  <span className="dot">{cls === 'done' ? <span className="ic i-check sm" aria-hidden="true"></span> : i + 1}</span>
                  <div className="t" style={{ fontSize: 16 }}>{label}</div>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </ChildShell>
  );
}
