import { useState } from 'react';
import { ChartNoAxesCombined, CircleAlert, CreditCard, Download, Pencil, Plus, Search, Truck, Users } from 'lucide-react';
import { roleLabels, stages } from '../shared/domain';
import { api, download, dram, Empty, ErrorNote, Loading, Modal, PageIntro, TextField, useData } from './common';
import { getLanguage, t } from './i18n';
import JellyRadio from './ui/JellyRadio';
import { filterStyle } from './workspace';

export function Admin() {
  const result = useData('/admin');
  const [dialog, setDialog] = useState(null);
  const [tab, setTab] = useState('users');
  const [status, setStatus] = useState('');
  const data = result.data;
  const newOrigins = data?.origins.filter((origin) => !data.tariffs.some((tariff) => tariff.code === origin.code));
  return <>
    <PageIntro eyebrow={t('ԿԱՌԱՎԱՐՈՒՄ')} title={t('Օգտատերեր և սակագներ')} description={t('Կարգավորեք դերային հասանելիությունը և միջազգային առաքման գները։')} />
    <ErrorNote>{result.error}</ErrorNote>
    {status && <p className="signature-result" role="status">{t(status)}</p>}
    {result.loading && <Loading />}
    {data && <>
      <div className="queue-tabs"><JellyRadio key={getLanguage()} items={[{ value: 'users', label: t('Օգտատերեր') }, { value: 'tariffs', label: t('Սակագներ') }]} value={tab} onChange={setTab} ariaLabel={t('Օգտատերեր և սակագներ')} {...filterStyle} /></div>
      {tab === 'users' ? <section className="panel table-panel"><div className="table-heading"><h2><Users size={19} /> {t('Օգտատերերի ցուցակ')}</h2><button className="button primary" type="button" onClick={() => setDialog({ kind: 'users' })}><Plus size={17} /> {t('Նոր օգտատեր')}</button></div>
        <div className="table-scroll"><table>
          <thead><tr><th>{t('Անուն')}</th><th>{t('Էլ․ հասցե')}</th><th>{t('Դեր')}</th><th>{t('Կարգավիճակ')}</th><th><span className="sr-only">{t('Խմբագրել')}</span></th></tr></thead>
          <tbody>{data.users.map((user) => <tr key={user.id}><td>{t(user.name)}</td><td>{user.email}</td><td>{t(roleLabels[user.role])}</td><td>{user.blocked ? t('Արգելափակված է') : t('Ակտիվ')}</td><td><button className="icon-button" type="button" aria-label={t('Խմբագրել {name}', { name: user.email })} onClick={() => setDialog({ kind: 'users', item: user })}><Pencil size={17} /></button></td></tr>)}</tbody>
        </table></div>
      </section> : <section className="panel table-panel"><div className="table-heading"><h2>{t('Առաքման սակագներ')}</h2>{newOrigins?.length > 0 && <button className="button primary" type="button" onClick={() => setDialog({ kind: 'tariffs' })}><Plus size={17} /> {t('Նոր սակագին')}</button>}</div>
        <div className="table-scroll"><table><thead><tr><th>{t('Երկիր')}</th><th>{t('Հիմնական գին')}</th><th>{t('Գին մեկ կգ-ի համար')}</th><th>{t('Կարգավիճակ')}</th><th><span className="sr-only">{t('Խմբագրել սակագինը')}</span></th></tr></thead>
          <tbody>{data.tariffs.map((tariff) => <tr key={tariff.code}><td>{t(tariff.label)}</td><td>{dram(tariff.base)}</td><td>{dram(tariff.perKg)}</td><td>{tariff.blocked ? t('Անջատված է') : t('Ակտիվ')}</td><td><button className="icon-button" type="button" aria-label={t('Խմբագրել {name}', { name: t(tariff.label) })} onClick={() => setDialog({ kind: 'tariffs', item: tariff })}><Pencil size={17} /></button></td></tr>)}</tbody>
        </table></div>
      </section>}
    </>}
    {dialog && <AdminForm kind={dialog.kind} item={dialog.item} newOrigins={newOrigins} close={() => setDialog(null)} done={() => { setDialog(null); setStatus('Փոփոխությունները պահպանվել են։'); result.refresh(); }} />}
  </>;
}

