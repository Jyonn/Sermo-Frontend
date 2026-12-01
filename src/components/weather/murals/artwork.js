import { dunhuang } from './scenes/dunhuang.js';
import { mosaic } from './scenes/mosaic.js';
import { persian } from './scenes/persian.js';
import { overcast } from './scenes/overcast.js';
import { night } from './scenes/night.js';

export const muralArtwork = {
  mosaic: { ...mosaic, fog: overcast.mosaic, night: night.mosaic },
  dunhuang: { ...dunhuang, fog: overcast.dunhuang, night: night.dunhuang },
  persian: { ...persian, fog: overcast.persian, night: night.persian },
};
