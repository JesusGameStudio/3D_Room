import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startPersistence } from '../store/persistence';
import { App } from './App';
import './styles.css';

startPersistence().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// sin conexión: solo en la versión publicada (en desarrollo estorbaría a la recarga en caliente)
// y no dentro de la app de escritorio (Tauri ya lleva los archivos dentro)
if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  /^https?:$/.test(location.protocol) &&
  !('__TAURI_INTERNALS__' in window)
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        const urls = performance
          .getEntriesByType('resource')
          .map((r) => r.name)
          .filter((u) => u.startsWith(location.origin));
        reg.active?.postMessage({ cache: urls });
      })
      .catch(() => {});
  });
}
