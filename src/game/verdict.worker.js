// Works out what cost the game away from the page, so the board never stutters meanwhile.
import { verdictParts } from './verdict.js';

self.onmessage = ({ data: { game, who } }) => {
  for (const part of verdictParts(game, who)) self.postMessage(part);
};
