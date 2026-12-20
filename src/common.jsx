import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowRight, Box, Check, Clipboard, CloudUpload, Layers3, LoaderCircle, X } from 'lucide-react';
import { stages } from '../shared/domain';
import { getLanguage, locale, t } from './i18n';

export function navigate(path) { window.location.hash = path; }

export function useRoute() {
  const read = () => window.location.hash.slice(1) || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    function changed() { setRoute(read()); }
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  return route;
}

export async function api(path, body) {
  const multipart = body instanceof FormData;
  const options = body === undefined ? {} : {
    method: 'POST', body: multipart ? body : JSON.stringify(body),
    headers: multipart ? {} : { 'Content-Type': 'application/json' },
  };
  let response;
  try { response = await fetch('/api' + path, options); }
  catch { throw new Error('Չհաջողվեց միանալ սերվերին։ Փորձեք կրկին։'); }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(result?.error ?? 'Չհաջողվեց կատարել գործողությունը։'), { status: response.status });
  return result;
}

export function useData(path, poll = 0) {
  const [result, set] = useState({ data: null, error: '', loading: Boolean(path) });
  const [version, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    function fetchData() {
      api(path).then((data) => {
        if (active) set({ data, error: '', loading: false });
      }).catch((error) => {
        if (active) set({ data: null, error: error.message, status: error.status, loading: false });
      });
    }
    set({ data: null, error: '', loading: Boolean(path) });
    if (!path) return;
    fetchData();
    const timer = poll && window.setInterval(() => { if (!document.hidden) fetchData(); }, poll);
    return () => { active = false; if (timer) window.clearInterval(timer); };
  }, [path, poll, version]);
  return { ...result, refresh: () => refresh((number) => number + 1), update: (data) => set({ data, error: '', loading: false }) };
}

export function Brand() {
  return <a className="brand" href="#/" aria-label={t('TraceAM — Գլխավոր էջ')}>
    <span className="brand-icon"><Layers3 size={23} strokeWidth={2.3} /></span>
    <span>Trace<span>AM</span><small>LOGISTICS</small></span>
  </a>;
}

export function Pill({ shipment, label }) {
  const status = shipment.cancelled ? 'Չեղարկված է' : shipment.issue && !shipment.issue.resolvedAt ? 'Պահանջում է ուշադրություն' : label ?? stages[shipment.stage].status;
  return <span className={'status-pill' + (shipment.cancelled ? ' muted' : shipment.issue && !shipment.issue.resolvedAt ? ' warning' : shipment.stage === 0 ? ' info' : '')}><i />{t(status)}</span>;
}

// Messages stay in Armenian (the server speaks Armenian too) and are translated when shown,
// so a message already on screen follows a language switch.
export function ErrorNote({ children }) { return children && <p className="error-note" role="alert">{t(children)}</p>; }
export function Empty({ children }) { return <div className="empty"><Box size={28} /><p>{t(children)}</p></div>; }
export function Loading() { return <div className="empty" aria-live="polite"><LoaderCircle size={24} className="spin" /> {t('Բեռնվում է…')}</div>; }
const armenianMonths = ['հնվ.', 'փտր.', 'մրտ.', 'ապր.', 'մյս.', 'հնս.', 'հլս.', 'օգս.', 'սեպ.', 'հոկ.', 'նոյ.', 'դեկ.'];
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yerevan', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const foreignFormats = {};
export function dateLabel(date) {
  if (!date) return '—';
  if (getLanguage() !== 'hy') {
    foreignFormats[locale()] ??= new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Yerevan', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return foreignFormats[locale()].format(new Date(date));
  }
  const fields = Object.fromEntries(timeFormat.formatToParts(new Date(date)).map(({ type, value }) => [type, value]));
  return Number(fields.day) + ' ' + armenianMonths[Number(fields.month) - 1] + ', ' + fields.hour + ':' + fields.minute;
}
export function dram(value) { return new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(value) + ' ֏'; }

export function TextField({ label, children, className, ...props }) {
  return <label className={'field ' + (className || '')}><span>{label}</span>{children ?? <input {...props} />}</label>;
}

export function FileField({ name, label, required, onFileChange }) {
  const [file, setFile] = useState('');
  return <label className="file-field">
    <CloudUpload size={19} /><span>{label}{required && ' *'}<small>{file || t('PDF, JPG, PNG կամ TXT · մինչև 3 ՄԲ')}</small></span>
    <input name={name} type="file" required={required} accept=".pdf,.jpg,.jpeg,.png,.txt" aria-label={label} onChange={(event) => {
      const selected = event.target.files[0];
      setFile(selected?.name || '');
      onFileChange?.(selected);
    }} />
  </label>;
}

export function Modal({ title, children, close }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog className="modal" ref={ref} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === ref.current) close(); }}>
    <div className="modal-head"><h2>{title}</h2><button className="icon-button" type="button" aria-label={t('Փակել')} onClick={close}><X size={19} /></button></div>
    {children}
  </dialog>;
}

export function CopyButton({ value, label = t('Պատճենել') }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className="icon-button" title={label} aria-label={copied ? t('Պատճենված է') : label} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1500); }
    catch { setCopied(false); }
  }}>{copied ? <Check size={16} /> : <Clipboard size={16} />}</button>;
}

export function download(content, name, type = 'text/html;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function PageIntro({ eyebrow, title, description, children }) {
  return <div className="page-intro"><div>
    {eyebrow && <div className="eyebrow"><span />{eyebrow}</div>}
    <h1>{title}</h1>
    {description && <p>{description}</p>}
  </div>{children}</div>;
}

export function ActionLink({ to, children, arrow = 'right' }) {
  return <a className="text-link" href={'#' + to}>{children}{arrow === 'down' ? <ArrowDownRight size={16} /> : <ArrowRight size={16} />}</a>;
}
