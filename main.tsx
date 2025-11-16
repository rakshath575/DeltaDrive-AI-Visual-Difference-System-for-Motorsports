import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { RaceTelemetryProvider } from './context/RaceTelemetryContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RaceTelemetryProvider>
      <App />
    </RaceTelemetryProvider>
  </StrictMode>
);
