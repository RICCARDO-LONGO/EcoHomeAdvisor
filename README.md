# EcoHomeAdvisor

Applicazione web per il monitoraggio dei consumi elettrici domestici.
Frontend in HTML, CSS e JavaScript puri (nessun framework); backend Node.js + Express + SQLite.

## Avvio

Serve Node.js 22 o successivo.

```
npm install
npm run dev
```

Apri http://localhost:3001: lo stesso server fornisce le pagine e le API (`/api`).
Al primo avvio viene creato `backend/dati.db` con 8 elettrodomestici e 60 giorni di storico;
finché il server è acceso, il simulatore aggiunge una lettura per dispositivo ogni 3 secondi.
Per ripartire da zero: fermare il server, eliminare i file `backend/dati.db*` e riavviare.

## Pagine

| Pagina | Stato |
|---|---|
| `index.html` (Dashboard) | attiva, collegata al backend |
| `consumo.html` (Consumo) | attiva, collegata al backend |
| Riconosciuti, Consumi eccessivi, Bollette, Consigli, Sfide Eco, Obiettivi CO₂, Simulazione | statiche (solo HTML e CSS, senza dati; l'unico script è quello dell'ingranaggio) |

L'ingranaggio in alto a destra (presente in tutte le pagine) imposta la modalità di ogni elettrodomestico:
acceso, spento, stand-by, eco.

## Struttura

```
backend/
  server.js        server Express: pagine statiche, API, errori, avvio del simulatore
  db.js            schema SQLite e funzioni di accesso
  simulatore.js    profili di firma e generazione delle letture
  seed.js          dati iniziali
  routes/          dispositivi.js, consumi.js
frontend/
  *.html           una pagina per sezione
  style.css        stile di tutte le pagine
  js/              ingranaggio.js (in tutte le pagine), comune.js, dashboard.js, consumo.js
```

## API

| Metodo | Endpoint | Descrizione |
|---|---|---|
| GET | `/api/dispositivi` | elenco dei dispositivi |
| GET | `/api/dispositivi/tipi` | tipi disponibili |
| POST | `/api/dispositivi` | aggiunge `{ nome, tipo }` |
| DELETE | `/api/dispositivi/:id` | rimuove dispositivo e letture |
| PUT | `/api/dispositivi/:id/modalita` | `{ modalita }`: acceso, spento, standby, eco |
| GET | `/api/live` | ultime letture, potenza totale, soglia |
| GET | `/api/consumi?periodo=` | giorno, settimana, mese |

## Limiti

- Nessun dispositivo fisico e nessun riconoscimento reale: ogni lettura nasce già associata al suo elettrodomestico.
- Prezzo (0,2726 €/kWh), fattore di emissione (0,4 kg CO₂/kWh) e soglia di potenza (3000 W) sono costanti.
- CO₂ risparmiata, EcoPunti e i contenuti delle pagine statiche sono dimostrativi.
- Con il simulatore sempre acceso il database cresce di circa 230.000 righe al giorno.
- Applicazione ad utente singolo, senza autenticazione, pensata per l'uso in locale.
