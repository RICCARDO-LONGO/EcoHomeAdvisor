// funzioni condivise dalle pagine: api, formattazione e grafico a barre


// chiama le api del backend e restituisce il json, lancia un errore se la risposta non è valida

export async function api(url, method = 'GET', body) {
  const res = await fetch(`/api${url}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) throw new Error(data?.errore ?? 'Server non raggiungibile');

  return data;
}


// azione richiesta dall'utente: se fallisce mostra il messaggio e restituisce false

export async function invia(url, method, body) {
  try {
    const data = await api(url, method, body);

    return data ?? true;
  } catch (err) {
    window.alert(err.message);

    return false;
  }
}


// esegue subito la funzione e poi la ripete ogni "ms" millisecondi (polling)

export function ripeti(fn, ms) {
  const esegui = () => Promise.resolve(fn()).catch(() => {});

  esegui();
  setInterval(esegui, ms);
}


// neutralizza i caratteri html nei testi inseriti dall'utente (nomi dei dispositivi)

const CARATTERI = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => CARATTERI[c]);


// formati italiani: 1.234,5 e 12,30 €

export const numero = (n, decimali = 0) =>
  n.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali, useGrouping: 'always' });

export const euro = (n) => `${numero(n, 2)} €`;

export const ICONE = {
  condizionatore: '❄️', frigorifero: '🧊', scaldabagno: '🚿', lavatrice: '🌀',
  forno: '🔥', lavastoviglie: '🍽️', televisore: '📺', lampadina: '💡',
};

const cache = new WeakMap();


// estremo superiore "tondo" dell'asse verticale

function massimo(values) {
  const max = Math.max(...values, 0);

  if (!max) return 1;

  const step = 10 ** Math.floor(Math.log10(max)) / 2;

  return Math.ceil(max / step) * step;
}


// box: elemento con classe "grafico", serie: nome mostrato in legenda (facoltativo)

export function grafico(box, { etichette, valori, unita, serie }) {
  cache.set(box, { etichette, valori, unita, serie });
  disegna(box);
}


// disegna le barre sul canvas del contenitore, adattandole alla sua larghezza

function disegna(box) {
  const d = cache.get(box);

  if (!d) return;

  let canvas = box.querySelector('canvas');

  if (!canvas) {
    box.innerHTML = '<canvas></canvas><div class="suggerimento" hidden></div>';
    canvas = box.querySelector('canvas');
    canvas.addEventListener('mousemove', (e) => suggerimento(box, e));
    canvas.addEventListener('mouseleave', () => { box.querySelector('.suggerimento').hidden = true; });
  }

  // il canvas ha una risoluzione maggiore sugli schermi ad alta densità, per non sfocare
  const w = box.clientWidth, h = box.clientHeight, ratio = window.devicePixelRatio || 1;

  canvas.width = w * ratio;
  canvas.height = h * ratio;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const c = canvas.getContext('2d');

  c.scale(ratio, ratio);
  c.font = '12px "Helvetica Neue", Helvetica, Arial, sans-serif';

  // margini e dimensioni delle barre, salvati per il suggerimento al passaggio del mouse
  const lati = 8, sopra = d.serie ? 36 : 12, sotto = 28;
  const n = d.valori.length, larghezza = (w - 2 * lati) / n, altezza = h - sopra - sotto, max = massimo(d.valori);

  box.geometria = { lati, larghezza, n, sopra, altezza, max };

  // legenda
  if (d.serie) {
    const x0 = (w - (48 + c.measureText(d.serie).width)) / 2;

    c.fillStyle = '#16a34a';
    c.fillRect(x0, 10, 40, 12);
    c.fillStyle = '#666';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(d.serie, x0 + 48, 16);
  }

  // barre ed etichette, saltandone alcune se sono troppo fitte
  c.textAlign = 'center';
  c.textBaseline = 'top';

  const skip = Math.ceil(36 / larghezza);

  for (let i = 0; i < n; i++) {
    const alt = (d.valori[i] / max) * altezza, x = lati + i * larghezza + larghezza * 0.26;

    c.fillStyle = '#16a34a';
    c.beginPath();
    c.roundRect(x, sopra + altezza - alt, larghezza * 0.48, alt, [4, 4, 0, 0]);
    c.fill();

    if (i % skip === 0) {
      c.fillStyle = '#666';
      c.fillText(d.etichette[i], lati + (i + 0.5) * larghezza, h - sotto + 8);
    }
  }
}


// mostra il valore della barra sotto il mouse

function suggerimento(box, e) {
  const d = cache.get(box), g = box.geometria, tip = box.querySelector('.suggerimento');
  const i = Math.floor((e.offsetX - g.lati) / g.larghezza);

  if (i < 0 || i >= g.n) {
    tip.hidden = true;
    return;
  }

  tip.hidden = false;
  tip.textContent = `${d.etichette[i]}: ${numero(d.valori[i], 2)} ${d.unita}`;
  tip.style.left = `${g.lati + (i + 0.5) * g.larghezza}px`;
  tip.style.top = `${g.sopra + g.altezza - (d.valori[i] / g.max) * g.altezza}px`;
}

window.addEventListener('resize', () => document.querySelectorAll('.grafico').forEach(disegna));
