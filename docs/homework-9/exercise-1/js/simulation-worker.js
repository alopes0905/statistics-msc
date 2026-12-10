import { runComparison } from './simulation.js';

self.addEventListener('message', ({ data }) => {
  try {
    self.postMessage({ result: runComparison(data) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
});
