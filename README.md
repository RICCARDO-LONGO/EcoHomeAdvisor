# EcoHomeAdvisor

Progetto universitario, applicazione web single page, l'applicazione nascia sul bisogno delle persone 
nel voler rendere il mondo più ecosostenibile emettendo meno CO2 e anche risparmiando soldi sulle bollette di casa,
tenendo d'occhio i consumi in tempo reale degli eletrodomestici con l'utilizzo di un dispositivo con sensosri IOT che
comunica con l'applicazione web.
Il progetto simula i consumi dei vari eletrodomesti attraverso una pagina dedicata (ingranaggio) non è veramente collegata
ad un dispositivo. 

## Avvio

```
npm install
npm run dev
```

Aprire http://localhost:3001: lo stesso server fornisce le pagine e le API (`/api`).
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

- Prezzo (0,2726 €/kWh), fattore di emissione (0,4 kg CO₂/kWh) sono dati simulati e non rispecchiano la realtà
- CO₂ risparmiata, EcoPunti e i contenuti delle pagine statiche sono dimostrativi
- Con il simulatore sempre acceso il database cresce di circa 200k+ righe al giorno
- Mancanza di un login con autenticazione pensata solo per il locale
