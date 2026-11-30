// Styles, dans l'ordre de la cascade (chaque fichier reste sous 400 lignes).
import './styles/base.css';
import './styles/ecrans.css';
import './styles/hud.css';
import './styles/tactile.css';
import './styles/panneaux.css';
import './styles/panneaux-jeu.css';
import { App } from './app';
import { installDebugApi } from './debug';

const root = document.getElementById('app');
if (!root) throw new Error('#app introuvable');
const app = new App(root);
installDebugApi(app);
