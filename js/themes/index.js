/**
 * Coffee Orbit — Registro de temas 3D intercambiables
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import { createCoffeeSteamTheme } from './coffeeSteamTheme.js';
import { createCoffeeTheme } from './coffeeTheme.js';

const THEMES = {
  'coffee-steam': createCoffeeSteamTheme,
  'coffee-liquid': createCoffeeTheme,
};

/**
 * Resolves and builds the active 3D scene theme from config.json.
 * Add future themes (e.g., cookies, chocolate) here to reuse the template.
 */
export function createTheme(themeName, context) {
  const factory = THEMES[themeName] || THEMES['coffee-steam'];
  return factory(context);
}
