import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/onest';
import '@fontsource-variable/martian-mono';
import './styles.css';
import { restore } from './state/store.ts';
import { App } from './ui/App.tsx';

void restore();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
