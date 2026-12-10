import { runSimulation } from './simulation.js';

self.addEventListener('message', ({ data }) => {
  try {
    self.postMessage({ result: runSimulation(data) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
});
