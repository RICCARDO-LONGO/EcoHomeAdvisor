// dati iniziali: dispositivi, soglia di potenza e 60 giorni di storico
// non fa nulla se il database è già popolato

import { db, dispositivi, scrivi } from './db.js';
import { PROFILI, genera, registra } from './simulatore.js';

if (dispositivi().length === 0) {
  // un dispositivo per ogni profilo, con lo stato iniziale
  const stati = { frigorifero: 'acceso', condizionatore: 'eco', televisore: 'standby', lampadina: 'acceso' };

  const nuovo = db.prepare(`INSERT INTO dispositivi (nome, tipo, icona, potenza_max_w, potenza_standby_w, stato)
    VALUES (?, ?, ?, ?, ?, ?)`);

  for (const [tipo, p] of Object.entries(PROFILI)) {
    nuovo.run(p.nome, tipo, p.icona, p.max, p.standby, stati[tipo] ?? 'spento');
  }

  scrivi('soglia', 3000);

  // storico dagli ultimi 60 giorni a un minuto fa, una lettura ogni 15 minuti
  const adesso = Date.now();

  genera(adesso - 60 * 86_400_000, adesso - 60_000, 15);
  registra();
}