function AdminForm({ kind, item, newOrigins, close, done }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const users = kind === 'users';
  async function submit(event) {
    event.preventDefault();
    setError(''); setBusy(true);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const body = { ...data, blocked: data.blocked === 'on', ...(users ? { id: item?.id } : { code: item?.code ?? data.code }) };
      await api('/admin/' + kind, body);
      done();
    } catch (failure) { setError(failure.message); setBusy(false); }
  }
  return <Modal title={users ? item ? t('Խմբագրել օգտատիրոջը') : t('Նոր օգտատեր') : item ? t('Սակագին') + ' · ' + t(item.label) : t('Նոր սակագին')} close={busy ? () => {} : close}>
    <form className="standard-form modal-form" onSubmit={submit}>
      {users ? <>
        <TextField name="name" label={t('Անուն և ազգանուն')} defaultValue={item?.name} required />
        <TextField name="email" label={t('Էլ․ հասցե')} type="email" defaultValue={item?.email} required />
        <TextField label={t('Դեր')}><select name="role" defaultValue={item?.role}>{Object.entries(roleLabels).map(([role, label]) => <option value={role} key={role}>{t(label)}</option>)}</select></TextField>
        {item ? <label className="check-line"><input name="blocked" type="checkbox" defaultChecked={item.blocked} /> {t('Արգելափակել մուտքը')}</label> : <TextField name="password" label={t('Սկզբնական գաղտնաբառ')} type="password" minLength={8} required />}
      </> : <>
        {!item && <TextField label={t('Երկիր')}><select name="code" required>{newOrigins.map((origin) => <option value={origin.code} key={origin.code}>{t(origin.label)}</option>)}</select></TextField>}
        <TextField name="base" label={t('Հիմնական գին (֏)')} type="number" defaultValue={item?.base} min="0" required />
        <TextField name="perKg" label={t('Գին մեկ կգ-ի համար (֏)')} type="number" defaultValue={item?.perKg} min="0" required />
        {item && <label className="check-line"><input name="blocked" type="checkbox" defaultChecked={item.blocked} /> {t('Անջատել սակագինը')}</label>}
      </>}
      <ErrorNote>{error}</ErrorNote><button className="button primary" disabled={busy}>{t('Պահպանել')}</button>
    </form>
  </Modal>;
}

export function Reports() {
  const result = useData('/shipments');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase();
  const delayed = (item) => !item.cancelled && item.stage < stages.length - 1 && (Boolean(item.issue && !item.issue.resolvedAt) || Date.now() - new Date(item.createdAt).getTime() > 7 * 86400000);
  const rows = result.data?.filter((item) => [item.number, item.batchId, item.product, t(item.product)].some((value) => value.toLocaleLowerCase().includes(needle))) ?? [];
  const revenue = rows.reduce((total, item) => total + (item.paidAt ? item.amount : 0), 0);
  const delays = rows.filter(delayed).length;
  const series = [
    ['Ընթացքում', rows.filter((item) => !item.cancelled && item.stage < stages.length - 1).length],
    ['Հանձնված', rows.filter((item) => item.stage === stages.length - 1).length],
    ['Չեղարկված', rows.filter((item) => item.cancelled).length],
  ];
  function exportCsv() {
    const table = [['Հետագծման համար', 'Ապրանք', 'Ստեղծվել է', 'Կարգավիճակ', 'Վճարված գումար (֏)', 'Ուշացում'].map((label) => t(label)), ...rows.map((item) =>
      [item.number, t(item.product), item.createdAt, t(item.cancelled ? 'Չեղարկված է' : stages[item.stage].status), item.paidAt ? item.amount : 0, delayed(item) ? t('Այո') : t('Ոչ')],
    )];
    const escape = (value) => {
      const text = String(value);
      return '"' + (/^[=+\-@\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
    };
    download('\ufeff' + table.map((row) => row.map(escape).join(',')).join('\r\n'), 'traceam-report.csv', 'text/csv;charset=utf-8');
  }
  return <>
    <PageIntro eyebrow={t('ՎԵՐԼՈՒԾՈՒԹՅՈՒՆ')} title={t('Հաշվետվություններ')} description={t('Դիտեք պատվերների ծավալը, ստացված վճարումները և ուշացումները։')}><button className="button primary" type="button" onClick={exportCsv} disabled={!result.data}><Download size={17} /> {t('Արտահանել CSV')}</button></PageIntro>
    <label className="search-field report-search"><Search size={17} /><input aria-label={t('Որոնել առաքում')} placeholder={t('Որոնել…')} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {result.loading && <Loading />}
    <ErrorNote>{result.error}</ErrorNote>
    {result.data && <>
      <div className="metrics">{[[CreditCard, 'Ստացված վճարումներ', dram(revenue)], [Truck, 'Պատվերներ', rows.length], [CircleAlert, 'Ուշացած', delays]].map(([Icon, label, value]) =>
        <article className="panel metric" key={label}><span className="square-icon"><Icon size={20} /></span><small>{t(label)}</small><strong>{value}</strong></article>,
      )}</div>
      <section className="panel report-chart"><h2><ChartNoAxesCombined size={22} /> {t('Պատվերներն ըստ կարգավիճակի')}</h2>
        {rows.length ? <ul>{series.map(([label, count]) => <li key={label}><span>{t(label)}</span><progress max={rows.length} value={count} aria-label={t(label)} /><strong>{count}</strong></li>)}</ul> : <Empty>Առաքումներ չեն գտնվել։</Empty>}
        <p>{t('Ուշացած են համարվում բաց խնդիր ունեցող կամ յոթ օրից ավելի ընթացքի մեջ գտնվող առաքումները։')}</p>
      </section>
    </>}
  </>;
}
