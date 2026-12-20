import { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, Box, Calculator, Check, ChevronDown, CircleHelp, Clock3, Mail, Package, Plane, QrCode, Route, ShieldCheck, Truck, UserRound } from 'lucide-react';
import { custodyTracking, demoEmail, roleLabels, sampleTracking } from '../shared/domain';
import { ActionLink, api, dram, ErrorNote, Loading, navigate, PageIntro, TextField, useData } from './common';
import { t } from './i18n';
import { useTheme } from './theme';
import { TrackingForm } from './tracking';
import KeyReveal from './ui/KeyReveal';
import Waves from './preloader/Waves';
import heroImage from '../assets/cargo-hero.webp';
// Photo by Jairph on Unsplash (Unsplash License): https://unsplash.com/photos/P-w61wkh-PQ
import truckImage from '../assets/volvo-truck.webp';

const services = [
  { title: 'Հետևել առաքմանը', detail: 'Տեսեք փաթեթի ընթացիկ վայրը', to: '/tracking', icon: Route },
  { title: 'Հաշվարկել արժեքը', detail: 'Համեմատեք գինն ու ժամկետը', to: '/quote', icon: Calculator },
  { title: 'Նոր առաքում', detail: 'Գրանցեք փաթեթ և ստացեք համար', to: '/workspace/new', icon: Package },
  { title: 'Մաքսային ուղեցույց', detail: 'Պատրաստեք անհրաժեշտ փաստաթղթերը', to: '/services?section=customs', icon: ShieldCheck },
];

export function Home({ user, language }) {
  const sampleUrl = '/tracking?number=' + sampleTracking;
  return <main>
    <section className="hero" style={{ '--hero-image': 'url(' + heroImage + ')' }}>
      <div className="hero-photo" />
      <div className="banner-lines" aria-hidden="true">
        <Waves spacing={16} rotation={61} amplitude={29} scale={1.3} speed={0.56} twist={0.94} lineWidth={1.2} opacity={0.23} intro={false} lineColor="#84deba" accentColor="#d5ff7e" dpr={1} />
      </div>
      <div className="shell hero-inner">
        <div className="hero-copy" key={language}>
          <div className="eyebrow hero-eyebrow"><span /> {t('ՄԻՋԱԶԳԱՅԻՆ ԼՈԳԻՍՏԻԿԱ')}</div>
          <h1>{t('Ձեր առաքումը՝')} <em>{t('միշտ տեսադաշտում')}</em></h1>
          <p>{t('Հետևեք փաթեթի ճանապարհին՝ արտադրողից մինչև ձեր դուռը։ Դիտեք յուրաքանչյուր հաստատված փոխանցում։')}</p>
          <TrackingForm className="hero-form" />
          <a className="sample-link" href={'#' + sampleUrl}><Box size={15} /> {t('Փորձնական առաքում')} <span>{sampleTracking}</span><ArrowDownRight size={15} /></a>
        </div>
        <a className="hero-shipment" href={'#' + sampleUrl}>
          <div className="hero-shipment-top"><span className="air-icon"><Plane size={20} /></span>
            <div><small>{t('ՓՈՐՁՆԱԿԱՆ ԱՌԱՔՈՒՄ')}</small><strong>{sampleTracking}</strong></div>
          </div>
          <div className="hero-mini-route">
            <div><small>DE</small><span>{t('Գերմանիա')}</span></div>
            <div className="mini-line"><i /><span /><Plane size={15} /><span /><i /></div>
            <div><small>AM</small><span>{t('Հայաստան')}</span></div>
          </div>
        </a>
      </div>
    </section>
    <section className="quick-section">
      <div className="shell quick-grid">
        {services.map(({ title, detail, to, icon: Icon }) => <a className="quick-card" href={'#' + (to === '/workspace/new' && !user ? '/login?next=' + encodeURIComponent(to) : to)} key={title}>
          <span className="quick-icon"><Icon size={23} strokeWidth={1.75} /></span>
          <span><strong>{t(title)}</strong><small>{t(detail)}</small></span>
          <ArrowRight className="quick-arrow" size={16} />
        </a>)}
      </div>
    </section>
    <section className="shell homepage-news">
      <div className="section-heading"><div><div className="eyebrow"><span /> {t('ՆՈՐՈՒԹՅՈՒՆՆԵՐ ԵՎ ՈՒՂԵՑՈՒՅՑ')}</div><h2>{t('Պատրաստվեք առաքմանը')}</h2></div></div>
      <div className="news-grid">
        <article className="panel"><span className="square-icon"><ShieldCheck size={22} /></span><h3>{t('Փաստաթղթերի նախնական ստուգում')}</h3><p>{t('Առևտրային հաշիվ-ապրանքագիրն ու բեռնագիրը կարելի է կցել մինչև բեռի ժամանումը։')}</p><ActionLink to="/services?section=customs">{t('Մաքսային փաստաթղթեր')}</ActionLink></article>
        <article className="panel"><span className="square-icon"><QrCode size={22} /></span><h3>{t('Փաթեթի փոխանցման հաստատում')}</h3><p>{t('Փորձնական խմբաքանակում կարող եք դիտել QR սկանավորմամբ և երկու ստորագրությամբ գրանցված փոխանցումները։')}</p><ActionLink to={'/tracking?number=' + custodyTracking}>{t('Դիտել խմբաքանակը')}</ActionLink></article>
      </div>
    </section>
  </main>;
}

