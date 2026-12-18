import '@fontsource/kaushan-script/400.css';
import '@fontsource/russo-one/400.css';
import '@fontsource/chakra-petch/400.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {applyThemeToDocument, loadThemePreference} from './game/theme';

applyThemeToDocument(loadThemePreference());

createRoot(document.getElementById('root')!).render(<App />);
