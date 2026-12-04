// connessione a sqlite, creazione dello schema e funzioni di accesso condivise

import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';


// il database è un singolo file accanto a questo script
export const db = new Database(fileURLToPath(new URL('./dati.db', import.meta.url)));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');


// i timestamp sono in millisecondi (come Date.now())
db.exec(`
  CREATE TABLE IF NOT EXISTS dispositivi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    tipo TEXT NOT NULL,
    icona TEXT NOT NULL,
    potenza_max_w REAL NOT NULL,
    potenza_standby_w REAL NOT NULL,
    stato TEXT NOT NULL DEFAULT 'spento' CHECK (stato IN ('acceso', 'spento', 'standby', 'eco'))
  );

  CREATE TABLE IF NOT EXISTS letture (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dispositivo_id INTEGER NOT NULL REFERENCES dispositivi(id) ON DELETE CASCADE,
    timestamp INTEGER NOT NULL,
    potenza_w REAL NOT NULL,
    modalita TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS letture_dispositivo ON letture (dispositivo_id, timestamp);
  CREATE INDEX IF NOT EXISTS letture_tempo ON letture (timestamp);

  CREATE TABLE IF NOT EXISTS impostazioni (
    chiave TEXT PRIMARY KEY,
    valore TEXT NOT NULL
  );
`);


// elenco dei dispositivi registrati

export const dispositivi = () => db.prepare('SELECT * FROM dispositivi ORDER BY id').all();


// le impostazioni sono salvate come testo json

export function leggi(chiave) {
  const row = db.prepare('SELECT valore FROM impostazioni WHERE chiave = ?').get(chiave);

  return row && JSON.parse(row.valore);
}

export function scrivi(chiave, valore) {
  db.prepare('INSERT INTO impostazioni VALUES (?, ?) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore')
    .run(chiave, JSON.stringify(valore));
}


// errore con status http, intercettato dal gestore in server.js

export const errore = (status, messaggio) => Object.assign(new Error(messaggio), { status });
