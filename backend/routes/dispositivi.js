// /api/dispositivi: elenco, aggiunta, rimozione e cambio di modalità

import { Router } from 'express';
import { db, dispositivi, errore } from '../db.js';
import { MODALITA, PROFILI, registra } from '../simulatore.js';

const router = Router();
const trova = (id) => {
  const d = db.prepare('SELECT * FROM dispositivi WHERE id = ?').get(id);

  if (!d) throw errore(404, 'Dispositivo non trovato');
  return d;
};

router.get('/', (req, res) => res.json(dispositivi()));


// tipi disponibili con la relativa firma

router.get('/tipi', (req, res) =>
  res.json(Object.entries(PROFILI).map(([tipo, p]) => ({ tipo, nome: p.nome, potenza_max_w: p.max }))));

router.post('/', (req, res) => {
  const { nome, tipo } = req.body ?? {};
  const p = Object.hasOwn(PROFILI, tipo) && PROFILI[tipo];

  if (!p) throw errore(400, 'Tipo di dispositivo non valido');

  if (typeof nome !== 'string' || !nome.trim() || nome.length > 40) throw errore(400, 'Nome obbligatorio (massimo 40 caratteri)');

  const { lastInsertRowid } = db.prepare(`INSERT INTO dispositivi (nome, tipo, icona, potenza_max_w, potenza_standby_w)
    VALUES (?, ?, ?, ?, ?)`).run(nome.trim(), tipo, p.icona, p.max, p.standby);
  registra(); 

  res.status(201).json(trova(lastInsertRowid));
});


// elimina il dispositivo 

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM dispositivi WHERE id = ?').run(trova(req.params.id).id);
  res.status(204).end();
});


// salva il nuovo stato e registra subito una lettura coerente

router.put('/:id/modalita', (req, res) => {
  const { modalita } = req.body ?? {};

  if (!MODALITA.includes(modalita)) throw errore(400, `Modalità non valida: usare ${MODALITA.join(', ')}`);

  const { id } = trova(req.params.id);
  db.prepare('UPDATE dispositivi SET stato = ? WHERE id = ?').run(modalita, id);
  registra();
  res.json(trova(id));
});

export default router;