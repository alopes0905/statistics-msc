import { sumBy } from '../../../homework-9/shared/numbers.js';

export const LIMITS = Object.freeze({ trials: 10000, rate: 40 });
const logFactorials = [0];

function logFactorial(k) {
  while (logFactorials.length <= k) {
    const next = logFactorials.length;
    logFactorials.push(logFactorials[next - 1] + Math.log(next));
  }
  return logFactorials[k];
}

function integer(value, label) {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${label} must be an integer.`);
}

function validateRate(rate) {
  if (!Number.isFinite(rate) || rate < 0 || rate > LIMITS.rate) throw new RangeError('Rate must be between 0 and 40.');
}

export function validateTrials(n, total) {
  integer(n, 'Trial count');
  validateRate(total);
  if (n < 1 || n > LIMITS.trials) throw new RangeError('Trial count must be between 1 and 10,000.');
  if (total > n) throw new RangeError('Trial count must be at least the sum of the rare-event rates.');
}

export function residualWeight(n, rates) {
  return sumBy([n, ...rates], (weight, i) => i === 0 ? weight : -weight);
}

// #region poisson-limit
export function poissonPMF(rate, k) {
  validateRate(rate);
  integer(k, 'Count');
  if (k < 0 || k > LIMITS.trials + 1) return 0; // At rate ≤ 40 the far tail has underflowed.
  if (rate === 0) return Number(k === 0);
  return Math.exp(-rate + k * Math.log(rate) - logFactorial(k));
}

export function independentPoissonPMF(rates, counts) {
  if (rates.length !== counts.length) throw new RangeError('Each rate requires one count.');
  return rates.reduce((probability, rate, i) => probability * poissonPMF(rate, counts[i]), 1);
}
// #endregion poisson-limit

// Use the original residual near p = 1, even if rate / n is rounded near that endpoint.
export function logResidual(n, rate) {
  return rate <= n / 2 ? Math.log1p(-rate / n) : Math.log((n - rate) / n);
}

// #region multinomial-pmf
function logChoose(n, k) {
  let log = 0;
  const smaller = Math.min(k, n - k);
  for (let j = 1; j <= smaller; j++) log += Math.log((n - smaller + j) / j);
  return log;
}

function logShare(weight, remaining) {
  return weight > remaining ? -Math.log1p(remaining / weight) : Math.log(weight) - Math.log(weight + remaining);
}

export function multinomialPMF(n, rates, counts) {
  if (rates.length !== counts.length || rates.length === 0) throw new RangeError('Each rare category requires one rate and count.');
  for (const rate of rates) validateRate(rate);
  for (const count of counts) integer(count, 'Rare-event count');
  const total = rates.reduce((sum, rate) => sum + rate, 0);
  validateTrials(n, total);
  const residual = residualWeight(n, rates);
  if (residual < 0) throw new RangeError('Trial count must be at least the sum of the rare-event rates.');
  if (counts.some((count, i) => count < 0 || (count > 0 && rates[i] === 0))) return 0;
  const k = counts.reduce((sum, count) => sum + count, 0);
  if (k > n || (residual === 0 && k !== n)) return 0;

  // Factor the multinomial into conditional binomials. This keeps small
  // complementary weights separate, even when a category nearly has probability one.
  const remainingWeights = Array(rates.length);
  let remaining = residual;
  for (let i = rates.length - 1; i >= 0; i--) {
    remainingWeights[i] = remaining;
    remaining += rates[i];
  }
  let logProbability = 0;
  let trialsLeft = n;
  for (const [i, count] of counts.entries()) {
    const weight = rates[i];
    const other = remainingWeights[i];
    const left = trialsLeft - count;
    if (trialsLeft > 0 && weight > 0) {
      if (other === 0 && left > 0) return 0;
      logProbability += logChoose(trialsLeft, count);
      if (count > 0) logProbability += count * logShare(weight, other);
      if (left > 0) logProbability += left * logShare(other, weight);
    }
    trialsLeft = left;
  }
  return Math.exp(logProbability);
}
// #endregion multinomial-pmf

/** The binomial is parameterized by its mean rate = n·p. */
export function binomialPMF(n, rate, k) {
  return multinomialPMF(n, [rate], [k]);
}

export function multinomialMoments(n, rates) {
  for (const rate of rates) validateRate(rate);
  const total = rates.reduce((sum, rate) => sum + rate, 0);
  validateTrials(n, total);
  if (residualWeight(n, rates) < 0) throw new RangeError('Trial count must be at least the sum of the rare-event rates.');
  return {
    means: rates.slice(),
    variances: rates.map(rate => rate * ((n - rate) / n)),
    covariance: rates.map((rate, i) => rates.map((other, j) =>
      i === j ? rate * ((n - rate) / n) : -(rate * other) / n)),
    aggregate: { mean: total, variance: total * ((n - total) / n) }
  };
}
