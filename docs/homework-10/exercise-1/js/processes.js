export const PROCESS_BOUNDS = Object.freeze({
  initialGBM: [0.01, 100], drift: [-1, 1], volatility: [0, 1],
  initialOU: [-100, 100], level: [-100, 100], reversion: [1e-8, 20], diffusion: [0, 5]
});

export function finiteRange(value, [lower, upper], label) {
  if (!Number.isFinite(value) || value < lower || value > upper) {
    throw new RangeError(`${label} must be between ${lower} and ${upper}.`);
  }
}

function timeDomain(t) {
  if (!Number.isFinite(t) || t < 0) throw new RangeError('Time must be finite and nonnegative.');
}

function verifyGBM(initialGBM, drift, volatility) {
  finiteRange(initialGBM, PROCESS_BOUNDS.initialGBM, 'GBM initial value');
  finiteRange(drift, PROCESS_BOUNDS.drift, 'GBM drift');
  finiteRange(volatility, PROCESS_BOUNDS.volatility, 'GBM volatility');
}

function verifyOU(initialOU, level, reversion, diffusion) {
  finiteRange(initialOU, PROCESS_BOUNDS.initialOU, 'OU initial value');
  finiteRange(level, PROCESS_BOUNDS.level, 'OU mean level');
  finiteRange(reversion, PROCESS_BOUNDS.reversion, 'OU reversion speed');
  finiteRange(diffusion, PROCESS_BOUNDS.diffusion, 'OU diffusion');
}

// #region exact-transitions
function conditionalMean(current, level, timeScale) {
  return timeScale < 1 ?
    current - (level - current) * Math.expm1(-timeScale) :
    level + (current - level) * Math.exp(-timeScale);
}

function integratedDecay(reversion, t) {
  return -Math.expm1(-2 * reversion * t) / (2 * reversion);
}

export function gbmTransition({ initialGBM, drift, volatility }, dt) {
  verifyGBM(initialGBM, drift, volatility);
  timeDomain(dt);
  const logDrift = (drift - volatility ** 2 / 2) * dt;
  const logSD = volatility * Math.sqrt(dt);
  return (current, z) => current * Math.exp(logDrift + logSD * z);
}

export function ouTransition({ initialOU, level, reversion, diffusion }, dt) {
  verifyOU(initialOU, level, reversion, diffusion);
  timeDomain(dt);
  const timeScale = reversion * dt;
  const innovationSD = diffusion * Math.sqrt(integratedDecay(reversion, dt));
  return (current, z) => conditionalMean(current, level, timeScale) + innovationSD * z;
}
// #endregion exact-transitions

export function gbmMoments({ initialGBM, drift, volatility }, t) {
  verifyGBM(initialGBM, drift, volatility);
  timeDomain(t);
  const mean = initialGBM * Math.exp(drift * t);
  const second = mean ** 2 * Math.exp(volatility ** 2 * t);
  const variance = mean ** 2 * Math.expm1(volatility ** 2 * t);
  if (![mean, second, variance].every(Number.isFinite) || mean === 0) throw new RangeError('GBM moments exceed floating-point range.');
  return { mean, second, variance };
}

export function ouMoments({ initialOU, level, reversion, diffusion }, t) {
  verifyOU(initialOU, level, reversion, diffusion);
  timeDomain(t);
  return { mean: conditionalMean(initialOU, level, reversion * t), variance: diffusion ** 2 * integratedDecay(reversion, t) };
}

export function ouEquilibrium({ initialOU, level, reversion, diffusion }) {
  verifyOU(initialOU, level, reversion, diffusion);
  return { mean: level, variance: diffusion ** 2 / (2 * reversion), halfLife: Math.LN2 / reversion };
}
