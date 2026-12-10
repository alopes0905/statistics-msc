import { linePath, plot, position } from '../../shared/plot.js';
import { fittedDeviation } from './regression.js';

function fitPoints(fit, reversed) {
  if (fit === null || fit.predictor.scale === 0) return [];
  const low = Math.min(...fit.predictor.deviations);
  const high = Math.max(...fit.predictor.deviations);
  const predictors = Array.from({ length: 81 }, (_, i) => low + (high - low) * (i / 80));
  const [, b, c] = fit.coefficients;
  const vertex = c ? (-b / (2 * c)) * fit.predictor.scale : null;
  if (vertex !== null && vertex > low && vertex < high) predictors.push(vertex);
  return predictors.sort((a, b) => a - b).map(value => {
    const prediction = fittedDeviation(fit, value);
    return reversed ? [prediction, value] : [value, prediction];
  });
}

function axis(values, basis, name) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = high === low ? 1 : 0.12 * (high - low);
  const relative = Math.abs(basis.anchor) > 100 * (high - low + 2 * padding);
  return {
    range: [low - padding, high + padding],
    title: relative ? `${name} − (${basis.anchor})` : name,
    labelValue: value => value + (relative ? basis.meanOffset : basis.mean)
  };
}

export function regressionGeometry(result, reversed, showResiduals = false) {
  const direction = reversed ? result.xOnY : result.yOnX;
  const observed = result.xBasis.deviations.map((value, i) => [value, result.yBasis.deviations[i]]);
  const line = fitPoints(direction.linear, reversed);
  const curve = direction.status === 'full' ? fitPoints(direction.quadratic, reversed) : [];
  const residuals = !showResiduals || direction.quadratic === null ? [] : observed.map(([x, y], i) => {
    const fitted = direction.quadratic.fitted[i];
    return [[x, y], reversed ? [fitted, y] : [x, fitted]];
  });
  return { observed, line, curve, residuals };
}

export function regressionChart(result, reversed, showResiduals) {
  const { observed, line, curve, residuals } = regressionGeometry(result, reversed, showResiduals);
  const all = [...observed, ...line, ...curve, ...residuals.flat()];
  return plot({
    title: `${reversed ? 'X on Y' : 'Y on X'} least-squares comparison`,
    description: `${observed.length} observed pairs. ${line.length ? 'The dashed line is the linear fit.' : 'The predictor is constant.'} ${curve.length ? 'The solid curve is the quadratic fit.' : 'There is no separately identified quadratic curve.'} ${residuals.length ? (reversed ? 'Horizontal residuals show X errors.' : 'Vertical residuals show Y errors.') : ''}`,
    xAxis: axis(all.map(([x]) => x), result.xBasis, 'X'),
    yAxis: axis(all.map(([, y]) => y), result.yBasis, 'Y'),
    marks: (x, y) => {
      const deviationLines = residuals.map(segment => `<path class="residual-line" d="${linePath(segment, x, y)}"/>`).join('');
      const fitLine = line.length ? `<path class="reference-line" d="${linePath(line, x, y)}"/>` : '';
      const fitCurve = curve.length ? `<path class="empirical-line" d="${linePath(curve, x, y)}"/>` : '';
      const points = observed.map(([a, b]) => `<circle class="observation" cx="${position(x(a))}" cy="${position(y(b))}" r="3.1"/>`).join('');
      return deviationLines + fitLine + fitCurve + points;
    }
  });
}
