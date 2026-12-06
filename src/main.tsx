import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles/app.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';

installDebugApi();
createRoot(document.getElementById('root')!).render(<App />);
