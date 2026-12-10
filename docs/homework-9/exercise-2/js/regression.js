import { centered, dot, format, sumBy } from '../../shared/numbers.js';
import { validatePairs } from './dataset.js';
import { householderFit } from './least-squares.js';

function polynomial([a, b = 0, c = 0], z) {
  return a + z * (b + z * c);
}

function normalized(values) {
  const predictor = centered(values);
  const scale = Math.max(...predictor.deviations.map(Math.abs));
  const z = predictor.deviations.map(value => scale === 0 ? 0 : value / scale);
  return { ...predictor, scale, z };
}

export function fittedDeviation(fit, centeredPredictor) {
  return polynomial(fit.coefficients, fit.predictor.scale === 0 ? 0 : centeredPredictor / fit.predictor.scale);
}

export function predict(fit, value) {
  const { predictor, response } = fit;
  if (!Number.isFinite(value)) throw new RangeError('A prediction requires a finite predictor.');
  if (predictor.scale === 0 && value !== predictor.anchor) return null;
  const deviation = (value - predictor.anchor) - predictor.meanOffset;
  return response.anchor + (response.meanOffset + fittedDeviation(fit, deviation));
}

function conventionalCoefficients(fit) {
  const [a, b = 0, c = 0] = fit.coefficients;
  const { predictor, response } = fit;
  const shift = predictor.anchor / predictor.scale;
  const offset = predictor.meanOffset / predictor.scale;
  const contribution = [a, -b * shift, -b * offset, c * shift * shift, 2 * c * shift * offset, c * offset * offset];
  const intercept = sumBy([response.anchor, response.meanOffset, ...contribution], value => value);
  const slope = sumBy([b, -2 * c * shift, -2 * c * offset], value => value) / predictor.scale;
  return fit.coefficients.length === 2 ? [intercept, slope] : [intercept, slope, c / (predictor.scale * predictor.scale)];
}

function assessFit(coefficients, columns, predictor, response, values) {
  const fitted = predictor.z.map(z => polynomial(coefficients, z));
  const residuals = response.deviations.map((observation, i) => observation - fitted[i]);
  const sse = dot(residuals, residuals);
  const ssr = dot(fitted, fitted);
  const sst = response.ss;
  const rSquared = sst === 0 ? null : Math.max(0, 1 - sse / sst);
  const fitCenter = centered(fitted);
  const fittedCorrelationSquared = sst === 0 || fitCenter.ss === 0 ? null :
    ((dot(response.deviations, fitCenter.deviations) / Math.sqrt(sst)) / Math.sqrt(fitCenter.ss)) ** 2;
  const normalErrors = columns.map(column => dot(column, residuals));
  const scaledErrors = normalErrors.map((value, i) => {
    const scale = Math.sqrt(sst) * Math.sqrt(dot(columns[i], columns[i]));
    return scale === 0 ? 0 : Math.abs(value) / scale;
  });
  const tolerance = 256 * Number.EPSILON * Math.sqrt(fitted.length);
  const fit = {
    coefficients, predictor, response, fitted, residuals,
    sst, sse, ssr, rSquared, fittedCorrelationSquared, normalErrors, scaledErrors, tolerance,
    decompositionError: sst === 0 ? null : (sst - (ssr + sse)) / sst
  };
  if (predictor.scale === 0) return { ...fit, conventional: null, display: null, reliable: null };
  const conventional = conventionalCoefficients(fit);
  const rms = Math.sqrt(sst / fitted.length);
  const agrees = (terms, limit) => values.every((value, i) =>
    Math.abs((polynomial(terms, value) - response.anchor) - (response.meanOffset + fitted[i])) <= limit * rms);
  const reliable = agrees(conventional, tolerance);
  const short = conventional.map(value => Number(format(value, 9)));
  return { ...fit, conventional, display: reliable && agrees(short, 5e-8) ? short : conventional, reliable };
}

// #region projection-identity
/** Independently remove the constant and linear projections from the quadratic column. */
export function quadraticContribution(z, squared, response) {
  const u = centered(z);
  const w = centered(squared);
  if (u.ss === 0) return null;
  const dotProjection = dot(u.deviations, w.deviations) / u.ss;
  const q = w.deviations.map((value, i) => value - dotProjection * u.deviations[i]);
  const qSS = dot(q, q);
  if (qSS === 0 || response.ss === 0) return null;
  const component = dot(response.deviations, q) / Math.sqrt(qSS);
  return (component / Math.sqrt(response.ss)) ** 2;
}
// #endregion projection-identity

function fitDirection(values, predictor, response) {
  const distinct = new Set(values).size;
  const ones = values.map(() => 1);
  const { z } = predictor;
  const squared = z.map(value => value * value);
  const v = response.deviations;
  const evaluate = (coefficients, columns) => assessFit(coefficients, columns, predictor, response, values);

  if (distinct === 1) {
    const meanFit = evaluate([0], [ones]);
    return { linear: meanFit, quadratic: meanFit, distinct, status: 'constant', projection: null };
  }

  const linearColumns = [ones, z];
  const linear = evaluate(dot(z, v) === 0 ? [0, 0] : householderFit(linearColumns, v), linearColumns);
  if (distinct === 2) return { linear, quadratic: linear, distinct, status: 'redundant', projection: null };

  const columns = [...linearColumns, squared];
  const coefficients = householderFit(columns, v);
  if (coefficients === null) return { linear, quadratic: null, distinct, status: 'ill-conditioned', projection: null };
  // Exact zero cross-products identify a constant projection, including the symmetric reverse preset.
  const actual = dot(z, v) === 0 && dot(squared, v) === 0 ? [0, 0, 0] : coefficients;
  const quadratic = evaluate(actual, columns);
  return { linear, quadratic, distinct, status: 'full', projection: quadraticContribution(z, squared, response) };
}

export function analyzeRegression(points) {
  validatePairs(points);
  const x = points.map(pair => pair[0]);
  const y = points.map(pair => pair[1]);
  const xBasis = normalized(x);
  const yBasis = normalized(y);
  const n = points.length;
  const cross = dot(xBasis.deviations, yBasis.deviations);
  const r = xBasis.ss === 0 || yBasis.ss === 0 ? null :
    Math.max(-1, Math.min(1, (cross / Math.sqrt(xBasis.ss)) / Math.sqrt(yBasis.ss)));
  return {
    n, xBasis, yBasis, covariance: cross / (n - 1), r, rSquared: r === null ? null : r ** 2,
    yOnX: fitDirection(x, xBasis, yBasis), xOnY: fitDirection(y, yBasis, xBasis)
  };
}
