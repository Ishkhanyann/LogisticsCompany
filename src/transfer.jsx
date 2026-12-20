import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Download, Fingerprint, KeyRound, LoaderCircle, LocateFixed, QrCode, ScanLine, ShieldCheck, Upload } from 'lucide-react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { roleLabels, stagePlace, stages } from '../shared/domain';
import { api, dateLabel, ErrorNote, Modal, TextField } from './common';
import { t } from './i18n';

async function labelFor(number) {
  const base = window.location.origin + window.location.pathname;
  return QRCode.toDataURL(base + '#/tracking?number=' + number, { width: 384, margin: 2, color: { dark: '#102f26', light: '#ffffff' } });
}

export function QrLabel({ shipment, close }) {
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { labelFor(shipment.number).then(setImage).catch(() => setError('Չհաջողվեց ստեղծել QR պիտակը։')); }, [shipment.number]);
  return <Modal title={t('Փաթեթի QR պիտակ')} close={close}>
    <div className="qr-label">
      {image && <img src={image} width="216" height="216" alt={t('QR պիտակ {number}', { number: shipment.number })} />}
      <strong>{t(shipment.product)}</strong><code>{shipment.number} · {shipment.batchId}</code>
      <span>{t('{weight} կգ', { weight: shipment.weight })} · {t('{size} սմ', { size: shipment.length + ' × ' + shipment.width + ' × ' + shipment.height })}</span>
    </div>
    <ErrorNote>{error}</ErrorNote>
    {image && <a className="button primary" href={image} download={shipment.number + '.png'}><Download size={17} /> {t('Ներբեռնել QR կոդը')}</a>}
  </Modal>;
}

