import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, ChevronRight, CircleHelp, Globe2, LogIn, LogOut, Menu, UserRound, X } from 'lucide-react';
import '@fontsource-variable/noto-sans-armenian';
import '@fontsource-variable/inter';
import { api, Brand, Empty, ErrorNote, Loading, navigate, PageIntro, useRoute } from './common';
import { Home, LoginPage, QuotePage, ServicesPage } from './public';
import { TrackingPage } from './tracking';
import { allowedWorkspace, Dashboard, NewShipment, Payments, ShipmentDetail, WorkspaceLayout } from './workspace';
import { Admin, Reports } from './management';
import './styles.css';
import Preloader, { shouldShowPreloader } from './preloader/Preloader';

const links = [['/', 'Գլխավոր'], ['/services', 'Ծառայություններ'], ['/tracking', 'Հետագծում'], ['/quote', 'Հաշվարկել գինը']];

function Header({ user, path, logout }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [path]);
  return <header>
    <div className="utility"><div className="shell utility-inner"><span><Globe2 size={13} /> Միջազգային առաքումներ դեպի Հայաստան</span><div><a href="#/services?section=customs"><CircleHelp size={14} /> Օգնություն</a><span className="utility-language">HY <span>Հայերեն</span></span></div></div></div>
    <div className="navbar"><div className="shell header-inner">
      <Brand />
      <button className="icon-button hamburger" type="button" aria-expanded={expanded} aria-label="Բացել ընտրացանկը" onClick={() => setExpanded(!expanded)}>{expanded ? <X size={23} /> : <Menu size={23} />}</button>
      <nav className={expanded ? 'nav-links visible' : 'nav-links'} aria-label="Հիմնական ընտրացանկ">
        {links.map(([to, label]) => <a href={'#' + to} key={to} aria-current={path === to ? 'page' : undefined}>{label}</a>)}
      </nav>
      <div className={expanded ? 'header-actions visible' : 'header-actions'}>
        {user ? <><a className="button primary" href="#/workspace"><UserRound size={16} /> Իմ էջը</a><button type="button" className="icon-button" onClick={logout} title="Դուրս գալ" aria-label="Դուրս գալ"><LogOut size={18} /></button></> : <>
          <a className="login-link" href="#/login"><LogIn size={17} /> Մուտք</a><a className="button primary register-link" href="#/register">Գրանցվել <ArrowRight size={16} /></a>
        </>}
      </div>
    </div></div>
  </header>;
}

function Footer() {
  return <footer className="footer"><div className="shell footer-inner">
    <div><Brand /><p>Մատակարարման շղթայի հետագծելիության ուսումնական հարթակ</p></div>
    <div className="footer-links"><a href="#/tracking">Հետագծում</a><a href="#/quote">Հաշվարկել գինը</a><a href="#/services?section=customs">Օգնություն</a></div>
    <div className="footer-region"><Globe2 size={17} /> Հայաստան · HY</div>
  </div></footer>;
}

function SignInGate({ next }) {
  return <main className="shell page gate">
    <span className="square-icon"><UserRound size={25} /></span>
    <PageIntro title="Մուտք գործեք՝ շարունակելու համար" description="Այս բաժինը հասանելի է ձեր անձնական կամ աշխատանքային հաշվով։" />
    <a className="button primary" href={'#/login?next=' + encodeURIComponent(next)}>Մուտք գործել <ArrowRight size={17} /></a>
  </main>;
}

function App() {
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
  async function logout() {
    try { await api('/logout', {}); setUser(null); navigate('/'); }
    catch (failure) { setError(failure.message); }
  }
  let content;
  if (path === '/') content = <Home user={user} />;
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
      if (!allowedWorkspace(user.role, path)) section = <><PageIntro title="Այս բաժինը հասանելի չէ ձեր դերին" /><a href="#/workspace" className="button primary">Իմ աշխատանքային էջը <ChevronRight size={17} /></a></>;
      else if (path === '/workspace/new') section = <NewShipment user={user} />;
      else if (path === '/workspace/payments') section = <Payments />;
      else if (path === '/workspace/admin') section = <Admin />;
      else if (path === '/workspace/reports') section = <Reports />;
      else section = <Dashboard key={path} user={user} tab={path.split('/')[2]} />;
      content = <WorkspaceLayout user={user} path={path}>{section}</WorkspaceLayout>;
    }
  } else content = <main className="shell page"><Empty>Էջը չի գտնվել։</Empty><a className="button primary" href="#/">Գլխավոր էջ <ArrowRight size={17} /></a></main>;
  return <div className="app">
    <Header user={user} path={path} logout={logout} />
    {error && <div className="shell"><ErrorNote>{error}</ErrorNote></div>}
    {content}
    <Footer />
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);

if (shouldShowPreloader()) {
  const host = document.createElement('div');
  document.body.append(host);
  const overlay = createRoot(host);
  overlay.render(<Preloader onDone={() => setTimeout(() => { overlay.unmount(); host.remove(); })} />);
} else document.getElementById('pl-boot')?.remove();
