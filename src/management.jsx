import { useState } from 'react';
import { ChartNoAxesCombined, CircleAlert, CreditCard, Download, Pencil, Plus, Truck, Users } from 'lucide-react';
import { roleLabels, stages } from '../shared/domain';
import { api, download, dram, Empty, ErrorNote, Loading, Modal, PageIntro, TextField, useData } from './common';

export function Admin() {
  const result = useData('/admin');
  const [dialog, setDialog] = useState(null);
  const [tab, setTab] = useState('users');
  const [status, setStatus] = useState('');
  const data = result.data;
  const newOrigins = data?.origins.filter((origin) => !data.tariffs.some((tariff) => tariff.code === origin.code));
  return <>
    <PageIntro eyebrow="ԿԱՌԱՎԱՐՈՒՄ" title="Օգտատերեր և սակագներ" description="Կարգավորեք դերային հասանելիությունը և միջազգային առաքման գները։" />
    <ErrorNote>{result.error}</ErrorNote>
    {status && <p className="signature-result" role="status">{status}</p>}
    {result.loading && <Loading />}
    {data && <>
      <div className="queue-tabs"><button className={'chip' + (tab === 'users' ? ' selected' : '')} type="button" onClick={() => setTab('users')}>Օգտատերեր</button><button className={'chip' + (tab === 'tariffs' ? ' selected' : '')} type="button" onClick={() => setTab('tariffs')}>Սակագներ</button></div>
      {tab === 'users' ? <section className="panel table-panel"><div className="table-heading"><h2><Users size={19} /> Օգտատերերի ցուցակ</h2><button className="button primary" type="button" onClick={() => setDialog({ kind: 'users' })}><Plus size={17} /> Նոր օգտատեր</button></div>
        <div className="table-scroll"><table>
          <thead><tr><th>Անուն</th><th>Էլ․ հասցե</th><th>Դեր</th><th>Կարգավիճակ</th><th><span className="sr-only">Խմբագրել</span></th></tr></thead>
          <tbody>{data.users.map((user) => <tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{roleLabels[user.role]}</td><td>{user.blocked ? 'Արգելափակված է' : 'Ակտիվ'}</td><td><button className="icon-button" type="button" aria-label={'Խմբագրել ' + user.email} onClick={() => setDialog({ kind: 'users', item: user })}><Pencil size={17} /></button></td></tr>)}</tbody>
        </table></div>
      </section> : <section className="panel table-panel"><div className="table-heading"><h2>Առաքման սակագներ</h2>{newOrigins?.length > 0 && <button className="button primary" type="button" onClick={() => setDialog({ kind: 'tariffs' })}><Plus size={17} /> Նոր սակագին</button>}</div>
        <div className="table-scroll"><table><thead><tr><th>Երկիր</th><th>Հիմնական գին</th><th>Գին մեկ կգ-ի համար</th><th>Կարգավիճակ</th><th><span className="sr-only">Խմբագրել սակագինը</span></th></tr></thead>
          <tbody>{data.tariffs.map((tariff) => <tr key={tariff.code}><td>{tariff.label}</td><td>{dram(tariff.base)}</td><td>{dram(tariff.perKg)}</td><td>{tariff.blocked ? 'Անջատված է' : 'Ակտիվ'}</td><td><button className="icon-button" type="button" aria-label={'Խմբագրել ' + tariff.label} onClick={() => setDialog({ kind: 'tariffs', item: tariff })}><Pencil size={17} /></button></td></tr>)}</tbody>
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
  return <Modal title={users ? item ? 'Խմբագրել օգտատիրոջը' : 'Նոր օգտատեր' : item ? 'Սակագին · ' + item.label : 'Նոր սակագին'} close={busy ? () => {} : close}>
    <form className="standard-form modal-form" onSubmit={submit}>
      {users ? <>
        <TextField name="name" label="Անուն և ազգանուն" defaultValue={item?.name} required />
        <TextField name="email" label="Էլ․ հասցե" type="email" defaultValue={item?.email} required />
        <TextField label="Դեր"><select name="role" defaultValue={item?.role}>{Object.entries(roleLabels).map(([role, label]) => <option value={role} key={role}>{label}</option>)}</select></TextField>
        {item ? <label className="check-line"><input name="blocked" type="checkbox" defaultChecked={item.blocked} /> Արգելափակել մուտքը</label> : <TextField name="password" label="Սկզբնական գաղտնաբառ" type="password" minLength={8} required />}
      </> : <>
        {!item && <TextField label="Երկիր"><select name="code" required>{newOrigins.map((origin) => <option value={origin.code} key={origin.code}>{origin.label}</option>)}</select></TextField>}
        <TextField name="base" label="Հիմնական գին (֏)" type="number" defaultValue={item?.base} min="0" required />
        <TextField name="perKg" label="Գին մեկ կգ-ի համար (֏)" type="number" defaultValue={item?.perKg} min="0" required />
        {item && <label className="check-line"><input name="blocked" type="checkbox" defaultChecked={item.blocked} /> Անջատել սակագինը</label>}
      </>}
      <ErrorNote>{error}</ErrorNote><button className="button primary" disabled={busy}>Պահպանել</button>
    </form>
  </Modal>;
}

export function Reports() {
  const result = useData('/shipments');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [filter, setFilter] = useState('');
  const delayed = (item) => !item.cancelled && item.stage < stages.length - 1 && (Boolean(item.issue && !item.issue.resolvedAt) || Date.now() - new Date(item.createdAt).getTime() > 7 * 86400000);
  const rows = result.data?.filter((item) => {
    const date = item.createdAt.slice(0, 10);
    return (!from || date >= from) && (!to || date <= to) && (!filter || (filter === 'delay' ? delayed(item) : filter === 'delivered' ? item.stage === stages.length - 1 : Boolean(item.paidAt)));
  }) || [];
  const revenue = rows.reduce((total, item) => total + (item.paidAt ? item.amount : 0), 0);
  const delays = rows.filter(delayed).length;
  const series = [
    ['Ընթացքում', rows.filter((item) => !item.cancelled && item.stage < stages.length - 1).length],
    ['Հանձնված', rows.filter((item) => item.stage === stages.length - 1).length],
    ['Չեղարկված', rows.filter((item) => item.cancelled).length],
  ];
  function exportCsv() {
    const table = [['Հետագծման համար', 'Ապրանք', 'Ստեղծվել է', 'Կարգավիճակ', 'Վճարված գումար (֏)', 'Ուշացում'], ...rows.map((item) =>
      [item.number, item.product, item.createdAt, item.cancelled ? 'Չեղարկված է' : stages[item.stage].status, item.paidAt ? item.amount : 0, delayed(item) ? 'Այո' : 'Ոչ'],
    )];
    const escape = (value) => {
      const text = String(value);
      return '"' + (/^[=+\-@\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
    };
    download('\ufeff' + table.map((row) => row.map(escape).join(',')).join('\r\n'), 'traceam-report.csv', 'text/csv;charset=utf-8');
  }
  return <>
    <PageIntro eyebrow="ՎԵՐԼՈՒԾՈՒԹՅՈՒՆ" title="Հաշվետվություններ" description="Դիտեք պատվերների ծավալը, ստացված վճարումները և ուշացումները։"><button className="button primary" type="button" onClick={exportCsv} disabled={!result.data || from && to && from > to}><Download size={17} /> Արտահանել CSV</button></PageIntro>
    <div className="panel report-filters">
      <TextField label="Սկսած" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
      <TextField label="Մինչև" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
      <TextField label="Պատվերների տեսակ"><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">Բոլորը</option><option value="delay">Ուշացած</option><option value="delivered">Հանձնված</option><option value="paid">Վճարված</option></select></TextField>
    </div>
    {result.loading && <Loading />}
    <ErrorNote>{result.error}</ErrorNote>
    {result.data && <>
      <div className="metrics">{[[CreditCard, 'Ստացված վճարումներ', dram(revenue)], [Truck, 'Պատվերներ', rows.length], [CircleAlert, 'Ուշացած', delays]].map(([Icon, label, value]) =>
        <article className="panel metric" key={label}><span className="square-icon"><Icon size={20} /></span><small>{label}</small><strong>{value}</strong></article>,
      )}</div>
      <section className="panel report-chart"><h2><ChartNoAxesCombined size={22} /> Պատվերներն ըստ կարգավիճակի</h2>
        {rows.length ? <ul>{series.map(([label, count]) => <li key={label}><span>{label}</span><progress max={rows.length} value={count} aria-label={label} /><strong>{count}</strong></li>)}</ul> : <Empty>Այս զտիչներով տվյալներ չկան։</Empty>}
        <p>Ուշացած են համարվում բաց խնդիր ունեցող կամ յոթ օրից ավելի ընթացքի մեջ գտնվող առաքումները։</p>
      </section>
    </>}
  </>;
}
