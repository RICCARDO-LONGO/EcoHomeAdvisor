// server express: serve le pagine del frontend e le api rest in json sulla porta 3001

import express from 'express';
import { fileURLToPath } from 'node:url';
import dispositivi from './routes/dispositivi.js';
import consumi from './routes/consumi.js';
import { errore } from './db.js';
import { avvia } from './simulatore.js';

const app = express();

app.use(express.json());


// api e pagine statiche

app.use('/api/dispositivi', dispositivi);
app.use('/api', consumi);
app.use('/api', (req, res, next) => next(errore(404, 'Risorsa non trovata')));
app.use(express.static(fileURLToPath(new URL('../frontend', import.meta.url))));


// gestore unico degli errori: status code e messaggio chiaro

app.use((err, req, res, next) => {
  const status = err.status ?? 500;

  if (status === 500) console.error(err);

  const messaggio = err.type === 'entity.parse.failed' ? 'JSON non valido'
    : status === 500 ? 'Errore interno del server' : err.message;

  res.status(status).json({ errore: messaggio });
});


// le letture simulate vengono generate in continuo finché il server è acceso

avvia();

app.listen(3001, '127.0.0.1', (err) => {
  if (err) throw err;
});
