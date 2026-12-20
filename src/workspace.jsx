import { lazy, Suspense, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, Box, ChartNoAxesCombined, CircleAlert, ClipboardList, CreditCard, Download, FileCheck2, FileText, LayoutDashboard, Package, PackagePlus, QrCode, Route, Search, ShieldCheck, Truck, Users, Warehouse } from 'lucide-react';
import { custodyTracking, documentLabels, paymentTerms, roleLabels, shipmentFields, stages, supportedOrigins } from '../shared/domain';
import { ActionLink, api, CopyButton, dateLabel, download, dram, Empty, ErrorNote, FileField, Loading, Modal, navigate, PageIntro, Pill, TextField, useData } from './common';
import { getLanguage, locale, t, upper } from './i18n';
import { IssueBanner, Passport } from './tracking';
import JellyRadio from './ui/JellyRadio';

const QrLabel = lazy(() => import('./transfer').then((module) => ({ default: module.QrLabel })));
const TransferModal = lazy(() => import('./transfer').then((module) => ({ default: module.TransferModal })));

const roles = {
  customer: { title: 'Անձնական էջ', text: 'Դիտեք ձեր առաքումները, ծանուցումները և վճարումները։', icon: LayoutDashboard, headings: ['Ակտիվ առաքումներ', 'Չվճարված', 'Ծանուցումներ'] },
  manufacturer: { title: 'Արտադրողի վահանակ', text: 'Գրանցեք խմբաքանակներ, ստացեք QR պիտակ և հաստատեք ուղարկումը։', icon: Box, headings: ['Գրանցված խմբաքանակներ', 'Պատրաստ են ուղարկման', 'Փոխանցված խմբաքանակներ'] },
  operator: { title: 'Լոգիստիկ օպերատորի էջ', text: 'Սկանավորեք փաթեթը և հաստատեք պահառության փոխանցումը։', icon: QrCode, headings: ['Սպասում են ընդունման', 'Ուղարկելու ենթակա', 'Բաց խնդիրներ'] },
  supervisor: { title: 'Վերահսկողի վահանակ', text: 'Հետևեք ամբողջ շղթային, ստուգեք ստորագրությունները և լուծեք առաքումների խնդիրները։', icon: Activity, headings: ['Ընդհանուր առաքումներ', 'Սպասող ստորագրություններ', 'Բաց խնդիրներ'] },
  warehouse: { title: 'Պահեստի էջ', text: 'Ընդունեք փաթեթները, գրանցեք փաստացի քաշը և պատրաստեք հաջորդ փոխանցումը։', icon: Warehouse, headings: ['Սպասում են ընդունման', 'Պահեստում', 'Բաց խնդիրներ'] },
  customs: { title: 'Մաքսային էջ', text: 'Նախապես ստուգեք փաստաթղթերը, գրանցեք վճարումը և հաստատեք մաքսազերծումը։', icon: ShieldCheck, headings: ['Ստուգման ենթակա', 'Մաքսային կետում', 'Բաց խնդիրներ'] },
  courier: { title: 'Սուրհանդակի էջ', text: 'Ընդունեք տեղական պատվերները և հաստատեք հանձնումը։', icon: Truck, headings: ['Սպասում են ընդունման', 'Սուրհանդակի մոտ', 'Հանձնված'] },
  admin: { title: 'Ադմինիստրատորի վահանակ', text: 'Կառավարեք առաքումները, օգտատերերի իրավունքները և սակագները։', icon: Users, headings: ['Ընդհանուր առաքումներ', 'Սպասող ստորագրություններ', 'Բաց խնդիրներ'] },
};

