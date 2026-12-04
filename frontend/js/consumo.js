// pagina consumo: riepilogo per periodo, andamento, classifica dei dispositivi e loro gestione

import { api, invia, ripeti, numero, euro, esc, grafico, ICONE } from './comune.js';

const box = document.getElementById('consumi');

let periodo = 'mese';
let data = null;


// disegna riepilogo, grafico ed elenco dei dispositivi

function mostra() {
  const massimo = data.dispositivi[0]?.kwh || 1;

  box.innerHTML = `
    <div class="griglia tre-sm">
      <div class="scheda p5"><p class="etichetta">Consumo totale</p><h3 class="valore">${numero(data.totale_kwh, 1)} kWh</h3></div>
      <div class="scheda p5"><p class="etichetta">Dispositivi monitorati</p><h3 class="valore">${data.dispositivi.length}</h3></div>
      <div class="scheda p5"><p class="etichetta">Spesa stimata</p><h3 class="valore">${euro(data.costo)}</h3></div>
    </div>

    <div class="scheda p6">
      <h3 class="scheda-titolo m1">Andamento del periodo</h3>
      <p class="xs grigio m4">Energia consumata (kWh) · CO₂ emessa: ${numero(data.co2_kg, 1)} kg</p>
      <div class="grafico"></div>
    </div>

    <div class="scheda p6">
      <div class="testa-elenco">
        <div>
          <h3 class="scheda-titolo">Dispositivi che consumano di più</h3>
          <p class="xs grigio">Ordinati per consumo energetico</p>
        </div>
        <button class="btn" id="gestisci">+ Aggiungi / Rimuovi</button>
      </div>
      <div class="scorri"><div class="elenco">${data.dispositivi.map((d) => {
        const quota = (d.kwh / massimo) * 100;
        const fine = quota > 80 ? '#f97316' : quota > 45 ? '#fb923c' : '#eab308';

        return `
        <div class="disp">
          <div class="disp-ico">${ICONE[d.tipo]}</div>
          <div class="disp-nome">${esc(d.nome)}</div>
          <div class="prog"><div style="width:${quota}%;background:linear-gradient(to right,#22c55e,${fine})"></div></div>
          <div class="disp-valori"><div class="grassetto nero sm">${numero(d.kwh, 1)} kWh</div><div class="xs grigio">${euro(d.costo)}</div></div>
          <button class="cestino" data-id="${d.id}" data-nome="${esc(d.nome)}" aria-label="Rimuovi ${esc(d.nome)}">🗑️</button>
        </div>`;
      }).join('')}</div></div>
    </div>`;

  grafico(box.querySelector('.grafico'), {
    etichette: data.serie.map((s) => s.etichetta),
    valori: data.serie.map((s) => s.kwh),
    unita: 'kWh',
  });

  aggiornaGestione();
}


// scarica i consumi del periodo scelto e ridisegna la pagina

async function carica() {
  const scelto = periodo;

  try {
    const res = await api(`/consumi?periodo=${scelto}`);

    // nel frattempo è stato scelto un altro periodo
    if (scelto !== periodo) return;

    data = res;
    mostra();
  } catch (err) {
    if (!data) box.innerHTML = `<p class="errore">${esc(err.message)}</p>`;
  }
}


// rimuove un dispositivo (e le sue letture) dopo conferma

async function rimuovi(id, nome) {
  if (window.confirm(`Rimuovere "${nome}" e tutte le sue letture?`) && await invia(`/dispositivi/${id}`, 'DELETE')) carica();
}


// finestra per aggiungere e rimuovere dispositivi

document.body.insertAdjacentHTML('beforeend', `
  <div class="sfondo centro-a" id="sfondo-gestione" hidden>
    <div class="finestra" role="dialog" aria-label="Aggiungi o rimuovi dispositivi">
      <div class="spazio m4">
        <h3 class="scheda-titolo">Aggiungi o rimuovi dispositivi</h3>
        <button class="chiudi" aria-label="Chiudi">✕</button>
      </div>
      <form class="form">
        <input class="campo" name="nome" required maxlength="40" placeholder="Nome (es. Frigorifero cantina)" aria-label="Nome">
        <select class="campo" name="tipo" aria-label="Tipo"></select>
        <button class="btn largo">+ Aggiungi</button>
      </form>
      <div id="rimozione"></div>
    </div>
  </div>`);

const sfondo = document.getElementById('sfondo-gestione');
const form = sfondo.querySelector('form');


// aggiorna l'elenco dei dispositivi rimovibili nella finestra

function aggiornaGestione() {
  document.getElementById('rimozione').innerHTML = (data?.dispositivi ?? []).map((d) => `
    <div class="voce-gestione">
      <span class="disp-ico">${ICONE[d.tipo]}</span>
      <span class="sm nero" style="flex:1">${esc(d.nome)}</span>
      <button class="cestino" data-id="${d.id}" data-nome="${esc(d.nome)}" aria-label="Rimuovi ${esc(d.nome)}">🗑️</button>
    </div>`).join('');
}


// filtri del periodo

document.getElementById('filtri').addEventListener('click', (e) => {
  const button = e.target.closest('button');

  if (!button) return;

  periodo = button.dataset.periodo;
  document.querySelectorAll('#filtri button').forEach((b) => b.classList.toggle('on', b === button));
  carica();
});


// apertura della finestra (con i tipi disponibili) e cestino nell'elenco

box.addEventListener('click', (e) => {
  if (e.target.closest('#gestisci')) {
    sfondo.hidden = false;

    api('/dispositivi/tipi').then((tipi) => {
      form.tipo.innerHTML = tipi.map((t) => `<option value="${t.tipo}">${esc(t.nome)} (${numero(t.potenza_max_w)} W)</option>`).join('');
    }).catch(() => {});
  }

  const cestino = e.target.closest('.cestino');

  if (cestino) rimuovi(cestino.dataset.id, cestino.dataset.nome);
});


// chiusura della finestra e cestino nella finestra

sfondo.addEventListener('click', (e) => {
  if (e.target === sfondo || e.target.closest('.chiudi')) sfondo.hidden = true;

  const cestino = e.target.closest('.cestino');

  if (cestino) rimuovi(cestino.dataset.id, cestino.dataset.nome);
});


// aggiunta di un nuovo dispositivo

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (await invia('/dispositivi', 'POST', Object.fromEntries(new FormData(form)))) {
    form.reset();
    carica();
  }
});


// dopo un cambio di modalità dall'ingranaggio ricarica subito, poi ogni 15 secondi

window.addEventListener('modalita', carica);
ripeti(carica, 15000);
