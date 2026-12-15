import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-800.css';
import './styles.css';
import { boot } from './app';

if (!('switch' in HTMLInputElement.prototype)) {
  void import('input-switch-polyfill');
}

boot();
