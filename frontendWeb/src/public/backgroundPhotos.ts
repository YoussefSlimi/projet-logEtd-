/* Photographies locales du héros : une photo change dans le temps, jamais d'URL distante.
   Sombre  : source backgroundImages/NightMode/, servi depuis public/backgrounds/night/.
   Clair   : source backgroundImages/LightMode/, servi depuis public/backgrounds/light/.
   Les PNG fournis sont convertis en JPEG qualité 88 pour alléger le chargement. */
export const HERO_BACKGROUND_PHOTOS = {
  dark: [
    '/backgrounds/night/neon-roundabout.jpg',
    '/backgrounds/night/tunisian-fortress-night.jpg',
    '/backgrounds/night/65b6943c351050c57c0a79f6e734f38a.jpg',
  ],
  light: [
    '/backgrounds/light/monastir-promenade.jpg',
    '/backgrounds/light/port-mahdia-sunset.jpg',
    '/backgrounds/light/0afa0fd91c70f62a9617bf2c49564c68.jpg',
  ],
} as const