const terminal = stages.length - 1;
const active = (item) => !item.cancelled && item.stage < terminal;
const problem = (item) => item.issue && !item.issue.resolvedAt;
const list = (items, predicate) => items.filter(predicate).length;
const identityDocuments = { ...documentLabels, identity: 'Ինքնությունը հաստատող փաստաթուղթ' };
const customsChecks = { description: 'Ապրանքի նկարագրություն', value: 'Հայտարարված արժեք', payment: 'Վճարման փաստաթուղթ', origin: 'Ծագման երկիր', recipient: 'Ստացողի տվյալներ' };
const warehouseStock = (item) => item.holder === 'warehouse' && active(item);
const batchStatus = (item) => item.cancelled ? null : item.stage > 0 ? 'transferred' : item.pending ? 'ready' : 'registered';
const shipmentFilters = {
  manufacturer: [
    ['all', 'Բոլոր խմբաքանակները', () => true],
    ['registered', 'Գրանցված', (item) => batchStatus(item) === 'registered'],
    ['ready', 'Պատրաստ է ուղարկման', (item) => batchStatus(item) === 'ready'],
    ['transferred', 'Փոխանցված', (item) => batchStatus(item) === 'transferred'],
  ],
  supervisor: [
    ['all', 'Բոլոր փաթեթները', () => true],
    ['clear', 'Առանց խնդիրների փաթեթներ', (item) => !problem(item)],
    ['issues', 'Խնդիրներով փաթեթներ', problem],
  ],
};

// Shared by every Jelly Radio filter; the colours follow the light/dark theme through CSS variables.
export const filterStyle = {
  chipColor: 'var(--filter-chip)', activeColor: 'var(--filter-active)', textColor: 'var(--filter-text)', activeTextColor: 'var(--filter-active-text)',
  gap: 9, radius: 22, swell: 0.15, barge: 5, shrink: 0.04, jelly: 1.15, bounce: 0.31, stagger: 26, stiffness: 355,
};

function navigation(role) {
  const overview = [['/workspace', 'Ընդհանուր տեսք', LayoutDashboard]];
  if (role === 'customer' || role === 'manufacturer') return [...overview,
    ['/workspace/new', role === 'manufacturer' ? 'Նոր խմբաքանակ' : 'Նոր առաքում', PackagePlus],
    ['/workspace/shipments', role === 'manufacturer' ? 'Իմ խմբաքանակները' : 'Իմ առաքումները', Package],
    ['/workspace/payments', 'Վճարումներ և հաշիվներ', CreditCard],
  ];
  if (role === 'admin') return [...overview, ['/workspace/orders', 'Պատվերների կառավարում', ClipboardList], ['/workspace/admin', 'Օգտատերեր և սակագներ', Users], ['/workspace/reports', 'Հաշվետվություններ', ChartNoAxesCombined]];
  if (role === 'operator') return [...overview, ['/workspace/orders', 'Պատվերների կառավարում', ClipboardList]];
  return overview;
}

export function WorkspaceLayout({ user, path, children }) {
  return <main className="shell workspace-layout">
    <aside className="workspace-sidebar">
      <div className="workspace-identity"><span className="square-icon"><LayoutDashboard size={21} /></span><strong>{t(user.name)}</strong><small>{t(roleLabels[user.role])}</small></div>
      <nav aria-label={t('Աշխատանքային բաժիններ')}>
        {navigation(user.role).map(([to, title, Icon]) => <a key={to} className={path === to ? 'selected' : ''} href={'#' + to}><Icon size={18} /> {t(title)}</a>)}
      </nav>
    </aside>
    <div className="workspace-main">{children}</div>
  </main>;
}

