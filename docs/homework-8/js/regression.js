import { validatePairs } from './dataset.js';

export const IDENTITY_TOLERANCE = 64 * Number.EPSILON;

// Neumaier compensation retains low-order terms when the next addend exceeds the sum.
function sumBy(values, term) {
  let total = 0;
  let correction = 0;
  for (let i = 0; i < values.length; i++) {
    const value = term(values[i], i);
    const next = total + value;
    correction += Math.abs(total) >= Math.abs(value) ? (total - next) + value : (value - next) + total;
    total = next;
  }
  return total + correction;
}

function center(points, column) {
  const values = points.map(pair => pair[column]);
  const anchor = values.reduce((closest, value) => Math.abs(value) < Math.abs(closest) ? value : closest);
  const meanOffset = sumBy(values, value => value - anchor) / values.length;
  return { anchor, meanOffset, mean: anchor + meanOffset };
}

// #region bivariate-moments
export function computeBivariateMoments(points) {
  validatePairs(points);
  const n = points.length;
  const x = center(points, 0);
  const y = center(points, 1);
  // Keep the mean offsets separate so centering never subtracts a rounded large mean.
  const centered = points.map(([a, b]) => [
    (a - x.anchor) - x.meanOffset,
    (b - y.anchor) - y.meanOffset
  ]);
  const sxx = sumBy(centered, ([dx]) => dx * dx);
  const syy = sumBy(centered, ([, dy]) => dy * dy);
  const sxy = sumBy(centered, ([dx, dy]) => dx * dy);
  return {
    n, x, y, centered, sxx, syy, sxy,
    varianceX: sxx / (n - 1), varianceY: syy / (n - 1), covariance: sxy / (n - 1)
  };
}
// #endregion bivariate-moments

// #region directional-fits
export function pearsonCorrelation({ sxx, syy, sxy }) {
  if (sxx === 0 || syy === 0) return null;
  const r = (sxy / Math.sqrt(sxx)) / Math.sqrt(syy);
  if (!Number.isFinite(r) || Math.abs(r) > 1 + IDENTITY_TOLERANCE) {
    throw new RangeError('Correlation could not be resolved within floating-point tolerance.');
  }
  return Math.max(-1, Math.min(1, r));
}

export function regressionCoefficients({ x, y, sxx, syy, sxy }) {
  const yOnX = sxx === 0 ? null : { slope: sxy / sxx, intercept: y.mean - (sxy / sxx) * x.mean };
  const xOnY = syy === 0 ? null : { slope: sxy / syy, intercept: x.mean - (sxy / syy) * y.mean };
  return { yOnX, xOnY };
}
// #endregion directional-fits

function evaluateFit(moments, coefficients, predictor) {
  const response = 1 - predictor;
  const { centered, sxx, syy } = moments;
  const predictorCenter = predictor === 0 ? moments.x : moments.y;
  const predictorSS = predictor === 0 ? sxx : syy;
  const responseSS = response === 0 ? sxx : syy;
  // A constant predictor still has uniquely determined fitted values at the observed coordinate.
  const projected = centered.map(pair => coefficients === null ? 0 : coefficients.slope * pair[predictor]);
  const residuals = centered.map((pair, i) => pair[response] - projected[i]);
  const sse = sumBy(residuals, e => e * e);
  const unexplained = responseSS === 0 ? null : sse / responseSS;
  if (unexplained !== null && (!Number.isFinite(unexplained) || unexplained > 1 + IDENTITY_TOLERANCE)) {
    throw new RangeError('Fit quality could not be resolved within floating-point tolerance.');
  }
  const rSquared = unexplained === null ? null : Math.max(0, 1 - unexplained);
  const residualSum = sumBy(residuals, e => e);
  const centeredCross = sumBy(residuals, (e, i) => centered[i][predictor] * e);
  const predictorCross = sumBy([centeredCross, predictorCenter.mean * residualSum], value => value);
  const satisfiesNormalEquations =
    Math.abs(residualSum) <= IDENTITY_TOLERANCE * Math.sqrt(moments.n * responseSS) &&
    Math.abs(centeredCross) <= IDENTITY_TOLERANCE * Math.sqrt(predictorSS) * Math.sqrt(responseSS);
  return { coefficients, projected, residuals, sse, rSquared, residualSum, predictorCross, centeredCross, satisfiesNormalEquations };
}

// #region identity-check
export function verifyCorrelationIdentity(r, yOnX, xOnY) {
  if (r === null) return null;
  const product = yOnX.slope * xOnY.slope;
  const magnitude = Math.sqrt(product);
  const signed = Math.sign(yOnX.slope) * magnitude;
  const difference = signed - r;
  return { product, rSquared: r * r, magnitude, signed, difference,
    agrees: Math.abs(difference) <= IDENTITY_TOLERANCE };
}
// #endregion identity-check

export function analyzeRegression(points) {
  const moments = computeBivariateMoments(points);
  const r = pearsonCorrelation(moments);
  const slopes = regressionCoefficients(moments);
  return {
    moments, r,
    yOnX: evaluateFit(moments, slopes.yOnX, 0),
    xOnY: evaluateFit(moments, slopes.xOnY, 1),
    identity: verifyCorrelationIdentity(r, slopes.yOnX, slopes.xOnY)
  };
}
