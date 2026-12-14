import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './web-guidance.css';
import './index.css';
import App from './App.tsx';
import { trackCookielessEvent } from './utils/pcAnalytics.ts';

trackCookielessEvent('safecorridor', 'pageview');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <footer className="web-footer">
      Built by PyCentric | SafeCorridor Navigation | Zero-CDN Sovereign Static SPA
    </footer>
  </StrictMode>,
);
