// /api/live e /api/consumi: lettura e aggregazione dei dati

import { Router } from 'express';
import { db, leggi, errore } from '../db.js';
import { attiva, potenzaTipica, MODALITA } from '../simulatore.js';

const router = Router();

const GIORNI = { giorno: 1, settimana: 7, mese: 30 };
const PREZZO_KWH = 0.2726;
const CO2_KWH = 0.4;
const BUCO_MAX = 15 * 60_000;


// inizio del periodo richiesto (mezzanotte di oggi, di 6 o di 29 giorni fa)

function intervallo(periodo = 'settimana') {
  if (!Object.hasOwn(GIORNI, periodo)) throw errore(400, 'Periodo non valido: usare giorno, settimana o mese');

  const inizio = new Date();

  inizio.setHours(0, 0, 0, 0);
  inizio.setDate(inizio.getDate() - GIORNI[periodo] + 1);

  return { periodo, giorni: GIORNI[periodo], inizio };
}


// totale di potenza per istante di lettura

const totali = (da, limite = -1) => db.prepare(`
  SELECT timestamp, ROUND(SUM(potenza_w), 1) AS totale_w FROM letture
  WHERE timestamp >= ? GROUP BY timestamp ORDER BY timestamp DESC LIMIT ?`).all(da, limite).reverse();


// energia in kwh per dispositivo e fascia
// ogni lettura dura fino alla successiva dello stesso dispositivo, al massimo 15 minuti

const energia = (da, a, formato) => db.prepare(`
  WITH intervalli AS (
    SELECT dispositivo_id, timestamp, potenza_w * MIN(
      LEAD(timestamp, 1, timestamp) OVER (PARTITION BY dispositivo_id ORDER BY timestamp) - timestamp, ?
    ) / 3600000000.0 AS kwh
    FROM letture WHERE timestamp >= ? AND timestamp < ?
  )
  SELECT dispositivo_id, strftime(?, timestamp / 1000, 'unixepoch', 'localtime') AS fascia, SUM(kwh) AS kwh
  FROM intervalli GROUP BY dispositivo_id, fascia`).all(BUCO_MAX, da, a, formato);

const somma = (rows) => rows.reduce((s, r) => s + r.kwh, 0);


// una voce per ogni fascia del periodo (ora o giorno), anche quelle senza dati

function costruisciSerie(periodo, giorni, inizio, rows) {
  const oraria = periodo === 'giorno';
  const due = (n) => String(n).padStart(2, '0');
  const serie = [];
  const t = new Date(inizio);

  for (let i = 0; i < (oraria ? new Date().getHours() + 1 : giorni); i++) {
    // chiave uguale a quella restituita dalla query (ora "07" oppure data "2026-12-04")
    const chiave = oraria ? due(i) : `${t.getFullYear()}-${due(t.getMonth() + 1)}-${due(t.getDate())}`;
    const nomeGiorno = t.toLocaleDateString('it-IT', { weekday: 'short' });
    const etichetta = oraria ? `${chiave}h`
      : periodo === 'settimana' ? nomeGiorno[0].toUpperCase() + nomeGiorno.slice(1) : `${t.getDate()}/${t.getMonth() + 1}`;

    serie.push({ etichetta, kwh: somma(rows.filter((r) => r.fascia === chiave)) });

    if (!oraria) t.setDate(t.getDate() + 1);
  }

  return serie;
}


// stato attuale: ultima lettura di ogni dispositivo, con la potenza prevista dalla sua firma

router.get('/live', (req, res) => {
  const list = db.prepare(`
    SELECT d.*, COALESCE(l.potenza_w, 0) AS potenza_w, l.modalita, l.timestamp
    FROM dispositivi d LEFT JOIN letture l ON l.id =
      (SELECT id FROM letture WHERE dispositivo_id = d.id ORDER BY timestamp DESC, id DESC LIMIT 1)
    ORDER BY d.id`).all();

  res.json({
    dispositivi: list.map((d) => ({
      ...d,
      firma: Object.fromEntries(MODALITA.map((m) => [m, potenzaTipica(d, m)])),
    })),
    totale_w: Math.round(list.reduce((s, d) => s + d.potenza_w, 0)),
    soglia_w: leggi('soglia'),
    andamento: totali(0, 40),
    simulazione: attiva(),
  });
});


// riepilogo del periodo: totale, spesa, andamento, dettaglio per dispositivo e confronto col periodo precedente

router.get('/consumi', (req, res) => {
  const { periodo, giorni, inizio } = intervallo(req.query.periodo);
  const adesso = Date.now();
  const rows = energia(inizio.getTime(), adesso + 1, periodo === 'giorno' ? '%H' : '%Y-%m-%d');
  const serie = costruisciSerie(periodo, giorni, inizio, rows);

  // consumo e costo di ogni dispositivo, dal più al meno energivoro
  const dettaglio = db.prepare('SELECT id, nome, tipo, icona FROM dispositivi').all()
    .map((d) => {
      const kwh = somma(rows.filter((r) => r.dispositivo_id === d.id));

      return { ...d, kwh, costo: kwh * PREZZO_KWH };
    })
    .sort((a, b) => b.kwh - a.kwh);

  // stesso arco di tempo, spostato indietro di un periodo
  const spostamento = giorni * 86_400_000;
  const precedente = somma(energia(inizio.getTime() - spostamento, adesso - spostamento, '%Y'));
  const totale = somma(rows);

  res.json({
    periodo,
    totale_kwh: totale,
    costo: totale * PREZZO_KWH,
    co2_kg: totale * CO2_KWH,
    variazione: precedente > 0 ? Math.round(((totale - precedente) / precedente) * 100) : null,
    serie,
    dispositivi: dettaglio,
  });
});

export default router;
