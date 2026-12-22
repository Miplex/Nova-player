import {t} from './i18n';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource-variable/inter';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { isAndroid } from './services/platform/nativePlayback';
import './styles/base.css';
import './styles/desktop.css';
import './styles/mobile.css';
import './styles/motion.css';
import './styles/visualizer.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
if (import.meta.env.PROD && !isAndroid && 'serviceWorker' in navigator)
    window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(console.warn));
