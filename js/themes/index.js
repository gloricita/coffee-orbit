/**
 * Coffee Orbit — Biblioteca de temas 3D intercambiables
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import { createCoffeeSteamTheme } from './coffeeSteamTheme.js';
import { createCoffeeTheme } from './coffeeTheme.js';
import { createStarsTheme } from './starsTheme.js?v=2';
import { createPetalsTheme } from './petalsTheme.js?v=2';
import { createColorLightsTheme } from './colorLightsTheme.js';
import { createCustomAssetTheme } from './customAssetTheme.js';

export const THEME_CATALOG = {
  'coffee-steam': {
    id: 'coffee-steam',
    label: 'Café y Humo',
    backgroundColor: '#140b07',
    glowColor: '#5c2e12',
    factory: createCoffeeSteamTheme,
  },
  'coffee-liquid': {
    id: 'coffee-liquid',
    label: 'Café Líquido',
    backgroundColor: '#140b07',
    glowColor: '#5c2e12',
    factory: createCoffeeTheme,
  },
  stars: {
    id: 'stars',
    label: 'Estrellas',
    backgroundColor: '#070a18',
    glowColor: '#283b7a',
    factory: createStarsTheme,
  },
  petals: {
    id: 'petals',
    label: 'Pétalos',
    backgroundColor: '#1a0a12',
    glowColor: '#6e2242',
    factory: createPetalsTheme,
  },
  'color-lights': {
    id: 'color-lights',
    label: 'Luces de Colores',
    backgroundColor: '#090716',
    glowColor: '#3e1e6e',
    factory: createColorLightsTheme,
  },
  custom: {
    id: 'custom',
    label: 'Modelo 3D / Imagen',
    backgroundColor: '#121016',
    glowColor: '#4a355c',
    factory: createCustomAssetTheme,
  },
};

export function getThemeMeta(themeName) {
  return THEME_CATALOG[themeName] || THEME_CATALOG['coffee-steam'];
}

export function createTheme(themeName, context) {
  const entry = getThemeMeta(themeName);
  return entry.factory(context);
}