function detectQr(source) {
  const canvas = document.createElement('canvas');
  const width = source.videoWidth || source.naturalWidth;
  const height = source.videoHeight || source.naturalHeight;
  if (!width || !height) return null;
  const ratio = Math.min(1, 1000 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(pixels.data, pixels.width, pixels.height)?.data;
}

function extractNumber(payload) {
  try {
    const decoded = new URL(payload);
    return new URLSearchParams(decoded.hash.split('?')[1]).get('number') || new URLSearchParams(decoded.search).get('number') || '';
  } catch { return payload; }
}

export function TransferModal({ shipment, mode, user, close, onUpdate }) {
  const [scanned, setScanned] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mining, setMining] = useState(false);
  const next = stages[shipment.stage + 1];
  const target = stagePlace(shipment.stage + 1, shipment.origin);
  const [coords, setCoords] = useState(shipment.pending?.coords || target.coords);
  const video = useRef();
  const streamRef = useRef();

  async function record(payload) {
    setError('');
    try {
      if (!payload) throw new Error('Նկարում QR կոդ չի գտնվել։ Փորձեք ավելի հստակ նկար։');
      const result = await api('/shipments/' + shipment.number + '/scan', { code: extractNumber(payload) });
      setScanned(result.scanToken);
    } catch (failure) { setError(failure.message); }
  }

  useEffect(() => {
    if (!cameraOpen) return;
    let active = true;
    const timer = window.setInterval(() => {
      const decoded = video.current?.readyState >= 2 && detectQr(video.current);
      if (active && decoded) {
        window.clearInterval(timer);
        setCameraOpen(false);
        record(decoded);
      }
    }, 260);
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        video.current.srcObject = stream;
        await video.current.play();
      } catch {
        if (active) { setError('Տեսախցիկը հասանելի չէ։ Կարող եք վերբեռնել QR կոդի նկարը։'); setCameraOpen(false); }
      }
    }
    start();
    return () => { active = false; window.clearInterval(timer); streamRef.current?.getTracks().forEach((track) => track.stop()); };
  }, [cameraOpen]);

  async function scanImage(url) {
    const image = new Image();
    image.src = url;
    try { await image.decode(); await record(detectQr(image)); }
    catch { setError('Չհաջողվեց կարդալ նկարը։'); }
  }

  function locate() {
    setError('');
    if (!navigator.geolocation) { setError('Տեղորոշումը հասանելի չէ։'); return; }
    navigator.geolocation.getCurrentPosition((position) => {
      setCoords([Number(position.coords.longitude.toFixed(5)), Number(position.coords.latitude.toFixed(5))]);
    }, () => setError('Տեղորոշումը չհաջողվեց։ Կարող եք մուտքագրել GPS կոորդինատները։'), { timeout: 7000 });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (mode === 'receive') setMining(true);
    try {
      const response = await api('/shipments/' + shipment.number + '/' + mode, {
        password: data.password, note: data.note, scanToken: scanned, pendingId: shipment.pending?.id, coords: coords.map(Number),
      });
      if (mode === 'receive') await new Promise((resolve) => window.setTimeout(resolve, 1250));
      onUpdate(response, mode === 'receive' ? 'Փոխանցումը հաստատվեց։ Նոր իրադարձությունը հայտնվել է քարտեզում։' : 'Առաջին ստորագրությունը գրանցվեց։ Սպասում է ընդունողի հաստատմանը։');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setMining(false); }
  }

  return <Modal title={mode === 'receive' ? t('Հաստատել ընդունումը') : t('Ստորագրել ուղարկումը')} close={busy ? () => {} : close}>
    {mining ? <div className="mining" aria-live="polite"><div><LoaderCircle size={34} className="spin" /></div><h3 lang="en">Mining Transaction...</h3><p>{t('Ստեղծվում է փոխանցման նոր բլոկը։')}</p></div>
      : <form onSubmit={submit} className="standard-form modal-form">
        <div className="transfer-target"><span className="square-icon"><ScanLine size={22} /></span><div><strong>{shipment.number}</strong><small>{t(next.label)} · {t(target.name)}</small></div></div>
        {!scanned ? <div className="scan-box">
          {cameraOpen ? <video ref={video} muted playsInline /> : <QrCode size={45} />}
          <strong>{t('Սկանավորեք փաթեթի QR պիտակը')}</strong>
          <div className="inline-actions">
            <button type="button" className="button outline" onClick={() => setCameraOpen(!cameraOpen)}><Camera size={17} />{cameraOpen ? t('Անջատել տեսախցիկը') : t('Միացնել տեսախցիկը')}</button>
            <label className="button outline image-upload"><Upload size={17} /> {t('Վերբեռնել QR նկարը')}<input type="file" aria-label={t('Վերբեռնել QR նկարը')} accept="image/*" onChange={async (event) => {
              const file = event.target.files[0];
              if (!file) return;
              setCameraOpen(false);
              const url = URL.createObjectURL(file);
              await scanImage(url);
              URL.revokeObjectURL(url);
            }} /></label>
          </div>
          {/^TRC-AM-1048[234]$/.test(shipment.number) && <button type="button" className="text-link" onClick={async () => {
            setCameraOpen(false);
            await scanImage(await labelFor(shipment.number));
          }}>{t('Սկանավորել փորձնական QR կոդը')}</button>}
        </div> : <>
          <p className="signature-result"><Check size={18} /> {t('QR կոդը հաստատված է')}</p>
          <div className="multisig"><span><Fingerprint size={17} /> {shipment.pending ? t(roleLabels[shipment.pending.role]) : t(user.name)}</span><span>{shipment.pending ? t('Ստորագրված է') : t('1-ին ստորագրություն')}</span><span><KeyRound size={17} /> {shipment.pending ? t(user.name) : t(roleLabels[next.role])}</span><span>{shipment.pending ? t('2-րդ ստորագրություն') : t('Սպասելու է հաստատման')}</span></div>
          {mode === 'dispatch' ? <>
            <div className="form-grid">
              <TextField label={t('Լայնություն · GPS')} type="number" step="any" value={coords[1]} min="-90" max="90" required onChange={(event) => setCoords([coords[0], event.target.value])} />
              <TextField label={t('Երկայնություն · GPS')} type="number" step="any" value={coords[0]} min="-180" max="180" required onChange={(event) => setCoords([event.target.value, coords[1]])} />
            </div>
            <button className="text-link" type="button" onClick={locate}><LocateFixed size={17} /> {t('Օգտագործել իմ տեղադրությունը')}</button>
            <TextField label={t('Նշում (ըստ ցանկության)')} name="note" maxLength={300} />
          </> : <p className="form-hint">GPS · {coords[1].toFixed(4)}, {coords[0].toFixed(4)} · {dateLabel(shipment.pending.time)}</p>}
          <TextField label={t('Գաղտնաբառ՝ թվային ստորագրության համար')} name="password" type="password" autoComplete="current-password" required />
          <button className="button primary" type="submit" disabled={busy}><ShieldCheck size={18} /> {mode === 'receive' ? t('Հաստատել ընդունումը') : t('Ստորագրել ուղարկումը')}</button>
        </>}
        <ErrorNote>{error}</ErrorNote>
      </form>}
  </Modal>;
}
