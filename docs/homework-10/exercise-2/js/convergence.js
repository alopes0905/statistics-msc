import { binomialPMF, independentPoissonPMF, logResidual, multinomialMoments, multinomialPMF, poissonPMF, residualWeight, validateTrials } from './distributions.js';

export const DEFAULTS = Object.freeze({ trials: 10, rate1: 2, rate2: 3, count1: 2, count2: 3 });
export const BENCHMARKS = Object.freeze([10, 30, 100, 300, 1000]);

/** Positive terms in a tail above the mode. Successive ratios decrease. */
function tailSum(first, k, ratio) {
  let sum = 0;
  let term = first;
  while (term > 0) {
    const next = sum + term;
    const fraction = ratio(k);
    if (next === sum) return { mass: sum, remainderBound: term / (1 - fraction) };
    sum = next;
    term *= fraction;
    k++;
  }
  return { mass: sum, remainderBound: 0 };
}

export function poissonTail(rate, last) {
  if (!Number.isInteger(last) || last < rate) throw new RangeError('The Poisson tail starts above the mean.');
  return tailSum(poissonPMF(rate, last + 1), last + 1, k => rate / (k + 1));
}

function binomialTail(n, rate, last) {
  if (last >= n) return { mass: 0, remainderBound: 0 };
  return tailSum(binomialPMF(n, rate, last + 1), last + 1,
    k => ((n - k) / (k + 1)) * (rate / (n - rate)));
}

// #region total-variation
export function totalVariation(n, rate) {
  validateTrials(n, rate);
  if (rate === 0) return { distance: 0, tail: 0, remainderBound: 0 };

  // Recur on log binomial masses so an underflowing mass at zero does not mask the mode.
  let logBinomial = n * logResidual(n, rate);
  const logOdds = Math.log(rate) - Math.log(n - rate);
  let poisson = Math.exp(-rate);
  let discrepancy = 0;
  for (let k = 0; k <= n; k++) {
    const binomial = rate === n ? Number(k === n) : Math.exp(logBinomial);
    discrepancy += Math.abs(binomial - poisson);
    if (rate < n && k < n) logBinomial += Math.log(n - k) - Math.log(k + 1) + logOdds;
    poisson *= rate / (k + 1);
  }
  const { mass, remainderBound } = poissonTail(rate, n);
  return { distance: (discrepancy + mass) / 2, tail: mass, remainderBound: remainderBound / 2 };
}
// #endregion total-variation

export function validateComparison({ trials, rate1, rate2, count1, count2 }) {
  for (const rate of [rate1, rate2]) {
    if (!Number.isFinite(rate) || rate < 0 || rate > 20) throw new RangeError('Each rare-event rate must be between 0 and 20.');
  }
  for (const count of [count1, count2]) {
    if (!Number.isInteger(count) || count < 0 || count > 30) throw new RangeError('Each selected count must be an integer from 0 to 30.');
  }
  validateTrials(trials, rate1 + rate2);
  if (residualWeight(trials, [rate1, rate2]) < 0) throw new RangeError('Trial count must be at least the sum of the rare-event rates.');
}

export function compare({ trials, rate1, rate2, count1, count2 }, category) {
  validateComparison({ trials, rate1, rate2, count1, count2 });
  const rates = [rate1, rate2];
  const counts = [count1, count2];
  const total = rate1 + rate2;
  const rate = { first: rate1, second: rate2, aggregate: total }[category];
  if (rate === undefined) throw new RangeError('Choose a rare-event category or the aggregate.');
  const maximum = Math.max(12, Math.ceil(total + 5 * Math.sqrt(total)));
  const series = Array.from({ length: maximum + 1 }, (_, k) => ({
    k, finite: binomialPMF(trials, rate, k), limit: poissonPMF(rate, k)
  }));
  const limitingJoint = independentPoissonPMF(rates, counts);
  const benchmarks = [...new Set([...BENCHMARKS, trials])].filter(n => residualWeight(n, rates) >= 0).sort((a, b) => a - b);
  const rows = benchmarks.map(n => {
    const joint = multinomialPMF(n, rates, counts);
    return {
      n, p1: rate1 / n, p2: rate2 / n, joint, limitingJoint,
      discrepancy: Math.abs(joint - limitingJoint), covariance: multinomialMoments(n, rates).covariance[0][1],
      tv: totalVariation(n, rate)
    };
  });
  return { rate, maximum, series, rows, finiteTail: binomialTail(trials, rate, maximum), limitTail: poissonTail(rate, maximum) };
}
