import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import './styles/premium-components.css';
import { centerAsset } from './configs/base';
const centerPhoto = centerAsset('san');
if (centerPhoto) document.documentElement.style.setProperty('--center-photo', `url("${centerPhoto}")`);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