export function ServicesPage({ section }) {
  return <main className="shell page">
    <PageIntro eyebrow={t('ԾԱՌԱՅՈՒԹՅՈՒՆՆԵՐ')} title={t('Միջազգային առաքում՝ դեպի Հայաստան')} description={t('Գրանցեք փաթեթ, պատրաստեք փաստաթղթերը և հետևեք բեռի շարժին մինչև Երևան։')} />
    <div className="news-grid services-grid">
      {[
        [Plane, 'Միջազգային փոխադրում', 'Փաթեթն անցնում է սկզբնական ընդունման կենտրոնով, եվրոպական հանգույցով և տարածաշրջանային կենտրոնով, այնուհետև ուղարկվում է Երևան։', '/quote', 'Հաշվարկել արժեքը'],
        [QrCode, 'Սկանավորում և փոխանցում', 'Յուրաքանչյուր խմբաքանակ ունի QR կոդ։ Ուղարկողն ու ընդունողը թվային ստորագրություններով հաստատում են պահառության փոխանցումը։', '/tracking?number=' + custodyTracking, 'Դիտել փորձնական խմբաքանակը'],
        [Truck, 'Տեղական առաքում', 'Մաքսազերծումից հետո փաթեթը հասնում է տեղական կենտրոն, փոխանցվում սուրհանդակին և հանձնվում ստացողին։', '/tracking', 'Հետևել փաթեթին'],
      ].map(([Icon, title, text, to, action]) => <article className="panel" key={title}><span className="square-icon"><Icon size={22} /></span><h3>{t(title)}</h3><p>{t(text)}</p><ActionLink to={to}>{t(action)}</ActionLink></article>)}
    </div>
    <section className="panel help-panel">
      <h2><CircleHelp size={22} /> {t('Առաքման ուղեցույց')}</h2>
      <details open={section === 'customs'}><summary>{t('Ի՞նչ փաստաթղթեր են անհրաժեշտ մաքսազերծման համար')}</summary><p>{t('Կցեք առևտրային հաշիվ-ապրանքագիրը և բեռնագիրը։ Ըստ ապրանքի՝ կարող են պահանջվել նաև ծագման հավաստագիր, թույլտվություն և վճարումը հաստատող փաստաթուղթ։ Մաքսային մասնագետը կարող է խնդրել հաստատել ստացողի ինքնությունը կամ ճշտել հասցեն։')}</p></details>
      <details><summary>{t('Ինչո՞ւ է փաթեթի կարգավիճակը պահանջում ուշադրություն')}</summary><p>{t('Հետագծման էջի ծանուցման մեջ կտեսնեք խնդրի պատճառը և հաջորդ քայլը։ Պահանջվող փաստաթուղթը կարող եք կցել առաքման անձնական էջում։')}</p></details>
      <details><summary>{t('Որտե՞ղ է նշված հետագծման համարը')}</summary><p>{t('Համարը երևում է առաքումը գրանցելուց հետո և պահպանվում է «Իմ առաքումները» բաժնում։ Կարող եք որոնել նաև խմբաքանակի համարով։')}</p></details>
    </section>
  </main>;
}

