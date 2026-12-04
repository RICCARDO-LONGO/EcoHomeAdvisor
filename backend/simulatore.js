// simulazione del dispositivo di misura: profili di firma predefiniti e generazione delle letture
// non c'è alcun riconoscimento reale: ogni lettura nasce già associata al proprio elettrodomestico

import { db, dispositivi } from './db.js';

export const MODALITA = ['acceso', 'spento', 'standby', 'eco'];


// firma di ogni tipo: potenza tipica (w) e abitudini d'uso, usate solo per lo storico
// uso = fasce orarie [inizio, fine), prob = probabilità d'uso in fascia, riposo = modalità fuori uso

export const PROFILI = {
  condizionatore: { nome: 'Climatizzatore', icona: 'fa-snowflake', max: 1200, standby: 5, uso: [[14, 17], [22, 24]], prob: 0.6, riposo: 'spento' },
  frigorifero: { nome: 'Frigorifero', icona: 'fa-cube', max: 150, standby: 40, uso: [[0, 24]], prob: 1, riposo: 'standby' },
  scaldabagno: { nome: 'Scaldabagno', icona: 'fa-shower', max: 1500, standby: 3, uso: [[6, 8], [19, 21]], prob: 0.6, riposo: 'standby' },
  lavatrice: { nome: 'Lavatrice', icona: 'fa-circle-notch', max: 2000, standby: 2, uso: [[9, 11]], prob: 0.4, riposo: 'spento' },
  forno: { nome: 'Forno', icona: 'fa-fire', max: 2200, standby: 3, uso: [[12, 13], [19, 20]], prob: 0.6, riposo: 'spento' },
  lavastoviglie: { nome: 'Lavastoviglie', icona: 'fa-utensils', max: 1800, standby: 2, uso: [[13, 14], [21, 22]], prob: 0.5, riposo: 'spento' },
  televisore: { nome: 'Televisore', icona: 'fa-tv', max: 120, standby: 2, uso: [[18, 23]], prob: 0.9, riposo: 'standby' },
  lampadina: { nome: 'Lampadina', icona: 'fa-lightbulb', max: 10, standby: 0.5, uso: [[18, 24]], prob: 0.9, riposo: 'spento' },
};


// potenza attesa di un dispositivo in una data modalità

export const potenzaTipica = (d, modalita) =>
  ({ acceso: d.potenza_max_w, spento: 0, standby: d.potenza_standby_w, eco: d.potenza_max_w * 0.5 })[modalita];

const inserisci = db.prepare('INSERT INTO letture (dispositivo_id, timestamp, potenza_w, modalita) VALUES (?, ?, ?, ?)');


// salva una lettura per ogni dispositivo allo stesso istante, con una piccola oscillazione (fino a -4%)

export const registra = db.transaction((istante = Date.now(), list = dispositivi(), modalitaDi = (d) => d.stato) => {
  for (const d of list) {
    const modalita = modalitaDi(d);
    const watt = potenzaTipica(d, modalita) * (0.96 + Math.random() * 0.04);

    inserisci.run(d.id, istante, Math.round(watt * 10) / 10, modalita);
  }
});


// genera lo storico tra due istanti (da, a), una lettura ogni "passoMinuti"
// le letture già presenti nell'intervallo vengono sostituite

export const genera = db.transaction((da, a, passoMinuti) => {
  db.prepare('DELETE FROM letture WHERE timestamp BETWEEN ? AND ?').run(da, a);

  const list = dispositivi();
  const scelte = new Map();
  let count = 0;

  for (let t = da; t <= a; t += passoMinuti * 60_000, count++) {
    const ora = new Date(t).getHours();

    registra(t, list, (d) => {
      // la modalità è decisa una volta per ora, così gli intervalli sono coerenti
      const chiave = `${d.id}-${Math.floor(t / 3_600_000)}`;

      if (!scelte.has(chiave)) {
        const { uso, prob, riposo } = PROFILI[d.tipo];
        const inUso = uso.some(([inizio, fine]) => ora >= inizio && ora < fine) && Math.random() < prob;

        scelte.set(chiave, inUso ? (Math.random() < 0.75 ? 'acceso' : 'eco') : riposo);
      }

      return scelte.get(chiave);
    });
  }

  return count * list.length;
});


// generazione automatica in tempo reale: una lettura ogni 3 secondi

let timer = null;

export const attiva = () => timer !== null;

export function avvia() {
  if (timer) return;

  registra();
  timer = setInterval(registra, 3000);
}
