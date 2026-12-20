import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, ChevronRight, CircleHelp, Globe2, LogIn, LogOut, Menu, Moon, Sun, UserRound, X } from 'lucide-react';
import '@fontsource-variable/noto-sans-armenian';
import '@fontsource-variable/inter';
import { api, Brand, Empty, ErrorNote, Loading, navigate, PageIntro, useRoute } from './common';
import { languages, setLanguage, t, useLanguage } from './i18n';
import { toggleTheme, useTheme } from './theme';
import RubberSegment from './ui/RubberSegment';
import { Home, LoginPage, QuotePage, ServicesPage } from './public';
import { TrackingPage } from './tracking';
import { allowedWorkspace, Dashboard, NewShipment, Payments, ShipmentDetail, WorkspaceLayout } from './workspace';
import { Admin, Reports } from './management';
import './styles.css';
import './effects.css';
import './theme.css';
import Preloader, { shouldShowPreloader } from './preloader/Preloader';

const links = [['/', 'Գլխավոր'], ['/services', 'Ծառայություններ'], ['/tracking', 'Հետագծում'], ['/quote', 'Հաշվարկել գինը']];
const languageItems = languages.map(({ value, label, short }) => ({
  value, label: <><span className="language-full">{label}</span><span className="language-short" aria-hidden="true">{short}</span></>,
}));

function ThemeSwitch() {
  const dark = useTheme() === 'dark';
  return <button type="button" className="theme-switch" aria-label={t('Մուգ թեմա')} aria-pressed={dark} title={t('Փոխել թեման')} onClick={toggleTheme}>
    <span className="sky-dot" /><span className="sky-dot" /><span className="sky-dot" />
    <span className="sun-moon"><Sun size={17} strokeWidth={2.35} /><Moon size={15} strokeWidth={2.2} fill="currentColor" /></span>
  </button>;
}

function Header({ user, path, logout, language }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [path]);
  useEffect(() => {
    if (!expanded) return;
    const escape = (event) => { if (event.key === 'Escape') setExpanded(false); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded]);
  return <header className={expanded ? 'menu-open' : undefined}>
    <div className="utility"><div className="shell utility-inner">
      <span className="utility-note"><Globe2 size={15} /> {t('Միջազգային առաքումներ դեպի Հայաստան')}</span>
      <div className="utility-controls">
        <a className="utility-help" href="#/services?section=customs"><CircleHelp size={15} /><span>{t('Օգնություն')}</span></a>
        <RubberSegment items={languageItems} value={language} onChange={setLanguage} aria-label={t('Լեզու')}
          trackColor="#ffffff14" thumbColor="#d4f76d" textColor="#ffffff" activeTextColor="#153321"
          speed={0.52} stretch={118} squash={6} inset={3} radius={18} size="md" equalSlots />
        <ThemeSwitch />
      </div>
    </div></div>
    <div className="navbar"><div className="shell header-inner">
      <Brand />
      <button className="icon-button hamburger" type="button" aria-expanded={expanded} aria-controls="site-menu" aria-label={t('Բացել ընտրացանկը')} onClick={() => setExpanded(!expanded)}>{expanded ? <X size={23} /> : <Menu size={23} />}</button>
      {/* On desktop the panel is transparent to layout (display: contents); on phones it drops down under the navbar. */}
      <div className={expanded ? 'menu-panel visible' : 'menu-panel'} id="site-menu">
        <nav className="nav-links" aria-label={t('Հիմնական ընտրացանկ')}>
          {links.map(([to, label]) => <a href={'#' + to} key={to} aria-current={path === to ? 'page' : undefined}>{t(label)}<ChevronRight className="nav-chevron" size={17} /></a>)}
        </nav>
        <div className={'header-actions' + (user ? ' signed-in' : '')}>
          {user ? <><a className="button primary" href="#/workspace"><UserRound size={16} /> {t('Իմ էջը')}</a><button type="button" className="icon-button" onClick={logout} title={t('Դուրս գալ')} aria-label={t('Դուրս գալ')}><LogOut size={18} /></button></> : <>
            <a className="login-link" href="#/login"><LogIn size={17} /> {t('Մուտք')}</a><a className="button primary register-link" href="#/register">{t('Գրանցվել')} <ArrowRight size={16} /></a>
          </>}
        </div>
      </div>
    </div></div>
    {expanded && <div className="menu-backdrop" aria-hidden="true" onClick={() => setExpanded(false)} />}
  </header>;
}