export function QuotePage() {
  const rates = useData('/rates');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    setResult(null);
    try { setResult(await api('/quote', Object.fromEntries(new FormData(event.currentTarget)))); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <main className="shell page">
    <PageIntro eyebrow={t('ՍԱԿԱԳՆԵՐ')} title={t('Հաշվարկել առաքման արժեքը')} description={t('Լրացրեք փաթեթի տվյալները՝ դեպի Երևան առաքման արժեքն ու ժամկետը գնահատելու համար։')} />
    <div className="form-layout">
      <form className="panel standard-form" onSubmit={submit}>
        <h2><Calculator size={22} /> {t('Փաթեթի տվյալներ')}</h2>
        <div className="form-grid">
          <TextField label={t('Մեկնման երկիր')}><select name="origin" required>{rates.data?.map((rate) => <option value={rate.code} key={rate.code}>{t(rate.label)}</option>)}</select></TextField>
          <TextField label={t('Նպատակակետ')} value={t('Երևան, Հայաստան')} readOnly />
          <TextField label={t('Քաշ (կգ)')} name="weight" type="number" min=".01" max="1000" step="any" placeholder={t('Օր.՝ 4.5')} required />
          <TextField label={t('Երկարություն (սմ)')} name="length" type="number" min="1" max="1000" step="any" placeholder={t('Օր.՝ 38')} required />
          <TextField label={t('Լայնություն (սմ)')} name="width" type="number" min="1" max="1000" step="any" placeholder={t('Օր.՝ 30')} required />
          <TextField label={t('Բարձրություն (սմ)')} name="height" type="number" min="1" max="1000" step="any" placeholder={t('Օր.՝ 24')} required />
        </div>
        <ErrorNote>{rates.error || error || (rates.data?.length === 0 ? 'Այս պահին ակտիվ սակագին չկա։' : '')}</ErrorNote>
        <button className="button primary" disabled={busy || !rates.data?.length}>{t('Հաշվարկել')} <ArrowRight size={18} /></button>
      </form>
      <section className="panel quote-result"><h2><Clock3 size={22} /> {t('Առաքման տարբերակներ')}</h2>
        {result ? <>{result.map((rate) => <div className="rate-option" key={rate.name}><div><strong>{t(rate.name)}</strong><small>{t(rate.time)} · {t('{weight} կգ հաշվարկային քաշ', { weight: rate.billable })}</small></div><strong>{dram(rate.price)}</strong></div>)}
          <p>{t('Գինը մոտավոր է։ Մաքսային վճարները հաշվարկվում են առանձին։')}</p><ActionLink to="/workspace/new">{t('Գրանցել առաքում')}</ActionLink>
        </> : <p>{t('Արժեքն ու ժամկետը կտեսնեք հաշվարկից հետո։')}</p>}
      </section>
    </div>
  </main>;
}

export function LoginPage({ register, next, onLogin }) {
  const dark = useTheme() === 'dark';
  const [demoRequested, requestDemo] = useState(false);
  const [expanded, expand] = useState(false);
  const demoData = useData(demoRequested ? '/demo' : null);
  const [chosen, choose] = useState(null);
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [editing, edit] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const picker = useRef();
  useEffect(() => {
    if (!expanded) return;
    const outside = (event) => { if (!picker.current?.contains(event.target)) expand(false); };
    const escape = (event) => { if (event.key === 'Escape') expand(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [expanded]);
  function selectDemo(role) {
    setCredentials({ email: demoEmail(role), password: demoData.data.password });
    choose(role);
    expand(false);
    edit(false);
    setError('');
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api(register ? '/register' : '/login', Object.fromEntries(new FormData(event.currentTarget)));
      setDone(true);
      window.setTimeout(() => {
        onLogin(response);
        navigate(/^\/(?!\/)/.test(next || '') ? next : '/workspace');
      }, 410);
    } catch (failure) { setError(failure.message); setBusy(false); }
  }
  const chosenLabel = chosen && credentials.email === demoEmail(chosen) ? t(roleLabels[chosen]) : '';
  return <main className="auth-area">
    <div className="auth-page shell">
      <div className="auth-story">
        <div className="auth-image" style={{ backgroundImage: 'url(' + truckImage + ')' }} />
        <div className="login-lines" aria-hidden="true">
          <Waves spacing={12} rotation={62} amplitude={29} scale={1.2} speed={0.74} opacity={0.33} twist={0.9} intro={false} lineColor="#8adab4" accentColor="#d4f76d" dpr={1} />
        </div>
        <div className="auth-story-copy"><span className="air-icon"><Truck size={24} /></span><h1>{t('Ձեր առաքումները՝ մեկ տեղում')}</h1><p>{t('Գրանցեք փաթեթներ, դիտեք երթուղիները և կառավարեք փաստաթղթերը։')}</p></div>
      </div>
      <form className="panel standard-form auth-form" onSubmit={submit}>
        <a className="text-link auth-back" href="#/"><ArrowLeft size={16} /> {t('Գլխավոր էջ')}</a>
        <h2>{register ? t('Ստեղծել հաշիվ') : t('Մուտք գործել')}</h2>
        {register && <label className="field"><span>{t('Անուն և ազգանուն')}</span>
          <div className="mail-field"><UserRound size={19} /><input name="name" autoComplete="name" placeholder={t('Անի Սարգսյան')} required /></div>
        </label>}
        <label className="field"><span>{t('Էլ․ հասցե')}</span>
          <div className="mail-field"><Mail size={19} /><input type="email" name="email" autoComplete="email" placeholder="name@example.com" value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} required /></div>
        </label>
        <div className="field"><label htmlFor="auth-password">{t('Գաղտնաբառ')}</label>
          <div className="reveal-field" data-blank={!credentials.password || editing}>
            <input id="auth-password" type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} placeholder={t('Գաղտնաբառ')}
              value={credentials.password} onFocus={() => edit(true)} onBlur={() => edit(false)} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} required />
            <KeyReveal value={credentials.password} label={t('Գաղտնաբառ')} revealLabel={t('Ցույց տալ գաղտնաբառը')} hideLabel={t('Թաքցնել գաղտնաբառը')} hiddenLabel={t('Գաղտնաբառը թաքցված է')}
              mode="toggle" hideAfter={2540} prefix={0} suffix={0} width="100%" radius={11} stagger={54} copyable={false}
              background="transparent" color={dark ? '#f0f9ee' : '#203d31'} accent={dark ? '#d4f76d' : '#147b57'} />
          </div>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <button className="button primary submit-form" type="submit" disabled={busy} aria-label={done ? t('Մուտքը հաստատված է') : undefined}>
          {done ? <Check size={21} /> : <>{register ? t('Գրանցվել') : t('Մուտք գործել')} <ArrowRight size={19} /></>}
        </button>
        <p className="auth-switch">{register ? t('Արդեն ունե՞ք հաշիվ։') : t('Դեռ չունե՞ք հաշիվ։')} <a href={'#/' + (register ? 'login' : 'register') + (next ? '?next=' + encodeURIComponent(next) : '')}>{register ? t('Մուտք գործել') : t('Գրանցվել')}</a></p>
        {!register && <div className="role-picker" ref={picker}>
          <button className="demo-toggle" type="button" aria-expanded={expanded} aria-controls="demo-roles" onClick={() => { requestDemo(true); expand(!expanded); }}>
            <span><UserRound size={18} />{t('Փորձնական հաշիվներ')}</span><span>{chosenLabel}<ChevronDown size={18} /></span>
          </button>
          {expanded && <div className="roles" id="demo-roles" role="group" aria-label={t('Ընտրեք դերը՝ մուտքի դաշտերը լրացնելու համար։')}>
            {demoData.loading && <Loading />}
            <ErrorNote>{demoData.error}</ErrorNote>
            {demoData.data?.password && demoData.data.roles.map((role) => <button type="button" className={'chip' + (role === chosen ? ' selected' : '')} key={role} data-role={role} onClick={() => selectDemo(role)}>{t(roleLabels[role])}</button>)}
          </div>}
        </div>}
      </form>
    </div>
  </main>;
}
