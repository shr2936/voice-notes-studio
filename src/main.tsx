import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openRepository } from './core/db';
import './styles.css';
import { App } from './ui/App';

const repo = openRepository(indexedDB);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App repo={repo} />
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js');
}