function Footer({ language }) {
  return <footer className="footer"><div className="shell footer-inner">
    <div><Brand /><p>{t('Մատակարարման շղթայի հետագծելիության ուսումնական հարթակ')}</p></div>
    <div className="footer-links"><a href="#/tracking">{t('Հետագծում')}</a><a href="#/quote">{t('Հաշվարկել գինը')}</a><a href="#/services?section=customs">{t('Օգնություն')}</a></div>
    <div className="footer-region"><Globe2 size={17} /> {t('Հայաստան')} · {language.toUpperCase()}</div>
  </div></footer>;
}

function SignInGate({ next }) {
  return <main className="shell page gate">
    <span className="square-icon"><UserRound size={25} /></span>
    <PageIntro title={t('Մուտք գործեք՝ շարունակելու համար')} description={t('Այս բաժինը հասանելի է ձեր անձնական կամ աշխատանքային հաշվով։')} />
    <a className="button primary" href={'#/login?next=' + encodeURIComponent(next)}>{t('Մուտք գործել')} <ArrowRight size={17} /></a>
  </main>;
}

function App() {
  const language = useLanguage();
  const route = useRoute();
  const queryIndex = route.indexOf('?');
  const path = queryIndex < 0 ? route : route.slice(0, queryIndex);
  const query = new URLSearchParams(queryIndex < 0 ? '' : route.slice(queryIndex + 1));
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/me').then(setUser).catch((failure) => { setUser(null); setError(failure.message); });
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [route]);
  useEffect(() => {
    document.title = t('TraceAM — Առաքումների հետագծում');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('Հետևեք առաքման ճանապարհին՝ արտադրողից մինչև ստացող։'));
  }, [language]);
  async function logout() {
    try { await api('/logout', {}); setUser(null); navigate('/'); }
    catch (failure) { setError(failure.message); }
  }
  let content;
  if (path === '/') content = <Home user={user} language={language} />;
  else if (path === '/services') content = <ServicesPage section={query.get('section')} />;
  else if (path === '/tracking') content = <TrackingPage key={route + ':' + (user?.id ?? 'public')} number={query.get('number') || ''} user={user} />;
  else if (path === '/quote') content = <QuotePage />;
  else if (path === '/login' || path === '/register') content = <LoginPage key={path} register={path === '/register'} next={query.get('next')} onLogin={setUser} />;
  else if (path === '/workspace' || path.startsWith('/workspace/') || path.startsWith('/shipment/')) {
    if (user === undefined) content = <main className="shell page"><Loading /></main>;
    else if (!user) content = <SignInGate next={route} />;
    else if (path.startsWith('/shipment/')) {
      const number = path.split('/')[2];
      content = <ShipmentDetail key={route} number={number} user={user} query={query} />;
    } else {
      let section;
      if (!allowedWorkspace(user.role, path)) section = <><PageIntro title={t('Այս բաժինը հասանելի չէ ձեր դերին')} /><a href="#/workspace" className="button primary">{t('Իմ աշխատանքային էջը')} <ChevronRight size={17} /></a></>;
      else if (path === '/workspace/new') section = <NewShipment user={user} />;
      else if (path === '/workspace/payments') section = <Payments />;
      else if (path === '/workspace/admin') section = <Admin />;
      else if (path === '/workspace/reports') section = <Reports />;
      else section = <Dashboard key={path} user={user} tab={path.split('/')[2]} />;
      content = <WorkspaceLayout user={user} path={path}>{section}</WorkspaceLayout>;
    }
  } else content = <main className="shell page"><Empty>Էջը չի գտնվել։</Empty><a className="button primary" href="#/">{t('Գլխավոր էջ')} <ArrowRight size={17} /></a></main>;
  return <div className="app">
    <Header user={user} path={path} logout={logout} language={language} />
    {error && <div className="shell"><ErrorNote>{error}</ErrorNote></div>}
    {content}
    <Footer language={language} />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);

if (shouldShowPreloader()) {
  const host = document.createElement('div');
  document.body.append(host);
  const overlay = createRoot(host);
  overlay.render(<Preloader onDone={() => setTimeout(() => { overlay.unmount(); host.remove(); })} />);
} else document.getElementById('pl-boot')?.remove();
