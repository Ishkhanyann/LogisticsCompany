import { useState } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, Box, Calculator, ChevronRight, CircleHelp, Clock3, Package, Plane, QrCode, Route, ShieldCheck, Truck, UserRound } from 'lucide-react';
import { custodyTracking, roleLabels, sampleTracking, stages } from '../shared/domain';
import { ActionLink, api, dram, ErrorNote, Loading, navigate, PageIntro, TextField, useData } from './common';
import { RouteCard, TrackingForm } from './tracking';
import heroImage from '../assets/cargo-hero.webp';

const services = [
  { title: 'Հետևել առաքմանը', detail: 'Տեսեք փաթեթի ընթացիկ վայրը', to: '/tracking', icon: Route },
  { title: 'Հաշվարկել արժեքը', detail: 'Համեմատեք գինն ու ժամկետը', to: '/quote', icon: Calculator },
  { title: 'Նոր առաքում', detail: 'Գրանցեք փաթեթ և ստացեք համար', to: '/workspace/new', icon: Package },
  { title: 'Մաքսային ուղեցույց', detail: 'Պատրաստեք անհրաժեշտ փաստաթղթերը', to: '/services?section=customs', icon: ShieldCheck },
];

export function Home({ user }) {
  const { data: shipment, error, loading } = useData('/track/' + sampleTracking, 8000);
  const sampleUrl = '/tracking?number=' + sampleTracking;
  return <main>
    <section className="hero" style={{ '--hero-image': 'url(' + heroImage + ')' }}>
      <div className="hero-photo" />
      <div className="shell hero-inner">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow"><span /> ՄԻՋԱԶԳԱՅԻՆ ԼՈԳԻՍՏԻԿԱ</div>
          <h1>Ձեր առաքումը՝ <em>միշտ տեսադաշտում</em></h1>
          <p>Հետևեք փաթեթի ճանապարհին՝ արտադրողից մինչև ձեր դուռը։ Դիտեք յուրաքանչյուր հաստատված փոխանցում։</p>
          <TrackingForm className="hero-form" />
          <a className="sample-link" href={'#' + sampleUrl}><Box size={15} /> Փորձնական առաքում <span>{sampleTracking}</span><ArrowDownRight size={15} /></a>
        </div>
        <a className="hero-shipment" href={'#' + sampleUrl}>
          <div className="hero-shipment-top"><span className="air-icon"><Plane size={20} /></span>
            <div><small>ՓՈՐՁՆԱԿԱՆ ԱՌԱՔՈՒՄ</small><strong>{sampleTracking}</strong></div>
            <span className="live-pill"><i /> {shipment ? stages[shipment.stage].status : 'Ճանապարհին է'}</span>
          </div>
          <div className="hero-mini-route">
            <div><small>DE</small><span>Գերմանիա</span></div>
            <div className="mini-line"><i /><span /><Plane size={15} /><span /><i /></div>
            <div><small>AM</small><span>Հայաստան</span></div>
          </div>
        </a>
      </div>
    </section>
    <section className="quick-section">
      <div className="shell quick-grid">
        {services.map(({ title, detail, to, icon: Icon }) => <a className="quick-card" href={'#' + (to === '/workspace/new' && !user ? '/login?next=' + encodeURIComponent(to) : to)} key={title}>
          <span className="quick-icon"><Icon size={23} strokeWidth={1.75} /></span>
          <span><strong>{title}</strong><small>{detail}</small></span>
          <ArrowRight className="quick-arrow" size={16} />
        </a>)}
      </div>
    </section>
    <section className="shell homepage-route">
      <div className="section-heading">
        <div><div className="eyebrow"><span /> ԵՐԹՈՒՂԻ</div><h2>Առաքման ճանապարհը</h2><p>Տեսեք՝ որտեղ է փաթեթը և ինչ փուլեր են դեռ առջևում։</p></div>
        <a className="button outline section-action" href={'#' + sampleUrl}>Դիտել հետագծումը <ArrowRight size={16} /></a>
      </div>
      {shipment && <RouteCard shipment={shipment} preview />}
      {loading && <Loading />}
      <ErrorNote>{error}</ErrorNote>
    </section>
    <section className="shell homepage-news">
      <div className="section-heading"><div><div className="eyebrow"><span /> ՆՈՐՈՒԹՅՈՒՆՆԵՐ ԵՎ ՈՒՂԵՑՈՒՅՑ</div><h2>Պատրաստվեք առաքմանը</h2></div></div>
      <div className="news-grid">
        <article className="panel"><span className="square-icon"><ShieldCheck size={22} /></span><h3>Փաստաթղթերի նախնական ստուգում</h3><p>Առևտրային հաշիվ-ապրանքագիրն ու բեռնագիրը կարելի է կցել մինչև բեռի ժամանումը։</p><ActionLink to="/services?section=customs">Մաքսային փաստաթղթեր</ActionLink></article>
        <article className="panel"><span className="square-icon"><QrCode size={22} /></span><h3>Փաթեթի փոխանցման հաստատում</h3><p>Փորձնական խմբաքանակում կարող եք դիտել QR սկանավորմամբ և երկու ստորագրությամբ գրանցված փոխանցումները։</p><ActionLink to={'/tracking?number=' + custodyTracking}>Դիտել խմբաքանակը</ActionLink></article>
      </div>
    </section>
  </main>;
}

