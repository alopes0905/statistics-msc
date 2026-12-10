export const MAX_ARRIVALS = 20;
const logFactorial = [0];
for (let i = 1; i <= MAX_ARRIVALS; i++) logFactorial.push(logFactorial[i - 1] + Math.log(i));

export function validateRate(rate) {
  if (!Number.isFinite(rate) || rate < 0.1 || rate > 10) throw new RangeError('Rate λ must be from 0.1 to 10.');
}

export function validateShape(shape) {
  if (!Number.isInteger(shape) || shape < 1 || shape > MAX_ARRIVALS) throw new RangeError('Arrival index k must be an integer from 1 to 20.');
}

function scaledTime(time, rate) {
  validateRate(rate);
  if (typeof time !== 'number' || Number.isNaN(time)) throw new RangeError('Time must be a number.');
  return time * rate;
}

export function exponentialPDF(time, rate) {
  const x = scaledTime(time, rate);
  return time < 0 ? 0 : rate * Math.exp(-x);
}

export function exponentialCDF(time, rate) {
  const x = scaledTime(time, rate);
  return x <= 0 ? 0 : -Math.expm1(-x);
}

export function erlangPDF(time, rate, shape) {
  validateShape(shape);
  if (shape === 1) return exponentialPDF(time, rate);
  const x = scaledTime(time, rate);
  if (x <= 0 || !Number.isFinite(x)) return 0;
  return Math.exp(Math.log(rate) - x + (shape - 1) * Math.log(x) - logFactorial[shape - 1]);
}

// #region erlang-cdf
const SMALL_TIME = 2 ** -56;
const MASS_SCALE = 2 ** -512;

function leadingMass(x, shape) {
  let term = 1;
  for (let j = 1; j <= shape; j++) term *= x / j;
  return term;
}

export function erlangCDF(time, rate, shape) {
  validateShape(shape);
  if (shape === 1) return exponentialCDF(time, rate);
  const x = scaledTime(time, rate);
  if (x <= 0) return 0;
  if (x >= 128) return 1; // Even at shape 20 the survival is below binary64 rounding.

  // Below this threshold the relative correction to x^k/k! is below roundoff.
  if (x <= SMALL_TIME) return leadingMass(x, shape);

  // Divide both Poisson tails by the mass at k. The lower sum decreases
  // with x and the upper sum increases. Scale the lower sum to avoid overflow.
  let term = MASS_SCALE;
  let below = 0;
  for (let j = shape; j >= 1; j--) {
    term *= j / x;
    below += term;
  }

  term = 1;
  let atOrAbove = 1;
  for (let j = shape + 1; j <= 512; j++) {
    term *= x / j;
    const next = atOrAbove + term;
    if (j > x && next === atOrAbove) break;
    atOrAbove = next;
  }
  const probability = MASS_SCALE / (MASS_SCALE + below / atOrAbove);
  return Math.max(leadingMass(SMALL_TIME, shape), probability);
}
// #endregion erlang-cdf

export function theoreticalMoments(rate, shape = 1) {
  validateRate(rate);
  validateShape(shape);
  return { mean: shape / rate, variance: shape / (rate * rate) };
}
