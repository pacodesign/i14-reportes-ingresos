import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@ds/styles.css';
import { ThemeProvider } from '@ds/index';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