export function ServicesPage({ section }) {
  return <main className="shell page">
    <PageIntro eyebrow="ԾԱՌԱՅՈՒԹՅՈՒՆՆԵՐ" title="Միջազգային առաքում՝ դեպի Հայաստան" description="Գրանցեք փաթեթ, պատրաստեք փաստաթղթերը և հետևեք բեռի շարժին մինչև Երևան։" />
    <div className="news-grid services-grid">
      {[
        [Plane, 'Միջազգային փոխադրում', 'Փաթեթն անցնում է սկզբնական ընդունման կենտրոնով, եվրոպական հանգույցով և տարածաշրջանային կենտրոնով, այնուհետև ուղարկվում է Երևան։', '/quote', 'Հաշվարկել արժեքը'],
        [QrCode, 'Սկանավորում և փոխանցում', 'Յուրաքանչյուր խմբաքանակ ունի QR կոդ։ Ուղարկողն ու ընդունողը թվային ստորագրություններով հաստատում են պահառության փոխանցումը։', '/tracking?number=' + custodyTracking, 'Դիտել փորձնական խմբաքանակը'],
        [Truck, 'Տեղական առաքում', 'Մաքսազերծումից հետո փաթեթը հասնում է տեղական կենտրոն, փոխանցվում սուրհանդակին և հանձնվում ստացողին։', '/tracking', 'Հետևել փաթեթին'],
      ].map(([Icon, title, text, to, action]) => <article className="panel" key={title}><span className="square-icon"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p><ActionLink to={to}>{action}</ActionLink></article>)}
    </div>
    <section className="panel help-panel">
      <h2><CircleHelp size={22} /> Առաքման ուղեցույց</h2>
      <details open={section === 'customs'}><summary>Ի՞նչ փաստաթղթեր են անհրաժեշտ մաքսազերծման համար</summary><p>Կցեք առևտրային հաշիվ-ապրանքագիրը և բեռնագիրը։ Ըստ ապրանքի՝ կարող են պահանջվել նաև ծագման հավաստագիր, թույլտվություն և վճարումը հաստատող փաստաթուղթ։ Մաքսային մասնագետը կարող է խնդրել հաստատել ստացողի ինքնությունը կամ ճշտել հասցեն։</p></details>
      <details><summary>Ինչո՞ւ է փաթեթի կարգավիճակը պահանջում ուշադրություն</summary><p>Հետագծման էջի ծանուցման մեջ կտեսնեք խնդրի պատճառը և հաջորդ քայլը։ Պահանջվող փաստաթուղթը կարող եք կցել առաքման անձնական էջում։</p></details>
      <details><summary>Որտե՞ղ է նշված հետագծման համարը</summary><p>Համարը երևում է առաքումը գրանցելուց հետո և պահպանվում է «Իմ առաքումները» բաժնում։ Կարող եք որոնել նաև խմբաքանակի համարով։</p></details>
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
    <PageIntro eyebrow="ՍԱԿԱԳՆԵՐ" title="Հաշվարկել առաքման արժեքը" description="Լրացրեք փաթեթի տվյալները՝ դեպի Երևան առաքման արժեքն ու ժամկետը գնահատելու համար։" />
    <div className="form-layout">
      <form className="panel standard-form" onSubmit={submit}>
        <h2><Calculator size={22} /> Փաթեթի տվյալներ</h2>
        <div className="form-grid">
          <TextField label="Մեկնման երկիր"><select name="origin" required>{rates.data?.map((rate) => <option value={rate.code} key={rate.code}>{rate.label}</option>)}</select></TextField>
          <TextField label="Նպատակակետ" value="Երևան, Հայաստան" readOnly />
          <TextField label="Քաշ (կգ)" name="weight" type="number" min=".01" max="1000" step="any" placeholder="Օր.՝ 4.5" required />
          <TextField label="Երկարություն (սմ)" name="length" type="number" min="1" max="1000" step="any" placeholder="Օր.՝ 38" required />
          <TextField label="Լայնություն (սմ)" name="width" type="number" min="1" max="1000" step="any" placeholder="Օր.՝ 30" required />
          <TextField label="Բարձրություն (սմ)" name="height" type="number" min="1" max="1000" step="any" placeholder="Օր.՝ 24" required />
        </div>
        <ErrorNote>{rates.error || error || (rates.data?.length === 0 ? 'Այս պահին ակտիվ սակագին չկա։' : '')}</ErrorNote>
        <button className="button primary" disabled={busy || !rates.data?.length}>Հաշվարկել <ArrowRight size={18} /></button>
      </form>
      <section className="panel quote-result"><h2><Clock3 size={22} /> Առաքման տարբերակներ</h2>
        {result ? <>{result.map((rate) => <div className="rate-option" key={rate.name}><div><strong>{rate.name}</strong><small>{rate.time} · {rate.billable} կգ հաշվարկային քաշ</small></div><strong>{dram(rate.price)}</strong></div>)}
          <p>Գինը մոտավոր է։ Մաքսային վճարները հաշվարկվում են առանձին։</p><ActionLink to="/workspace/new">Գրանցել առաքում</ActionLink>
        </> : <p>Արժեքն ու ժամկետը կտեսնեք հաշվարկից հետո։</p>}
      </section>
    </div>
  </main>;
}

