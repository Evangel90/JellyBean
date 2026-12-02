'use client';
// The parent's side of the family shop: what is on the shelf, and what the children's agents have
// bought and are waiting to be given. The shop itself checks each agent's badge and rules like any
// other shop; nothing on this page can wave a purchase through.
import { useEffect, useRef, useState } from 'react';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { ageLabel, lowestAge } from '@/components/shop/catalogue';
import { PICTURE_CHOICES, ItemPicture, PictureTile, tintOf } from '@/components/shop/pictures';
import '@/components/shop/shop.css';
import { band, ccd, clock, shortHash, useApi } from '@/lib/live';

const KIND_LABEL = { thing: 'Thing', treat: 'Treat' };
const FILTERS = [
  ['all', 'All'],
  ['thing', 'Things'],
  ['treat', 'Treats'],
];
const BLANK = { id: null, name: '', price: '', minAge: '', kind: 'thing', picture: 'gift', active: true };

async function send(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? (res.status === 404 ? 'The family shop is not switched on for this server yet.' : `The server answered HTTP ${res.status}.`));
  return json;
}

/** "1.5" -> "1500000". Null when it is not an amount with at most six decimals. */
function toMicro(text) {
  const match = /^(\d{1,9})(?:[.,](\d{1,6}))?$/.exec(text.trim());
  if (!match) return null;
  return (BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0')).toString();
}

/** "1500000" -> "1.5", for the price box. */
function fromMicro(micro) {
  const n = BigInt(micro);
  const frac = String(n % 1_000_000n).padStart(6, '0').replace(/0+$/, '');
  return `${n / 1_000_000n}${frac ? `.${frac}` : ''}`;
}

/** Checks the form. Returns { errors } or { body } ready for the API. */
function check(form) {
  const errors = {};
  const name = form.name.replace(/\s+/g, ' ').trim();
  if (!name) errors.name = 'Give it a name.';
  else if ([...name].length > 40) errors.name = 'Keep the name to 40 characters or fewer.';
  const micro = toMicro(form.price);
  if (micro == null) errors.price = 'Enter a price such as 1 or 0.50.';
  else if (BigInt(micro) <= 0n) errors.price = 'The price must be above 0.';
  else if (BigInt(micro) > 100_000_000n) errors.price = 'The price can be at most 100 CCD.';
  const ageText = form.minAge.trim();
  if (ageText && (!/^\d{1,2}$/.test(ageText) || Number(ageText) > 18)) errors.minAge = 'Use a whole number from 0 to 18, or leave it empty.';
  if (Object.keys(errors).length) return { errors };
  return { body: { name, priceMicroCcd: micro, minAge: ageText && Number(ageText) > 0 ? Number(ageText) : null, kind: form.kind, picture: form.picture, active: form.active } };
}

/** What each child will see for an item with this price and age, judged the way the shop's guard judges. */
function whoCanBuy(agents, micro, minAge) {
  return agents
    .filter((a) => a.status !== 'revoked')
    .map((a) => {
      const child = a.profile?.child ?? `Agent #${a.tokenId}`;
      const age = lowestAge(a.ageBand);
      if (minAge && (age == null || age < minAge)) return `${child} (${band(a.ageBand)}) will see it marked “For ages ${minAge} and up” and cannot buy it.`;
      if (!a.maxPerPurchaseMicroCcd) return `${child} has no limit per purchase set yet, so cannot buy anything.`;
      if (micro != null && BigInt(micro) > BigInt(a.maxPerPurchaseMicroCcd)) return `${child} cannot buy it in one go: the limit is ${ccd(a.maxPerPurchaseMicroCcd)} CCD per purchase.`;
      return `${child} can buy it${a.status === 'paused' ? ' once buying is resumed' : ''}.`;
    });
}

export default function ShopManager() {
  const shopApi = useApi('/familyshop/manage');
  const familyApi = useApi('/family');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(null); // the item being added or edited
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null); // what is being saved: 'form', an item id or an order id
  const [problem, setProblem] = useState(null);
  const editorRef = useRef(null);

  const data = shopApi.data;
  const items = data?.items ?? [];
  const orders = data?.orders ?? [];
  const shown = items.filter((i) => filter === 'all' || i.kind === filter);
  const waiting = orders.filter((o) => !o.fulfilled).length;
  const agents = familyApi.data?.agents ?? [];
  const pictures = PICTURE_CHOICES.filter(([key]) => !data?.pictures || data.pictures.includes(key));

  const opener = useRef(null); // the button that opened the editor, to hand the keyboard back
  const open = (next) => {
    opener.current = document.activeElement;
    setForm(next);
    setErrors({});
    setProblem(null);
  };
  const close = () => {
    setForm(null);
    setErrors({});
    setProblem(null);
  };
  // Opening the editor: bring it into view (on a phone it sits under the list) and start in the name box.
  // Closing it: back to the button that opened it, or "Add item" if that row has gone.
  const formKey = form ? form.id ?? 'new' : null;
  const lastFormKey = useRef(null);
  useEffect(() => {
    if (formKey && formKey !== lastFormKey.current) {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('si-name')?.focus({ preventScroll: true });
    }
    if (!formKey && lastFormKey.current) {
      const back = opener.current?.isConnected ? opener.current : document.getElementById('fs-add');
      back?.focus();
    }
    lastFormKey.current = formKey;
  }, [formKey]);
  useEffect(() => {
    if (!formKey || busy === 'form') return undefined;
    const onKey = (event) => event.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formKey, busy]);
  const edit = (item) =>
    open({ id: item.id, name: item.name, price: fromMicro(item.priceMicroCcd), minAge: item.minAge ? String(item.minAge) : '', kind: item.kind, picture: item.picture, active: item.active });
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  const run = async (key, job) => {
    if (busy) return false;
    setBusy(key);
    setProblem(null);
    try {
      await job();
      shopApi.reload();
      return true;
    } catch (error) {
      setProblem(error.message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    const checked = check(form);
    setErrors(checked.errors ?? {});
    if (checked.errors) {
      // Start the person at the first box that needs fixing.
      const first = ['name', 'price', 'minAge'].find((key) => checked.errors[key]);
      document.getElementById({ name: 'si-name', price: 'si-price', minAge: 'si-age' }[first])?.focus();
      return;
    }
    const ok = await run('form', () => (form.id ? send('PUT', `/familyshop/items/${encodeURIComponent(form.id)}`, checked.body) : send('POST', '/familyshop/items', checked.body)));
    if (ok) setForm(null);
  };
  const setActive = async (item, active) => {
    const ok = await run(item.id, () =>
      active ? send('PUT', `/familyshop/items/${encodeURIComponent(item.id)}`, { active: true }) : send('DELETE', `/familyshop/items/${encodeURIComponent(item.id)}`),
    );
    if (ok && form?.id === item.id) setForm(null);
  };
  const given = (order) => run(order.id, () => send('POST', `/familyshop/orders/${encodeURIComponent(order.id)}/fulfilled`));

  const draft = form ? check(form) : null;
  const preview = form && agents.length ? whoCanBuy(agents, toMicro(form.price), /^\d{1,2}$/.test(form.minAge.trim()) ? Number(form.minAge) : 0) : [];

  return (
    <ParentShell current="shop" title="Family shop" crumbs={[{ label: 'Family shop' }]}>
      <div className="section-head">
        <div className="col" style={{ gap: 4, minWidth: 0 }}>
          <h1 className="t-h2">Family shop</h1>
          <p className="t-2">Things and treats your children’s agents can buy from you. Each purchase gets the same badge and rule checks as any other shop.</p>
        </div>
        {data ? (
          <button type="button" id="fs-add" className="btn btn-primary" onClick={() => open({ ...BLANK })}>
            <span className="ic i-plus" aria-hidden="true"></span>
            Add item
          </button>
        ) : null}
      </div>

      {shopApi.error && !data ? (
        <Banner kind="neg">
          <strong>The family shop could not be loaded.</strong>{' '}
          {shopApi.error.status === 404 ? 'It is not switched on for this server yet.' : 'The server did not answer.'}{' '}
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginLeft: 6 }} onClick={shopApi.reload}>Try again</button>
        </Banner>
      ) : null}
      {problem && !form ? (
        <Banner kind="neg">
          <strong>That was not saved.</strong> {problem}
        </Banner>
      ) : null}

      {shopApi.loading && !data ? (
        <div className="col" style={{ gap: 12 }} role="status" aria-label="Loading the family shop">
          <div className="card sk" style={{ height: 220 }}></div>
          <div className="card sk" style={{ height: 140 }}></div>
        </div>
      ) : null}

      {data ? (
        <div className="split">
          <div className="col" style={{ gap: 20, minWidth: 0 }}>
            <section className="card col fs-box" style={{ gap: 12 }} aria-labelledby="fs-items">
              <div className="section-head">
                <h2 className="t-h4" id="fs-items">Items and treats · {items.length}</h2>
                {items.length ? (
                  <div className="seg" role="group" aria-label="Show">
                    {FILTERS.map(([key, label]) => (
                      <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
                    ))}
                  </div>
                ) : null}
              </div>

              {!items.length ? (
                <div className="well col" style={{ alignItems: 'center', textAlign: 'center', gap: 8, padding: 28 }}>
                  <ItemPicture picture="gift" size={56} />
                  <strong>Your shop is empty</strong>
                  <span className="t-sm t-2" style={{ maxWidth: 380 }}>Add a treat such as “Choose Friday’s film”. It makes a gentle first purchase.</span>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => open({ ...BLANK, kind: 'treat', picture: 'film' })}>Add the first item</button>
                </div>
              ) : !shown.length ? (
                <p className="t-sm t-2">{filter === 'treat' ? 'No treats yet.' : 'No things yet.'}</p>
              ) : (
                <div className="fs-table" role="table" aria-label="Items and treats">
                  <div className="fs-row fs-head" role="row">
                    <span role="columnheader">Item</span>
                    <span role="columnheader">Type</span>
                    <span role="columnheader">Age</span>
                    <span role="columnheader" className="fs-num">Price</span>
                    <span role="columnheader" className="fs-num">Sold</span>
                    <span role="columnheader" className="fs-num">Change</span>
                  </div>
                  {shown.map((item) => (
                    <div key={item.id} className={`fs-row ${item.active ? '' : 'off'}`} role="row">
                      <span className="fs-name" role="cell">
                        <PictureTile picture={item.picture} />
                        <span className="col" style={{ gap: 4, minWidth: 0, alignItems: 'flex-start' }}>
                          <strong>{item.name}</strong>
                          {item.active ? null : <span className="pill pill-unverified">Hidden</span>}
                        </span>
                      </span>
                      <span className="fs-cell" role="cell"><span className="lab">Type</span>{KIND_LABEL[item.kind] ?? item.kind}</span>
                      <span className="fs-cell" role="cell"><span className="lab">Age</span>{ageLabel(item.minAge)}</span>
                      <span className="fs-cell fs-num" role="cell"><span className="lab">Price</span><span className="amt">{ccd(item.priceMicroCcd)}<span className="cur">CCD</span></span></span>
                      <span className="fs-cell fs-num" role="cell"><span className="lab">Sold</span>{item.sold}</span>
                      <span className="fs-actions" role="cell">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => edit(item)} aria-label={`Edit ${item.name}`}>
                          <span className="ic i-pencil sm" aria-hidden="true"></span>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" disabled={busy === item.id} onClick={() => setActive(item, !item.active)} aria-label={`${item.active ? 'Hide' : 'Show'} ${item.name}`}>
                          {busy === item.id ? 'Saving…' : item.active ? 'Hide' : 'Show'}
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card col" style={{ gap: 4 }} aria-labelledby="fs-orders">
              <div className="section-head">
                <h2 className="t-h4" id="fs-orders">Orders</h2>
                {orders.length ? <span className="t-xs t-3">{waiting ? `${waiting} to hand over` : 'All given'}</span> : null}
              </div>
              {!orders.length ? (
                <p className="t-sm t-2" style={{ padding: '8px 0 4px' }}>
                  No orders yet. When a child’s agent buys something here, it appears in this list so you know what to hand over.
                </p>
              ) : (
                <div>
                  {orders.map((order) => (
                    <div key={order.id} className="fs-order">
                      <PictureTile picture={items.find((i) => i.id === order.itemId)?.picture} size={42} />
                      <span className="what">
                        <strong>{order.itemName} · {order.profile?.child ?? `Agent #${order.tokenId}`}</strong>
                        <span className="t-xs t-3">
                          {clock(order.time)} · paid {ccd(order.priceMicroCcd)} CCD · <ExplorerLink href={order.explorerUrl}>{shortHash(order.transaction)}</ExplorerLink>
                        </span>
                      </span>
                      {order.fulfilled ? (
                        <span className="pill pill-active">
                          <span className="ic i-check" aria-hidden="true"></span>
                          Given
                        </span>
                      ) : (
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy === order.id} onClick={() => given(order)}>
                          <span className="ic i-check sm" aria-hidden="true"></span>
                          {busy === order.id ? 'Saving…' : 'Mark as given'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside ref={editorRef} className="card col" style={{ gap: 16, scrollMarginTop: 72 }} aria-label={form ? (form.id ? 'Edit item' : 'Add item') : 'About this shop'}>
            {form ? (
              <form className="col" style={{ gap: 16 }} onSubmit={save} noValidate>
                <div className="row between">
                  <h2 className="t-h4">{form.id ? 'Edit item' : 'Add item'}</h2>
                  <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Close" onClick={close}>
                    <span className="ic i-x" aria-hidden="true"></span>
                  </button>
                </div>
                <div className="field">
                  <label htmlFor="si-name">Name</label>
                  <input id="si-name" className="input" value={form.name} onChange={set('name')} maxLength={40} autoComplete="off" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'si-name-err' : undefined} />
                  {errors.name ? <span className="hint" id="si-name-err" style={{ color: 'var(--neg)' }}>{errors.name}</span> : null}
                </div>
                <div className="field">
                  <span className="lbl" id="si-pic">Picture</span>
                  <div className="fs-pictures" role="group" aria-labelledby="si-pic">
                    {pictures.map(([key, label]) => (
                      <button key={key} type="button" className={`tint-${tintOf(key)}`} aria-label={label} title={label} aria-pressed={form.picture === key} onClick={() => setForm((f) => ({ ...f, picture: key }))}>
                        <ItemPicture picture={key} size={36} />
                      </button>
                    ))}
                  </div>
                  <span className="hint">Drawn pictures only. Photos cannot be uploaded.</span>
                </div>
                <div className="fs-two">
                  <div className="field">
                    <label htmlFor="si-price">Price</label>
                    <div className="input-group">
                      <input id="si-price" inputMode="decimal" value={form.price} onChange={set('price')} placeholder="1.00" autoComplete="off" aria-invalid={Boolean(errors.price)} aria-describedby={errors.price ? 'si-price-err' : undefined} />
                      <span className="unit">CCD</span>
                    </div>
                    {errors.price ? <span className="hint" id="si-price-err" style={{ color: 'var(--neg)' }}>{errors.price}</span> : null}
                  </div>
                  <div className="field">
                    <label htmlFor="si-age">Minimum age</label>
                    <div className="input-group">
                      <input id="si-age" inputMode="numeric" value={form.minAge} onChange={set('minAge')} placeholder="None" autoComplete="off" aria-invalid={Boolean(errors.minAge)} aria-describedby="si-age-hint" />
                      <span className="unit">+</span>
                    </div>
                    <span className="hint" id="si-age-hint" style={errors.minAge ? { color: 'var(--neg)' } : undefined}>{errors.minAge ?? 'Leave empty for all ages.'}</span>
                  </div>
                </div>
                <div className="field">
                  <span className="lbl" id="si-kind">Type</span>
                  <div className="seg" role="group" aria-labelledby="si-kind">
                    <button type="button" aria-pressed={form.kind === 'thing'} onClick={() => setForm((f) => ({ ...f, kind: 'thing' }))}>Thing</button>
                    <button type="button" aria-pressed={form.kind === 'treat'} onClick={() => setForm((f) => ({ ...f, kind: 'treat' }))}>Treat</button>
                  </div>
                  <span className="hint">A thing is handed over. A treat is something you do, such as extra screen time.</span>
                </div>
                {preview.length && draft?.body ? (
                  <Banner kind="info" icon="i-info">
                    {preview.map((line) => <div key={line}>{line}</div>)}
                  </Banner>
                ) : null}
                {problem ? (
                  <Banner kind="neg">
                    <strong>That was not saved.</strong> {problem}
                  </Banner>
                ) : null}
                <div className="row wrap" style={{ gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={busy === 'form'}>{busy === 'form' ? 'Saving…' : form.id ? 'Save changes' : 'Add to shop'}</button>
                  <button type="button" className="btn btn-ghost" disabled={busy === 'form'} onClick={close}>Cancel</button>
                </div>
              </form>
            ) : (
              <>
                <h2 className="t-h4">How this shop works</h2>
                <ul className="col t-sm t-2" style={{ gap: 10, margin: 0, paddingLeft: 18 }}>
                  <li>Your children see active items in the “Family shop” tab of their shop.</li>
                  <li>Before taking payment the shop reads the agent’s badge and the rules you set: age band, limit per purchase, and whether it is paused.</li>
                  <li>If a rule says no, the shop refuses, signs a record of the refusal, and it shows on the agent’s timeline.</li>
                  <li>Hiding an item takes it off the shelf. Its past orders stay in the list.</li>
                </ul>
                {data.shop?.address ? (
                  <div className="well col" style={{ gap: 4 }}>
                    <span className="t-xs t-3">Payments go to the shop’s account</span>
                    <ExplorerLink href={`https://ccdexplorer.io/testnet/account/${data.shop.address}`}>{shortHash(data.shop.address)}</ExplorerLink>
                  </div>
                ) : null}
              </>
            )}
          </aside>
        </div>
      ) : null}
    </ParentShell>
  );
}
