import { useEffect, useRef } from 'react';
import { Recycle } from 'lucide-react';
import Waves from './Waves';
import { PreloaderEngine } from './engine';
import './preloader.css';

function ThisSideUp({ className }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7.5 2.6 3.6 8.2h2.6v8h2.6v-8h2.6ZM16.5 2.6l-3.9 5.6h2.6v8h2.6v-8h2.6Z" />
    <rect x="3.4" y="18.3" width="17.2" height="2.5" rx=".3" />
  </svg>;
}

function Fragile({ className }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6.4 2.4h11.2l-.55 5.9a5.06 5.06 0 0 1-10.1 0Z" />
    <path d="M12.7 2.4 11 5.3l2.1 1.7-1.4 2.6" fill="none" stroke="var(--card)" strokeWidth="1.15" strokeLinejoin="round" />
    <rect x="11.1" y="12.9" width="1.8" height="6.3" />
    <rect x="7.8" y="19.1" width="8.4" height="2.1" rx=".4" />
  </svg>;
}

function AddressLabel({ className }) {
  return <svg className={className} viewBox="0 0 40 27" aria-hidden="true">
    <rect width="40" height="27" rx="1.4" fill="var(--paper)" />
    <rect x="6" y="7" width="27" height="2.3" rx=".4" />
    <rect x="6" y="12.3" width="27" height="2.3" rx=".4" />
    <rect x="6" y="17.6" width="18" height="2.3" rx=".4" />
  </svg>;
}

const BARS = [2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2];
function ShippingLabel({ className }) {
  const bars = [];
  let x = 6, ink = true;
  for (const w of BARS) {
    const width = w * 0.78;
    if (ink) bars.push(<rect key={x} x={x.toFixed(2)} y="21" width={width.toFixed(2)} height="13" />);
    x += width + (ink ? 0 : 0);
    ink = !ink;
  }
  return <svg className={className} viewBox="0 0 60 46" aria-hidden="true">
    <rect width="60" height="46" rx="1.8" fill="var(--paper)" />
    <rect x="6" y="5.5" width="17" height="3.2" rx=".5" />
    <rect x="6" y="11" width="29" height="1.7" rx=".4" />
    <rect x="42" y="5" width="12" height="8.6" rx=".8" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <rect x="44.6" y="7.6" width="6.8" height="1.4" rx=".3" />
    <rect x="44.6" y="10.1" width="4.6" height="1.4" rx=".3" />
    <rect x="6" y="16.4" width="48" height=".8" />
    {bars}
    <rect x="14" y="37.4" width="32" height="1.9" rx=".4" />
  </svg>;
}

const WALLS = [
  { a: 0, content: <>
    <div className="pl-side-tape" />
    <AddressLabel className="pl-print pl-address" />
    <ThisSideUp className="pl-print pl-up" />
    <Fragile className="pl-print pl-glass" />
  </> },
  { a: 90, content: <ShippingLabel className="pl-print pl-shipping" /> },
  { a: 180, content: <>
    <div className="pl-side-tape" />
    <ThisSideUp className="pl-print pl-up pl-up-back" />
    <Fragile className="pl-print pl-glass pl-glass-back" />
  </> },
  { a: 270, content: <Recycle className="pl-print pl-recycle" strokeWidth={2.6} absoluteStrokeWidth={false} /> },
];

function waitForPage() {
  const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => window.addEventListener('load', r, { once: true }));
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  const painted = new Promise((resolve) => {
    const check = () => {
      if (document.getElementById('root')?.childElementCount) requestAnimationFrame(() => requestAnimationFrame(resolve));
      else requestAnimationFrame(check);
    };
    check();
  });
  return Promise.all([loaded, fonts, painted]);
}

// Shown once, on a fresh visit to the homepage. The real page renders underneath
// and is revealed when the overlay fades out; the overlay then unmounts.
export function shouldShowPreloader() {
  const hash = window.location.hash.replace(/^#/, '');
  return hash === '' || hash === '/' || hash.startsWith('/?');
}

export default function Preloader({ onDone }) {
  const root = useRef(null);
  useEffect(() => {
    const engine = new PreloaderEngine(root.current, {
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      onDone,
    });
    let alive = true;
    waitForPage().then(() => alive && engine.setReady());
    engine.start();
    document.getElementById('pl-boot')?.remove();
    const block = (e) => e.preventDefault();
    const el = root.current;
    el.addEventListener('wheel', block, { passive: false });
    el.addEventListener('touchmove', block, { passive: false });
    return () => {
      alive = false;
      engine.destroy();
      el.removeEventListener('wheel', block);
      el.removeEventListener('touchmove', block);
    };
  }, []);
  return <div className="pl-root" ref={root} aria-hidden="true">
    <div className="backdrop">
      <Waves spacing={14} rotation={65} amplitude={35} scale={1.2} lineWidth={1.1} opacity={.35} speed={.72} lineColor="#84d9bb" accentColor="#dbfc84" twist={1.08} intro={false} mouseRadius={205} dpr={1} />
      <div className="surface-vignette" />
    </div>
    <div className="pl-stage">
      <div className="pl-shadow" />
      <div className="pl-cube">
        <div className="pl-face pl-floor" />
        {WALLS.map((w) => <div key={'i' + w.a} className="pl-face pl-inner" data-a={w.a} style={{ transform: `rotateY(${w.a}deg) translateZ(calc(var(--s) / 2 - .5px)) rotateY(180deg)` }} />)}
        {WALLS.map((w) => <div key={w.a} className="pl-face pl-wall" data-a={w.a} style={{ transform: `rotateY(${w.a}deg) translateZ(calc(var(--s) / 2))` }}>{w.content}</div>)}
        <div className="pl-top">
          <div className="pl-flap pl-flap-l">
            <div className="pl-flap-out"><div className="pl-tape pl-tape-l" /></div>
            <div className="pl-flap-in" />
          </div>
          <div className="pl-flap pl-flap-r">
            <div className="pl-flap-out"><div className="pl-tape pl-tape-r" /></div>
            <div className="pl-flap-in" />
          </div>
        </div>
      </div>
    </div>
  </div>;
}