function ShipmentTable({ items, title = 'Առաքումներ', role }) {
  const [query, setQuery] = useState('');
  const options = shipmentFilters[role];
  const [filter, setFilter] = useState(options ? 'all' : '');
  const matchesFilter = options?.find(([value]) => value === filter)?.[2];
  const needle = query.trim().toLocaleLowerCase();
  const filtered = items.filter((item) => {
    const searchable = [item.number, item.batchId, item.product, t(item.product)];
    if (role === 'supervisor' && problem(item)) searchable.push(item.issue.title, t(item.issue.title));
    return searchable.some((value) => value.toLocaleLowerCase().includes(needle)) && (!matchesFilter || matchesFilter(item));
  });
  return <section className="panel table-panel">
    <div className="table-heading"><h2>{t(title)}</h2>
      <div className="table-tools"><label className="search-field"><Search size={17} /><input aria-label={t('Որոնել առաքում')} placeholder={t('Որոնել…')} value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
    </div>
    {options && <div className="queue-tabs">
      <JellyRadio key={getLanguage()} items={options.map(([value, label]) => ({ value, label: t(label) }))} value={filter} onChange={setFilter} ariaLabel={t('Զտել փաթեթները')} {...filterStyle} />
    </div>}
    {filtered.length ? <div className="table-scroll"><table><thead><tr><th>{t('Հետագծման համար')}</th><th>{t('Ապրանք')}</th><th>{t('Կարգավիճակ')}</th><th>{t('Վերջին գրառում')}</th><th><span className="sr-only">{t('Բացել առաքումը')}</span></th></tr></thead>
      <tbody key={filter}>{filtered.map((item, index) => <tr key={item.number} style={{ animationDelay: Math.min(index, 8) * 52 + 'ms' }}>
        <td><a className="table-number" href={'#/shipment/' + item.number}>{item.number}</a><small>{item.batchId}</small></td>
        <td>{t(item.product)}{role === 'supervisor' && problem(item) && <small>{t(item.issue.title)}</small>}</td>
        <td><Pill shipment={item} label={role === 'manufacturer' ? options.find(([value]) => value === batchStatus(item))?.[1] : undefined} /></td>
        <td>{dateLabel(item.events.at(-1)?.time)}</td><td><a className="icon-button" aria-label={t('Բացել {number}', { number: item.number })} href={'#/shipment/' + item.number}><ArrowRight size={18} /></a></td>
      </tr>)}</tbody>
    </table></div> : <Empty>Առաքումներ չեն գտնվել։</Empty>}
  </section>;
}

function metrics(items, role) {
  const issueCount = list(items, problem);
  const receive = list(items, (item) => item.actions.receive);
  const dispatch = list(items, (item) => item.actions.dispatch);
  const delivered = list(items, (item) => item.stage === terminal);
  switch (role) {
    case 'customer': return [list(items, active), list(items, (item) => item.canPay), issueCount];
    case 'manufacturer': return ['registered', 'ready', 'transferred'].map((status) => list(items, (item) => batchStatus(item) === status));
    case 'operator': return [receive, dispatch, issueCount];
    case 'warehouse': return [receive, list(items, warehouseStock), list(items, (item) => warehouseStock(item) && problem(item))];
    case 'customs': return [list(items, (item) => !item.customs?.verified), list(items, (item) => item.holder === 'customs'), issueCount];
    case 'courier': return [receive, list(items, (item) => item.holder === 'courier' && active(item)), delivered];
    default: return [items.length, list(items, (item) => item.pending), issueCount];
  }
}

function roleQueue(items, role, tab) {
  if (tab === 'orders' || ['customer', 'manufacturer', 'admin', 'supervisor', 'customs'].includes(role)) return items;
  if (role === 'warehouse') return items.filter((item) => warehouseStock(item) || item.pending && stages[item.pending.stage].role === 'warehouse');
  if (role === 'courier') return items.filter((item) => item.actions.receive || item.holder === role);
  return items.filter((item) => item.actions.receive || item.actions.dispatch || item.holder === role || problem(item));
}

