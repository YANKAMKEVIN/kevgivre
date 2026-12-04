// Polices embarquées (l'appli Android marche hors ligne).
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/big-shoulders-display/latin-800';
// Styles, dans l'ordre de la cascade (chaque fichier reste sous 400 lignes).
import './styles/base.css';
import './styles/ecrans.css';
import './styles/fiche.css';
import './styles/dossier.css';
import './styles/hud.css';
import './styles/tactile.css';
import './styles/panneaux.css';
import './styles/panneaux-jeu.css';
import { App } from './app';
import { installDebugApi } from './debug';
import { initNatif } from './native/natif';
import { pontNatif } from './native/pont';

const root = document.getElementById('app');
if (!root) throw new Error('#app introuvable');
const app = new App(root);
installDebugApi(app);
initNatif(pontNatif(app));
