// ingranaggio presente in tutte le pagine: pannello per cambiare in tempo reale la modalità degli elettrodomestici
// quando una modalità cambia, lancia l'evento "modalita" sulla window e le pagine attive si aggiornano

import { api, invia, esc, numero, ICONE } from './comune.js';

const MODALITA = { acceso: 'Acceso', spento: 'Spento', standby: 'Stand-by', eco: 'Eco' };

document.body.insertAdjacentHTML('beforeend', `
  <div class="sfondo destra-a" id="sfondo-pannello" hidden>
    <div class="drawer" role="dialog" aria-label="Impostazioni">
      <div class="drawer-testa">
        <div><h3 class="scheda-titolo">Impostazioni</h3><p class="xs grigio">Modalità degli elettrodomestici</p></div>
        <button class="chiudi" aria-label="Chiudi">✕</button>
      </div>
      <div class="drawer-corpo" id="corpo-pannello"><p class="attesa">Caricamento…</p></div>
      <div style="padding:20px;border-top:1px solid #e5e7eb"><a href="simulazione.html" class="semi sm" style="color:#15803d">🧪 Apri la pagina di simulazione</a></div>
    </div>
  </div>`);

const sfondo = document.getElementById('sfondo-pannello');
const corpo = document.getElementById('corpo-pannello');
let timer;


// legge i dispositivi dal server e ridisegna l'elenco con i pulsanti delle modalità

async function carica() {
  try {
    const { dispositivi } = await api('/live');

    corpo.innerHTML = dispositivi.map((d) => `
      <div class="modifica">
        <div class="riga g3">
          <span class="disp-ico">${ICONE[d.tipo]}</span>
          <span class="semi nero sm" style="flex:1">${esc(d.nome)}</span>
          <span class="xs grigio">${numero(d.potenza_w)} W</span>
        </div>
        <div class="modalita">${Object.entries(MODALITA).map(([m, nome]) =>
          `<button data-id="${d.id}" data-modalita="${m}" title="${numero(d.firma[m], 1)} W" aria-pressed="${d.stato === m}" class="${d.stato === m ? 'on' : ''}">${nome}</button>`).join('')}
        </div>
      </div>`).join('');
  } catch (err) {
    corpo.innerHTML = `<p class="errore">${esc(err.message)}</p>`;
  }
}

function chiudi() {
  sfondo.hidden = true;
  clearInterval(timer);
}


// il pannello si aggiorna ogni 3 secondi finché resta aperto

document.getElementById('ingranaggio').addEventListener('click', () => {
  sfondo.hidden = false;
  carica();
  timer = setInterval(carica, 3000);
});

sfondo.addEventListener('click', (e) => {
  if (e.target === sfondo) chiudi();
});

sfondo.querySelector('.chiudi').addEventListener('click', chiudi);


// salva la modalità scelta nel database (il server registra subito una nuova lettura) e avvisa la pagina

corpo.addEventListener('click', async (e) => {
  const button = e.target.closest('button');

  if (!button) return;

  if (await invia(`/dispositivi/${button.dataset.id}/modalita`, 'PUT', { modalita: button.dataset.modalita })) {
    carica();
    window.dispatchEvent(new Event('modalita'));
  }
});
