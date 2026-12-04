// dashboard: indicatori del mese, grafico selezionabile e avvisi, aggiornati con il polling

import { api, ripeti, numero, euro, esc, grafico } from './comune.js';

const $ = (id) => document.getElementById(id);

let live = null;
let periodo = null;
let vista = 'settimana';


// ricava gli avvisi dai dati in tempo reale: consumo oltre soglia e dispositivi in stand-by

function avvisi({ dispositivi, totale_w, soglia_w }) {
  const lista = [];

  if (totale_w > soglia_w) {
    const primo = [...dispositivi].sort((a, b) => b.potenza_w - a.potenza_w)[0];

    lista.push({ allarme: true, titolo: 'Consumo eccessivo rilevato', testo: `Stai assorbendo ${numero(totale_w)} W, oltre la soglia di ${numero(soglia_w)} W. Il carico maggiore è ${primo.nome} (${numero(primo.potenza_w)} W).` });
  } else {
    lista.push({ titolo: 'Consumo nella norma', testo: `Potenza attuale ${numero(totale_w)} W, entro la soglia di ${numero(soglia_w)} W.` });
  }

  const inAttesa = dispositivi.filter((d) => d.modalita === 'standby');

  if (inAttesa.length) {
    const residuo = inAttesa.reduce((sum, d) => sum + d.potenza_w, 0);

    lista.push({ allarme: true, titolo: 'Dispositivi in stand-by', testo: `${inAttesa.map((d) => d.nome).join(', ')}: ${numero(residuo, 1)} W di consumo residuo.` });
  } else {
    lista.push({ titolo: 'Nessun dispositivo in stand-by', testo: 'Nessun consumo residuo, nessun intervento necessario.' });
  }

  return lista;
}


// disegna il grafico: potenza istantanea (w) nella vista "live", energia (kwh) negli altri casi

function mostraGrafico() {
  if (vista === 'live' && live) {
    grafico($('grafico'), {
      etichette: live.andamento.map((p) => new Date(p.timestamp).toLocaleTimeString('it-IT')),
      valori: live.andamento.map((p) => p.totale_w),
      unita: 'W',
      serie: 'Potenza (W)',
    });
  } else if (vista !== 'live' && periodo) {
    grafico($('grafico'), {
      etichette: periodo.serie.map((s) => s.etichetta),
      valori: periodo.serie.map((s) => s.kwh),
      unita: 'kWh',
      serie: 'Consumo (kWh)',
    });
  }
}


// potenza attuale, avvisi e (se la vista è "live") grafico: ogni 3 secondi

async function caricaLive() {
  live = await api('/live');
  $('live').innerHTML = `<span class="pallino${live.simulazione ? ' on' : ''}"></span>Adesso: <strong class="nero">${numero(live.totale_w)} W</strong>`;

  const list = avvisi(live);

  $('avvisi').innerHTML = list.map((a) => `
    <div class="avviso${a.allarme ? '' : ' ok'}">
      <span class="emoji">${a.allarme ? '⚠️' : '✅'}</span>
      <div><h4>${a.titolo}</h4><p>${esc(a.testo)}</p></div>
    </div>`).join('');
  $('punto').hidden = !list.some((a) => a.allarme);

  if (vista === 'live') mostraGrafico();
}


// indicatori del mese: consumo, spesa e variazione rispetto al mese precedente

async function caricaMese() {
  const mese = await api('/consumi?periodo=mese');

  $('valore-consumo').textContent = `${numero(mese.totale_kwh)} kWh`;
  $('valore-spesa').textContent = euro(mese.costo);

  for (const id of ['badge-consumo', 'badge-spesa']) {
    const badge = $(id);

    badge.hidden = mese.variazione === null;
    badge.textContent = `${mese.variazione > 0 ? '+' : ''}${mese.variazione}%`;
    badge.classList.toggle('rosso', mese.variazione > 0);
  }
}


// dati del grafico per giorno, settimana o mese

async function caricaPeriodo() {
  if (vista === 'live') return;

  const scelta = vista;
  const res = await api(`/consumi?periodo=${scelta}`);

  // nel frattempo è stato scelto un altro periodo
  if (scelta !== vista) return;

  periodo = res;
  mostraGrafico();
}


$('vista').addEventListener('change', (e) => {
  vista = e.target.value;
  periodo = null;

  mostraGrafico();
  caricaPeriodo().catch(() => {});
});


// dopo un cambio di modalità dall'ingranaggio ricarica subito tutti i dati

window.addEventListener('modalita', () => {
  caricaLive().catch(() => {});
  caricaMese().catch(() => {});
  caricaPeriodo().catch(() => {});
});

ripeti(caricaLive, 3000);
ripeti(caricaMese, 15000);
ripeti(caricaPeriodo, 15000);
