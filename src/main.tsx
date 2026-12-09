import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { paginaPubblica } from './PaginePubbliche';
import './index.css';
import { applicaTema, leggiSceltaTema, seguiTemaDelTelefono } from './tema';
import { registraServiceWorker } from './notifiche';

// Tema salvato (o quello del telefono) e aggiornamento automatico se il telefono passa da chiaro a scuro.
applicaTema(leggiSceltaTema());
seguiTemaDelTelefono();
// Service worker: serve solo per la notifica di fine recupero (vedi public/sw.js).
registraServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* liftio.it/privacy e liftio.it/elimina-account: pagine pubbliche, senza accesso */}
    {paginaPubblica(window.location.pathname) ?? <App />}
  </StrictMode>
);
