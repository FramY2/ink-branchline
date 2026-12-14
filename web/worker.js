import { compareStories, captureSave } from '../src/compare.js';
self.onmessage = ({ data: { kind, input } }) => {
  try {
    const value = kind === 'capture' ? captureSave(input) : compareStories(input);
    self.postMessage({ value });
  } catch (error) {
    self.postMessage({ error: error.message || 'This story could not be processed.' });
  }
};
