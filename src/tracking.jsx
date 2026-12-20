import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronRight, CircleHelp, Clock3, Fingerprint, LocateFixed, MapPin, Minus, Package, Plus, Route, Search, ShieldCheck, Truck } from 'lucide-react';
import { geoGraticule10, geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';
import { itinerary, places, roleLabels, sampleTracking, stagePlace, stages } from '../shared/domain';
import { ActionLink, CopyButton, dateLabel, Empty, ErrorNote, Loading, Modal, PageIntro, Pill, navigate, useData } from './common';
import { t } from './i18n';

const countries = feature(atlas, atlas.objects.countries);
const countryLabels = [
  ['ՖՐԱՆՍԻԱ', 2.2, 46.9], ['ԳԵՐՄԱՆԻԱ', 12.7, 50.8], ['ԻՏԱԼԻԱ', 13.4, 43.9], ['ԼԵՀԱՍՏԱՆ', 19.6, 52.4],
  ['ՈՒԿՐԱԻՆԱ', 31.8, 49.8], ['ՌՈՒՄԻՆԻԱ', 25.1, 46.2], ['ԹՈՒՐՔԻԱ', 35.1, 38.8], ['ՎՐԱՍՏԱՆ', 43.4, 43],
  ['ՍԵՎ ԾՈՎ', 33.5, 43.5, true], ['ՄԻՋԵՐԿՐԱԿԱՆ ԾՈՎ', 18.1, 37.1, true],
];

export function TrackingForm({ defaultValue = '', className = '' }) {
  const [value, setValue] = useState(defaultValue);
  useEffect(() => { setValue(defaultValue); }, [defaultValue]);
  function search(event) {
    event.preventDefault();
    const number = value.trim().toUpperCase();
    if (number) navigate('/tracking?number=' + encodeURIComponent(number));
  }
  return <form className={'tracking-form ' + className} onSubmit={search}>
    <div className="track-input"><Search size={21} /><input aria-label={t('Հետագծման համար')} placeholder={t('Մուտքագրեք հետագծման համարը')} value={value} onChange={(event) => setValue(event.target.value)} required maxLength={70} /></div>
    <button className="button lime" type="submit">{t('Հետևել')} <ArrowRight size={19} /></button>
  </form>;
}

function routeStops(shipment) {
  return itinerary.map((stop, index) => {
    const key = stop.place === 'origin' ? shipment.origin : stop.place;
    const last = itinerary[index + 1]?.stage ?? Infinity;
    const events = shipment.events.filter((record) => (index === 0 || record.stage >= stop.stage) && record.stage < last);
    const event = events.at(-1);
    return { ...stop, ...places[key], coords: event?.coords ?? places[key].coords, event, events };
  });
}

function drawRoute(ctx, points, completed) {
  const paint = (items) => {
    ctx.beginPath();
    items.forEach(([x, y], index) => {
      if (!index) return ctx.moveTo(x, y);
      const [lastX, lastY] = items[index - 1];
      const controlX = (x + lastX) / 2;
      ctx.quadraticCurveTo(controlX, (lastY + y) / 2 - Math.abs(x - lastX) * 0.31, x, y);
    });
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6da893';
  ctx.setLineDash([5, 6]);
  paint(points);
  ctx.setLineDash([]);
  ctx.strokeStyle = '#16906b';
  ctx.lineWidth = 3;
  paint(points.slice(0, completed + 1));
}

function JourneyMap({ stops, current, selected, selection, selectStop }) {
  const wrapper = useRef();
  const canvas = useRef();
  const drag = useRef();
  const [view, setView] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState([0, 0]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setView({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, []);
  const { width, height } = view;
  const regional = stops.every(({ coords: [longitude, latitude] }) => longitude >= 1 && longitude <= 48 && latitude >= 39 && latitude <= 54);
  const projection = geoMercator();
  if (regional || !width || !height) {
    projection.center([26, 47]).scale(Math.min(width / 0.96, height / 0.485) || 1).translate([width / 2, height / 2]);
  } else {
    const pad = Math.min(45, width / 5, height / 5);
    projection.fitExtent([[pad, pad], [width - pad, height - pad]], { type: 'MultiPoint', coordinates: stops.map((stop) => stop.coords) });
  }
  const [centerX, centerY] = projection.translate();
  projection.scale(projection.scale() * zoom).translate([
    width / 2 + (centerX - width / 2) * zoom + offset[0],
    height / 2 + (centerY - height / 2) * zoom + offset[1],
  ]);
  const points = stops.map((stop) => projection(stop.coords));
  const focused = selection?.event ?? stops[selected]?.event;

  useEffect(() => {
    if (!width || !height) return;
    const resolution = Math.min(devicePixelRatio || 1, 2);
    const surface = canvas.current;
    surface.width = Math.round(width * resolution);
    surface.height = Math.round(height * resolution);
    const ctx = surface.getContext('2d');
    ctx.scale(resolution, resolution);
    ctx.fillStyle = '#dcebe6';
    ctx.fillRect(0, 0, width, height);
    const path = geoPath(projection, ctx);
    ctx.beginPath(); path(countries);
    ctx.fillStyle = '#f0f3ec'; ctx.fill();
    ctx.strokeStyle = '#cfdbd2'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); path(geoGraticule10());
    ctx.strokeStyle = '#a9c4b935'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center';
    for (const [name, longitude, latitude, water] of countryLabels) {
      const [x, y] = projection([longitude, latitude]);
      ctx.fillStyle = water ? '#7e9f96' : '#73877e';
      ctx.font = (water ? 'italic 600 ' : '650 ') + '9px "Inter Variable", "Noto Sans Armenian Variable", sans-serif';
      if (points.every(([px, py]) => Math.hypot(x - px, y - py) > 31)) ctx.fillText(t(name), x, y);
    }
    drawRoute(ctx, points, current);
  });

  return <div className="journey-map" ref={wrapper}>
    <canvas ref={canvas} aria-hidden="true" onPointerDown={(event) => {
      drag.current = [event.clientX - offset[0], event.clientY - offset[1]];
      event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={(event) => { if (drag.current) setOffset([event.clientX - drag.current[0], event.clientY - drag.current[1]]); }}
    onLostPointerCapture={() => { drag.current = null; }} />
    <span className="map-caption"><Route size={14} /> {t('Երթուղու քարտեզ')}</span>
    <div className="map-controls">
      <button type="button" aria-label={t('Խոշորացնել')} onClick={() => setZoom((level) => Math.min(2.2, level + 0.25))}><Plus size={17} /></button>
      <button type="button" aria-label={t('Փոքրացնել')} onClick={() => setZoom((level) => Math.max(0.7, level - 0.25))}><Minus size={17} /></button>
      <button type="button" aria-label={t('Վերականգնել քարտեզը')} onClick={() => { setZoom(1); setOffset([0, 0]); }}><LocateFixed size={15} /></button>
    </div>
    {width > 0 && stops.map((stop, index) => <button key={stop.place} type="button"
      className={'map-pin ' + (index === current ? 'current' : index < current ? 'complete' : 'future') + (index === selected ? ' selected' : '')}
      style={{ left: points[index][0], top: points[index][1] }} onClick={() => selectStop(index)}
      aria-label={index === current ? t('{place} · ընթացիկ վայր', { place: t(stop.name) }) : t(stop.name)} aria-pressed={index === selected}>
      {index === current ? <Truck size={15} /> : index < current ? <Check size={12} /> : <i />}
      {(index === selected || (index === 0 || index === stops.length - 1)
        && (!points[selected] || Math.hypot(points[index][0] - points[selected][0], points[index][1] - points[selected][1]) > 52)) && <span>{t(stop.name)}</span>}
    </button>)}
    {width > 0 && stops.map((stop, index) => {
      const earlier = stop.events.at(-2);
      if (!earlier) return null;
      const [x, y] = projection(earlier.coords);
      const [latestX, latestY] = points[index];
      const near = Math.hypot(x - latestX, y - latestY) < 24;
      return <button type="button" className="map-history-pin" key={earlier.hash} title={t(stages[earlier.stage].label)}
        style={{ left: near ? latestX - 16 : x, top: near ? latestY + 14 : y }}
        aria-label={t(stages[earlier.stage].label) + ' · ' + dateLabel(earlier.time)}
        onClick={() => selectStop(index, earlier)} />;
    })}
    <div className="map-legend"><span><i /> {t('Անցած')}</span><span><i /> {t('Ընթացիկ')}</span><span><i /> {t('Հաջորդ')}</span></div>
    {focused && <div className="map-event">
      <strong>{t(stages[focused.stage].label)}</strong>
      <time dateTime={focused.time}>{dateLabel(focused.time)}</time>
    </div>}
    <small className="map-credit">Natural Earth</small>
  </div>;
}

function RouteCard({ shipment }) {
  const stops = routeStops(shipment);
  const current = stops.findLastIndex((stop) => stop.event);
  const [selection, setSelection] = useState(null);
  const selected = selection?.index ?? current;
  const selectStop = (index, event) => setSelection({ index, event });
  return <div className="route-card">
    <JourneyMap stops={stops} current={current} selected={selected} selection={selection} selectStop={selectStop} />
    <aside className="route-timeline">
      <div className="route-heading"><div className="square-icon"><Route size={19} /></div><div><h3>{t('Երթուղու փուլերը')}</h3><small>{shipment.number}</small></div></div>
      <ol>
        {stops.map((stop, index) => <li key={stop.place} className={index === current ? 'active' : index < current ? 'complete' : 'future'}>
          <button type="button" className={index === selected ? 'selected' : ''} onClick={() => selectStop(index)}>
            <span className="timeline-bullet">{index < current ? <Check size={12} /> : index === current ? <MapPin size={13} /> : <i />}</span>
            <span><strong>{t(stop.name)}, {t(stop.country)}</strong><small>{stop.event && index === selected ? dateLabel(stop.event.time) : t(stop.label)}</small></span>
            {index === current && <span className="current-label">{t('Ընթացիկ')}</span>}
          </button>
        </li>)}
      </ol>
    </aside>
  </div>;
}

export function IssueBanner({ issue }) {
  if (!issue || issue.resolvedAt) return null;
  return <section className="issue-banner"><AlertTriangle size={23} /><div><strong>{t(issue.title)}</strong><p>{t(issue.cause)}</p><p><b>{t('Հաջորդ քայլը')}</b> · {t(issue.next)}</p></div></section>;
}

export function Passport({ shipment }) {
  const [open, setOpen] = useState(false);
  const event = shipment.events.at(-1);
  return <>
    <section className="panel passport-teaser">
      <span className="square-icon"><Fingerprint size={22} /></span><div><h3>{t('Ապրանքի թվային անձնագիր')}</h3><p>Batch ID · {shipment.batchId}</p></div>
      <button type="button" className="button outline" onClick={() => setOpen(true)}>{t('Բացել անձնագիրը')} <ChevronRight size={16} /></button>
    </section>
    {open && <Modal title={t('Ապրանքի թվային անձնագիր')} close={() => setOpen(false)}>
      <p className="soft-label"><Fingerprint size={18} /> NFT · {t('Ուսումնական գրանցամատյան')}</p>
      <dl className="detail-grid">
        <div><dt>{t('Ապրանք')}</dt><dd>{t(shipment.product)}</dd></div><div><dt>{t('Խմբաքանակ')}</dt><dd>{shipment.batchId}</dd></div>
        <div><dt>{t('Թոքենի ID')}</dt><dd className="break-code">{shipment.tokenId}</dd></div><div><dt>{t('Ստեղծվել է')}</dt><dd>{dateLabel(shipment.createdAt)}</dd></div>
      </dl>
      <div className="hash-block"><small>{t('Վերջին բլոկի հեշ')} · SHA-256</small><code>{event.hash}</code><CopyButton value={event.hash} /></div>
      <div className="hash-block"><small>{t('Խմբաքանակի տվյալների հեշ')}</small><code>{shipment.productHash}</code><CopyButton value={shipment.productHash} /></div>
      <p className="signature-result"><ShieldCheck size={18} /> {shipment.verified ? t('Հեշերի կապը և թվային ստորագրությունները ստուգված են։') : t('Գրանցամատյանի ամբողջականությունը չի հաստատվել։')}</p>
      <details className="passport-ledger"><summary>{t('Դիտել բլոկներն ու ստորագրությունները')}</summary>
        {shipment.events.toReversed().map((entry) => <div className="hash-block" key={entry.height}>
          <small>#{entry.height} · {t(stages[entry.stage].label)} · {dateLabel(entry.time)}</small>
          <code>{entry.hash}</code><CopyButton value={entry.hash} />
          <small>{entry.signatures.map((signer) => t(signer.name ?? roleLabels[signer.role])).join(' + ')}</small>
        </div>)}
      </details>
    </Modal>}
  </>;
}

export function TrackingPage({ number, user }) {
  const result = useData(number ? '/track/' + encodeURIComponent(number) : null, 8000);
  const shipment = result.data;
  return <main className="shell page tracking-page">
    <PageIntro eyebrow={t('ՀԵՏԱԳԾՈՒՄ')} title={t('Հետևեք ձեր առաքմանը')} description={t('Մուտքագրեք հետագծման կամ խմբաքանակի համարը՝ ճանապարհն ու կարգավիճակը դիտելու համար։')} />
    <TrackingForm defaultValue={number} />
    {!number && <div className="empty suggestions"><CircleHelp size={24} /><p>{t('Փորձեք օրինակով')}</p><div className="inline-actions">
      <a className="button outline" href={'#/tracking?number=' + sampleTracking}>{t('Ճանապարհին')} <ArrowRight size={15} /></a>
      <a className="button outline" href="#/tracking?number=TRC-AM-10484">{t('Մաքսային խնդիր')} <ArrowRight size={15} /></a>
    </div></div>}
    {result.loading && <Loading />}
    <ErrorNote>{result.error}</ErrorNote>
    {result.status === 401 && <a className="button primary" href={'#/login?next=' + encodeURIComponent('/tracking?number=' + encodeURIComponent(number))}>{t('Մուտք գործել')} <ArrowRight size={17} /></a>}
    {shipment && <>
      <div className="section-heading tracking-title"><div><span className="section-kicker"><Package size={15} /> {shipment.number}</span><h2>{t(shipment.product)}</h2><p>{t(shipment.description)}</p></div><Pill shipment={shipment} /></div>
      <IssueBanner issue={shipment.issue} />
      <RouteCard key={shipment.number} shipment={shipment} />
      {user && <div className="details-link"><ActionLink to={'/shipment/' + shipment.number}>{t('Առաքման փաստաթղթերը և վճարումները')}</ActionLink></div>}
      <div className="tracking-bottom">
        <section className="panel history">
          <h3><Clock3 size={19} /> {t('Իրադարձությունների մատյան')}</h3>
          {shipment.events.slice().reverse().map((event) => {
            const stage = stages[event.stage];
            return <div className="history-row" key={event.hash}>
              <span className="square-icon"><Check size={15} /></span><div><strong>{t(stage.label)}</strong><small>{t(stagePlace(event.stage, shipment.origin).name)} · {t(stage.description)}</small></div>
              <time dateTime={event.time}>{dateLabel(event.time)}</time>
            </div>;
          })}
          {!shipment.cancelled && shipment.stage < stages.length - 1 && <details className="remaining-stages">
            <summary>{t('Մնացած փուլերը ({count})', { count: stages.length - 1 - shipment.stage })}</summary>
            <ol>{stages.slice(shipment.stage + 1).map((stage, offset) => <li key={stage.label}>{t(stage.label)} · {t(stagePlace(shipment.stage + 1 + offset, shipment.origin).name)}</li>)}</ol>
          </details>}
        </section>
        <div className="tracking-facts">
          <Passport shipment={shipment} />
          <section className="panel product-facts"><h3><Package size={19} /> {t('Փաթեթի տվյալներ')}</h3>
            <dl className="detail-grid">
              <div><dt>{t('Ծագման երկիր')}</dt><dd>{t(places[shipment.origin].country)}</dd></div><div><dt>{t('Քանակ')}</dt><dd>{t('{count} հատ', { count: shipment.quantity })}</dd></div>
              <div><dt>{t('Քաշ')}</dt><dd>{t('{weight} կգ', { weight: shipment.weight })}</dd></div><div><dt>{t('Չափեր')}</dt><dd>{t('{size} սմ', { size: shipment.length + ' × ' + shipment.width + ' × ' + shipment.height })}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </>}
  </main>;
}