export function Dashboard({ user, tab }) {
  const { data, error, loading } = useData('/shipments', 8000);
  const role = roles[user.role];
  const values = metrics(data ?? [], user.role);
  const showCreate = ['customer', 'manufacturer'].includes(user.role);
  const title = tab === 'orders' ? 'Պատվերների կառավարում' : tab === 'shipments' ? user.role === 'manufacturer' ? 'Իմ խմբաքանակները' : 'Իմ առաքումները' : role.title;
  const queue = roleQueue(data ?? [], user.role, tab);
  return <>
    <PageIntro eyebrow={upper(roleLabels[user.role])} title={t(title)} description={t(role.text)}>
      {showCreate && <a href="#/workspace/new" className="button primary"><PackagePlus size={17} /> {user.role === 'manufacturer' ? t('Նոր խմբաքանակ') : t('Նոր առաքում')}</a>}
    </PageIntro>
    {loading && <Loading />}
    <ErrorNote>{error}</ErrorNote>
    {data && <>
      {!tab && <div className="metrics">{role.headings.map((label, index) => {
        const Icon = [role.icon, Route, CircleAlert][index];
        return <article className="panel metric" key={label}><span className="square-icon"><Icon size={20} /></span><small>{t(label)}</small><strong>{values[index]}</strong></article>;
      })}</div>}
      {!tab && user.role === 'operator' && data.some((item) => item.number === custodyTracking && item.actions.receive) && <section className="panel workspace-demo">
        <span className="square-icon"><QrCode size={21} /></span><div><h3>{t('Փորձնական փոխանցումը պատրաստ է')}</h3><p>{t('Արտադրողը ստորագրել է {number} խմբաքանակի ուղարկումը։', { number: custodyTracking })}</p></div><ActionLink to={'/shipment/' + custodyTracking + '?receive=1'}>{t('Սկանավորել և ընդունել')}</ActionLink>
      </section>}
      <ShipmentTable items={queue} role={user.role} title={user.role === 'manufacturer' ? 'Խմբաքանակներ' : tab === 'orders' ? 'Բոլոր պատվերները' : 'Առաքումներ'} />
    </>}
  </>;
}

