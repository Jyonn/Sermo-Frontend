import { dunhuang } from './scenes/dunhuang.js';
import { mosaic } from './scenes/mosaic.js';
import { persian } from './scenes/persian.js';
import { overcast } from './scenes/overcast.js';

export const muralArtwork = {
  mosaic: { ...mosaic, fog: overcast.mosaic },
  dunhuang: { ...dunhuang, fog: overcast.dunhuang },
  persian: { ...persian, fog: overcast.persian },
};