export function LoginPage({ register, next, onLogin }) {
  const [demo, toggleDemo] = useState(false);
  const demoData = useData(demo ? '/demo' : null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await api(register ? '/register' : '/login', Object.fromEntries(new FormData(event.currentTarget)));
      onLogin(response);
      navigate(/^\/(?!\/)/.test(next || '') ? next : '/workspace');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <main className="auth-page shell">
    <div className="auth-story"><div className="auth-image" style={{ backgroundImage: 'url(' + heroImage + ')' }} /><div className="auth-story-copy"><span className="air-icon"><Plane size={24} /></span><h1>Ձեր առաքումները՝ մեկ տեղում</h1><p>Գրանցեք փաթեթներ, դիտեք երթուղիները և կառավարեք փաստաթղթերը։</p></div></div>
    <form className="panel standard-form auth-form" onSubmit={submit}>
      <a className="text-link auth-back" href="#/"><ArrowLeft size={16} /> Գլխավոր էջ</a>
      <div className="square-icon"><UserRound size={23} /></div>
      <h2>{register ? 'Ստեղծել հաշիվ' : 'Մուտք գործել'}</h2>
      {register && <TextField label="Անուն և ազգանուն" name="name" autoComplete="name" required />}
      <TextField label="Էլ․ հասցե" type="email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      <TextField label="Գաղտնաբառ" type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} required />
      <ErrorNote>{error}</ErrorNote>
      <button className="button primary" type="submit" disabled={busy}>{register ? 'Գրանցվել' : 'Մուտք գործել'} <ArrowRight size={18} /></button>
      <p className="auth-switch">{register ? 'Արդեն ունե՞ք հաշիվ։' : 'Դեռ չունե՞ք հաշիվ։'} <a href={'#/' + (register ? 'login' : 'register') + (next ? '?next=' + encodeURIComponent(next) : '')}>{register ? 'Մուտք գործել' : 'Գրանցվել'}</a></p>
      {!register && <div className="demo-list"><button className="text-link" type="button" onClick={() => toggleDemo(!demo)} aria-expanded={demo}>Փորձնական հաշիվներ <ChevronRight size={15} /></button>
        {demo && <><p>Ընտրեք դերը՝ մուտքի դաշտերը լրացնելու համար։</p>
          <ErrorNote>{demoData.error}</ErrorNote>
          <div>{demoData.data?.roles.map((role) => <button type="button" className="chip" key={role} onClick={() => { setEmail(role + '@trace.am'); setPassword(demoData.data.password ?? ''); }}>{roleLabels[role]}</button>)}</div>
        </>}
      </div>}
    </form>
  </main>;
}