export function NewShipment({ user }) {
  const rates = useData('/rates');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const manufacturer = user.role === 'manufacturer';
  const [paymentAttached, setPaymentAttached] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    for (const [name, value] of data) if (value instanceof File && !value.name) data.delete(name);
    try { const shipment = await api('/shipments', data); navigate('/shipment/' + shipment.number + '?created=1'); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  function input(name, label, type) {
    if (type === 'origin') return <TextField label={t(label)} key={name}><select name={name} required>{rates.data?.map((origin) => <option key={origin.code} value={origin.code}>{t(origin.label)}</option>)}</select></TextField>;
    if (type === 'terms') return <TextField label={t(label)} key={name}><select name={name} required>{Object.entries(paymentTerms).map(([value, term]) => <option value={value} key={value}>{t(term)}</option>)}</select></TextField>;
    if (name === 'description') return <TextField label={t(label)} key={name} className="wide"><textarea name={name} rows={3} maxLength={600} required /></TextField>;
    const minimum = name === 'weight' ? 0.01 : name === 'value' ? 0 : 1;
    return <TextField label={t(label)} key={name} type={type ?? 'text'} name={name} min={type === 'number' ? minimum : undefined} step={type === 'number' ? name === 'quantity' ? 1 : 'any' : undefined} defaultValue={name === 'senderEmail' ? user.email : undefined} required />;
  }
  return <>
    <PageIntro eyebrow={t('ԱՌԱՔՄԱՆ ԳՐԱՆՑՈՒՄ')} title={manufacturer ? t('Նոր խմբաքանակ') : t('Նոր առաքում')} description={t('Լրացրեք տեղեկությունները և կցեք փաստաթղթերը՝ հետագծման համար ու QR պիտակ ստանալու համար։')} />
    <form onSubmit={submit} className="panel standard-form shipment-form">
      {shipmentFields.map((group) => <fieldset key={group.label}><legend>{t(group.label)}</legend><div className="form-grid">{group.fields.map(([name, label, type]) => input(name, label, type))}</div></fieldset>)}
      <fieldset><legend>{t('Առաքման փաստաթղթեր')}</legend><div className="form-grid">{Object.entries(documentLabels).map(([name, label]) => <FileField key={name} name={name} label={t(label)}
        required={name === 'invoice' || name === 'waybill' || manufacturer && name === 'paymentProof'}
        onFileChange={manufacturer && name === 'paymentProof' ? (file) => {
          setPaymentAttached(Boolean(file?.size));
          setPaymentConfirmed(false);
        } : undefined} />)}</div></fieldset>
      {manufacturer && <label className="check-line"><input name="paymentConfirmed" type="checkbox" value="true" checked={paymentConfirmed}
        disabled={!paymentAttached} onChange={(event) => setPaymentConfirmed(event.target.checked)} required /> {t('Հաստատում եմ, որ առաքման վճարումը կատարված է։')}</label>}
      {manufacturer && <p className="form-hint">{t('Խմբաքանակը գրանցելու համար կցեք վճարման փաստաթուղթը և հաստատեք վճարումը։')}</p>}
      <ErrorNote>{error || rates.error || (rates.data?.length === 0 ? 'Այս պահին ակտիվ սակագին չկա։' : '')}</ErrorNote><button className="button primary" type="submit" disabled={busy || !rates.data?.length || manufacturer && !paymentConfirmed}><PackagePlus size={18} /> {busy ? t('Գրանցվում է…') : t('Գրանցել առաքումը')}</button>
    </form>
  </>;
}

const html = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function invoice(item) {
  return download(`<!doctype html><html lang="${getLanguage()}"><meta charset="utf-8"><title>${html(t('Հաշիվ {number}', { number: item.number }))}</title><style>body{font:16px Arial,sans-serif;margin:60px;color:#12362b}td{padding:12px 22px 12px 0}small{color:#566}</style><h1>TraceAM</h1><h2>${html(item.paidAt ? t('Վճարման անդորրագիր') : t('Առաքման հաշիվ'))}</h2><table>${[
    ['Հետագծման համար', item.number], ['Ստացող', item.data.recipientName], ['Ապրանք', t(item.product)], ['Գումար', dram(item.amount)], ['Ստեղծման ամսաթիվ', dateLabel(item.createdAt)], ['Վճարման ամսաթիվ', dateLabel(item.paidAt)],
  ].map(([label, value]) => `<tr><th align="left">${html(t(label))}</th><td>${html(value)}</td></tr>`).join('')}</table><small>${html(t('Ուսումնական հարթակի փաստաթուղթ'))}</small></html>`, item.number + '-invoice.html');
}

export function Payments() {
  const result = useData('/shipments');
  const [selected, setSelected] = useState(null);
  return <>
    <PageIntro eyebrow={t('ՀԱՇԻՎՆԵՐ')} title={t('Վճարումներ և հաշիվներ')} description={t('Դիտեք առաքումների արժեքը և ներբեռնեք հաշիվներն ու անդորրագրերը։')} />
    <ErrorNote>{result.error}</ErrorNote>
    {result.loading && <Loading />}
    {result.data && <section className="panel table-panel">
      {result.data.length ? <div className="table-scroll"><table>
        <thead><tr><th>{t('Առաքում')}</th><th>{t('Գումար')}</th><th>{t('Կարգավիճակ')}</th><th>{t('Գործողություններ')}</th></tr></thead>
        <tbody>{result.data.map((item) => <tr key={item.number}><td><a href={'#/shipment/' + item.number}>{item.number}</a></td><td>{dram(item.amount)}</td>
          <td>{item.cancelled ? t('Չեղարկված է') : item.paidAt ? t('Վճարված է') : t('Սպասում է վճարման')}</td><td><div className="inline-actions">
            <button className="button outline" type="button" onClick={() => invoice(item)}><Download size={15} /> {t('Հաշիվ')}</button>
            {item.canPay && <button className="button primary" type="button" onClick={() => setSelected(item)}>{t('Վճարել')}</button>}
          </div></td></tr>)}</tbody>
      </table></div> : <Empty>Հաշիվներ դեռ չկան։</Empty>}
    </section>}
    {selected && <ConfirmAction title={t('Փորձնական վճարում')} text={t('Գրանցել {amount} վճարում առաքման համար։', { amount: dram(selected.amount) })} button={t('Հաստատել վճարումը')} close={() => setSelected(null)} callback={async () => { await api('/shipments/' + selected.number + '/pay', {}); result.refresh(); setSelected(null); }} />}
  </>;
}

function ConfirmAction({ title, text, button, close, callback }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <Modal title={title} close={busy ? () => {} : close}><p>{text}</p><ErrorNote>{error}</ErrorNote>
    <button type="button" className="button primary" disabled={busy} onClick={async () => {
      setBusy(true);
      try { await callback(); } catch (failure) { setError(failure.message); setBusy(false); }
    }}>{button}</button>
  </Modal>;
}

function waitingForSignature(role) {
  // Armenian needs the genitive "-ի" glued to the role, the other languages take it as a plain value.
  return t('Առաջին ստորագրությունը գրանցված է։ Սպասում է {role}ի ստորագրությանը։', { role: t(roleLabels[role]).toLocaleLowerCase(locale()) });
}

export function ShipmentDetail({ user, number, query }) {
  const result = useData('/shipments/' + encodeURIComponent(number));
  const [modal, setModal] = useState(query.get('receive') ? 'receive' : '');
  const [notice, setNotice] = useState(query.get('created') ? 'Առաքումը գրանցված է։ Հետագծման համարն ու QR պիտակը պատրաստ են։' : '');
  const shipment = result.data;
  const openIssue = shipment && problem(shipment);
  const canReportIssue = ['operator', 'admin', 'supervisor', 'customs', 'courier', 'warehouse'].includes(user.role)
    && (user.role !== 'customs' || shipment?.needsCustomsClearance);
  function update(data, message) { result.update(data); setNotice(message); setModal(''); }
  async function post(action, body, message) { update(await api('/shipments/' + number + '/' + action, body), message); }
  return <main className="shell page">
    <a href="#/workspace" className="text-link back-link"><ArrowLeft size={17} /> {t('Աշխատանքային էջ')}</a>
    {result.loading && <Loading />}
    <ErrorNote>{result.error}</ErrorNote>
    {shipment && <>
      <PageIntro eyebrow={upper('ԱՌԱՔՈՒՄ') + ' · ' + shipment.number} title={t(shipment.product)} description={t(shipment.description)}><Pill shipment={shipment} /></PageIntro>
      {notice && <p className="signature-result" role="status"><ShieldCheck size={18} /> {t(notice)}</p>}
      <IssueBanner issue={shipment.issue} />
      {openIssue && user.role !== 'supervisor' && <p className="form-hint">{t('Խնդրի լուծումը հաստատում է վերահսկողը։')}</p>}
      <section className="panel workspace-demo detail-actions">
        <span className="square-icon"><QrCode size={22} /></span>
        <div><h3>{t('Փաթեթի պիտակ և փոխանցում')}</h3><p>{shipment.pending ? waitingForSignature(stages[shipment.pending.stage].role) : 'Batch ID · ' + shipment.batchId}</p></div>
        <div className="inline-actions">
          <button className="button outline" type="button" onClick={() => setModal('qr')}><QrCode size={17} /> {t('QR պիտակ')}</button>
          {shipment.actions.dispatch && <button className="button primary" type="button" onClick={() => setModal('dispatch')}>{t('Սկանավորել և ուղարկել')} <ArrowRight size={17} /></button>}
          {shipment.actions.receive && <button className="button primary" type="button" onClick={() => setModal('receive')}>{t('Սկանավորել և ընդունել')} <ArrowRight size={17} /></button>}
        </div>
      </section>
      <div className="detail-columns">
        <section className="panel detail-panel">
          <h2><Package size={21} /> {t('Փաթեթի տվյալներ')}</h2>
          <dl className="detail-grid">{[
            ['Հետագծման համար', <>{shipment.number}<CopyButton value={shipment.number} /></>], ['Խմբաքանակ', shipment.batchId], ['Քանակ', t('{count} հատ', { count: shipment.quantity })],
            ['Քաշ և չափեր', t('{weight} կգ', { weight: shipment.weight }) + ' · ' + t('{size} սմ', { size: [shipment.length, shipment.width, shipment.height].join(' × ') })],
            ['Ծագման երկիր', t(supportedOrigins.find((option) => option.code === shipment.originCode)?.label)], ['Հայտարարված արժեք', dram(shipment.data.value)],
            ['Ուղարկող', shipment.data.senderName], ['Ուղարկողի հասցե', t(shipment.data.senderAddress)],
            ['Ուղարկողի հեռախոս', shipment.data.senderPhone], ['Ուղարկողի էլ․ հասցե', shipment.data.senderEmail],
            ['Ստացող', t(shipment.data.recipientName)], ['Առաքման հասցե', t(shipment.data.recipientAddress)],
            ['Ստացողի հեռախոս', shipment.data.recipientPhone], ['Ստացողի էլ․ հասցե', shipment.data.recipientEmail],
            ['Փաստացի քաշ', shipment.measuredWeight ? t('{weight} կգ', { weight: shipment.measuredWeight }) : t('Դեռ չի գրանցվել')],
            ['Վճարման պայմաններ', t(paymentTerms[shipment.data.terms])],
          ].map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
          <ActionLink to={'/tracking?number=' + shipment.number}>{t('Դիտել հետագծման քարտեզը')}</ActionLink>
        </section>
        <div className="detail-right">
          <section className="panel detail-panel"><h2><FileText size={21} /> {t('Փաստաթղթեր')}</h2>
            <ul className="doc-list">{Object.entries(shipment.docs).map(([kind, doc]) => <li key={kind}><a href={'/api/shipments/' + shipment.number + '/documents/' + kind}><FileText size={16} /><span>{t(identityDocuments[kind])}<small>{doc.name}</small></span><Download size={16} /></a></li>)}</ul>
            {shipment.canUpload && shipment.stage < 7 && !shipment.pending && !shipment.cancelled && <button className="button outline" type="button" onClick={() => setModal('documents')}>{t('Կցել փաստաթուղթ')}</button>}
          </section>
          <section className="panel detail-panel"><h2><CreditCard size={21} /> {t('Վճարում')}</h2>
            <p><strong>{dram(shipment.amount)}</strong> · {shipment.paidAt ? t('Վճարված է') : t('Սպասում է վճարման')}</p>
            <div className="inline-actions"><button className="button outline" type="button" onClick={() => invoice(shipment)}><Download size={16} /> {t('Ներբեռնել հաշիվը')}</button>
              {shipment.canPay && <button className="button primary" type="button" onClick={() => setModal('pay')}>{t('Վճարել')}</button>}
            </div>
          </section>
          <Passport shipment={shipment} />
        </div>
      </div>
      {!shipment.cancelled && <div className="inline-actions detail-controls">
        {shipment.canCancel && <button className="button outline danger" type="button" onClick={() => setModal('cancel')}>{t('Չեղարկել առաքումը')}</button>}
        {shipment.canWithdraw && <button className="button outline danger" type="button" onClick={() => setModal('withdraw')}>{t('Հետ կանչել փոխանցումը')}</button>}
        {user.role === 'warehouse' && shipment.holder === 'warehouse' && !shipment.pending && <button className="button outline" type="button" onClick={() => setModal('weigh')}>{t('Գրանցել փաստացի քաշը')}</button>}
        {user.role === 'customs' && shipment.needsCustomsClearance && !openIssue && <button className="button primary" type="button" onClick={() => setModal('customs')}><FileCheck2 size={17} /> {shipment.customs?.verified ? t('Դիտել / թարմացնել մաքսային ստուգումը') : t('Ստուգել մաքսային փաստաթղթերը')}</button>}
        {openIssue && user.role === 'supervisor' && <button className="button outline" type="button" onClick={() => setModal('resolve')}><CircleAlert size={17} /> {t('Նշել որպես լուծված')}</button>}
        {!openIssue && canReportIssue && <button className="button outline" type="button" onClick={() => setModal('issue')}><CircleAlert size={17} /> {t('Գրանցել խնդիր')}</button>}
      </div>}
      <Suspense fallback={<Loading />}>
        {modal === 'qr' && <QrLabel shipment={shipment} close={() => setModal('')} />}
        {['dispatch', 'receive'].includes(modal) && shipment.actions[modal] && <TransferModal shipment={shipment} mode={modal} user={user} close={() => setModal('')} onUpdate={update} />}
      </Suspense>
      {modal === 'pay' && <ConfirmAction title={t('Փորձնական վճարում')} text={t('Գրանցել {amount} վճարում առաքման համար։', { amount: dram(shipment.amount) })} button={t('Հաստատել վճարումը')} close={() => setModal('')} callback={() => post('pay', {}, 'Վճարումը գրանցված է։')} />}
      {modal === 'cancel' && <ConfirmAction title={t('Չեղարկել առաքումը')} text={t('Գրանցված առաքումը կդառնա չեղարկված։')} button={t('Հաստատել չեղարկումը')} close={() => setModal('')} callback={() => post('cancel', {}, 'Առաքումը չեղարկվել է։')} />}
      {modal === 'withdraw' && <ConfirmAction title={t('Հետ կանչել փոխանցումը')} text={t('Փաթեթը կմնա ընթացիկ փուլում։ Նոր փոխանցման համար անհրաժեշտ կլինի կրկին ստորագրել։')} button={t('Հետ կանչել')} close={() => setModal('')} callback={() => post('withdraw', {}, 'Սպասող փոխանցումը հետ կանչվեց։')} />}
      {modal === 'resolve' && <ConfirmAction title={t('Լուծել խնդիրը')} text={t('Հաստատեք, եթե նշված պատճառը վերացվել է և փաթեթը կարող է շարունակել ճանապարհը։')} button={t('Նշել որպես լուծված')} close={() => setModal('')} callback={() => post('resolve', {}, 'Խնդիրը նշվեց որպես լուծված։')} />}
      {['documents', 'weigh', 'customs', 'issue'].includes(modal) && <DetailForm kind={modal} shipment={shipment} close={() => setModal('')} post={post} />}
    </>}
  </main>;
}

function DetailForm({ kind, shipment, close, post }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = { documents: 'Կցել փաստաթուղթ', weigh: 'Գրանցել փաստացի քաշը', customs: 'Մաքսային ստուգում', issue: 'Գրանցել առաքման խնդիր' }[kind];
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try {
      if (kind === 'documents') {
        const data = new FormData();
        const file = form.get('file');
        if (file?.name) data.set(form.get('kind'), file);
        await post(kind, data, 'Փաստաթուղթը կցված է։');
      } else if (kind === 'customs') {
        await post(kind, { checks: form.getAll('checks'), fee: form.get('fee'), paid: form.has('paid') }, 'Մաքսային ստուգումը պահպանված է։');
      } else {
        await post(kind, Object.fromEntries(form), kind === 'weigh' ? 'Փաստացի քաշը գրանցված է։' : 'Խնդիրը գրանցված է և սպասում է վերահսկողի լուծմանը։');
      }
    } catch (failure) { setError(failure.message); setBusy(false); }
  }
  return <Modal title={t(title)} close={busy ? () => {} : close}>
    <form className="standard-form modal-form" onSubmit={submit}>
      {kind === 'documents' && <>
        <TextField label={t('Փաստաթղթի տեսակ')}><select name="kind">{Object.entries(identityDocuments).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></TextField>
        <FileField name="file" label={t('Ընտրել ֆայլը')} required />
      </>}
      {kind === 'weigh' && <TextField label={t('Փաստացի քաշ (կգ)')} name="weight" type="number" min=".01" max="1000" step="any" defaultValue={shipment.measuredWeight || shipment.weight} required />}
      {kind === 'customs' && <>
        <div className="check-list">{Object.entries(customsChecks).map(([key, label]) => <label key={key}><input name="checks" type="checkbox" value={key} defaultChecked={shipment.customs?.verified} required /> {t(label)}</label>)}</div>
        <TextField label={t('Մաքսային վճար (֏)')} name="fee" type="number" min="0" step="any" defaultValue={shipment.customs?.fee ?? 0} required />
        <label className="check-line"><input type="checkbox" name="paid" defaultChecked={shipment.customs?.paid} /> {t('Վճարումը ստացվել է')}</label>
      </>}
      {kind === 'issue' && <>
        <TextField label={t('Խնդրի անվանում')} name="title" maxLength={300} required />
        <TextField label={t('Խնդրի պատճառը')}><textarea name="cause" rows={3} maxLength={600} required /></TextField>
        <TextField label={t('Լուծում կամ հաջորդ քայլ')}><textarea name="next" rows={3} maxLength={600} required /></TextField>
      </>}
      <ErrorNote>{error}</ErrorNote><button className="button primary" type="submit" disabled={busy}>{t('Պահպանել')} <ArrowRight size={17} /></button>
    </form>
  </Modal>;
}

export function allowedWorkspace(role, path) {
  return navigation(role).some(([to]) => to === path);
}
