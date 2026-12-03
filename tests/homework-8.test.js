import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extractCodeRegion } from '../docs/assets/js/code-viewer.js';
import { scanHTML, resolveLocalReference } from '../tools/check.js';
import { LIMITS, PRESETS, parsePairedCSV } from '../docs/homework-8/js/dataset.js';
import { analyzeRegression, computeBivariateMoments } from '../docs/homework-8/js/regression.js';
import { scatterGeometry, scatterChart } from '../docs/homework-8/js/charts.js';

const load = name => parsePairedCSV(PRESETS[name]);
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
function close(actual, expected, tolerance = 2e-14) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

test('HW8 paired CSV accepts optional header, mixed line endings, decimal exponents and repeated rows', () => {
  const csv = '\uFEFF\r\n x , y\r -1.5e+2 , .25\r\n\n+3., -2E-3\n3,-0.002\n';
  assert.deepEqual(parsePairedCSV(csv), [[-150, 0.25], [3, -0.002], [3, -0.002]]);
  assert.deepEqual(parsePairedCSV('1,2\n1,3\n2,3'), [[1, 2], [1, 3], [2, 3]]);
});

test('HW8 paired CSV rejects malformed, missing, nonfinite and unsupported fields', () => {
  for (const data of ['', 'X,Y\n1,2', '1,2\n3', '1,2\n3,4,5', '1,2\n,4',
    '1,2\n3, ', 'a,b\n1,2\n3,4', '1,2\nX,Y\n3,4', '1,2\nNaN,4', '1,2\nInfinity,5',
    '1,2\n1e1000,4', '1,2\n1e-1000,4', '1,2\n1e-13,4', '1,2\n1e16,4', '1,2\n0x10,4']) {
    assert.throws(() => parsePairedCSV(data), RangeError, data);
  }
  assert.throws(() => parsePairedCSV('1,8\r\n2,6\r\n,bad'), /Line 3/);
});

test('HW8 enforces limits in the parser and the numerical API', () => {
  assert.equal(parsePairedCSV('1e15,-1e-12\n'.repeat(LIMITS.rows)).length, 1000);
  assert.throws(() => parsePairedCSV('1,1\n'.repeat(LIMITS.rows + 1)), /1,000/);
  assert.throws(() => parsePairedCSV(' '.repeat(LIMITS.characters + 1)), /80,000/);
  for (const data of [null, [], [[1, 2]], [[1, 2], [3]], [[1, 2], [3, 5, 6]], [[1, 2], [NaN, 4]],
    [[1, 2], ['3', 4]], [[1, 2], [2e16, 5]], [[1, 2], [2e-13, 5]]]) {
    assert.throws(() => analyzeRegression(data), RangeError);
  }
});

test('HW8 worked default moments match all hand calculations', () => {
  const m = computeBivariateMoments(load('positive'));
  assert.equal(m.n, 5);
  assert.deepEqual(m.centered, [[-2, -2], [-1, -4], [0, 2], [1, 0], [2, 4]]);
  assert.deepEqual([m.x.mean, m.y.mean, m.sxx, m.syy, m.sxy], [3, 10, 10, 40, 16]);
  assert.deepEqual([m.varianceX, m.varianceY, m.covariance], [2.5, 10, 4]);
});

test('HW8 translation by a large representable offset preserves centered moments and residuals', () => {
  const points = load('positive');
  const before = analyzeRegression(points);
  const xShift = 2 ** 48;
  const yShift = -(2 ** 49);
  const after = analyzeRegression(points.map(([x, y]) => [x + xShift, y + yShift]));
  assert.equal(after.moments.x.mean, xShift + 3);
  assert.equal(after.moments.y.mean, yShift + 10);
  for (const key of ['sxx', 'syy', 'sxy', 'varianceX', 'varianceY', 'covariance']) {
    assert.equal(after.moments[key], before.moments[key]);
  }
  assert.equal(after.r, before.r);
  assert.deepEqual(after.yOnX.residuals, before.yOnX.residuals);
  assert.deepEqual(after.xOnY.residuals, before.xOnY.residuals);
});

test('HW8 coefficients, centroid and SSE agree with the two independently solved default fits', () => {
  const result = analyzeRegression(load('positive'));
  const { yOnX, xOnY } = result;
  close(result.r, 0.8);
  close(yOnX.coefficients.intercept, 5.2);
  close(yOnX.coefficients.slope, 1.6);
  close(xOnY.coefficients.intercept, -1);
  close(xOnY.coefficients.slope, 0.4);
  close(yOnX.coefficients.intercept + yOnX.coefficients.slope * 3, 10);
  close(xOnY.coefficients.intercept + xOnY.coefficients.slope * 10, 3);
  assert.notEqual(xOnY.coefficients.slope, 1 / yOnX.coefficients.slope);
  close(yOnX.sse, 14.4);
  close(xOnY.sse, 3.6);
  close(yOnX.rSquared, 0.64);
  close(xOnY.rSquared, 0.64);
  close(result.identity.product, 0.64);
  close(result.identity.magnitude, 0.8);
  close(result.identity.signed, 0.8);
  assert.equal(result.identity.difference, result.identity.signed - result.r);
  assert.equal(result.identity.agrees, true);
});

test('HW8 both residual vectors are orthogonal to the predictor and intercept, with minimal SSE', () => {
  const points = load('positive');
  const result = analyzeRegression(points);
  for (const [fit, predictor] of [[result.yOnX, 0], [result.xOnY, 1]]) {
    const { intercept, slope } = fit.coefficients;
    const errors = points.map(pair => pair[1 - predictor] - intercept - slope * pair[predictor]);
    close(errors.reduce((sum, e) => sum + e, 0), 0);
    close(errors.reduce((sum, e, i) => sum + e * points[i][predictor], 0), 0, 1e-13);
    close(fit.residualSum, 0);
    close(fit.centeredCross, 0);
    close(fit.predictorCross, 0, 1e-13);
    assert.equal(fit.satisfiesNormalEquations, true);
    for (const [da, db] of [[1, 0], [0, 0.1], [-0.5, 0.5], [0.2, -0.4]]) {
      const altered = points.reduce((sum, pair) => sum + (pair[1 - predictor] - (intercept + da) - (slope + db) * pair[predictor]) ** 2, 0);
      assert.ok(altered > fit.sse);
    }
  }
});

test('HW8 negative sign is restored after the unsigned square root of the slope product', () => {
  const result = analyzeRegression(load('negative'));
  close(result.r, -0.8);
  close(result.yOnX.coefficients.slope, -1.6);
  close(result.xOnY.coefficients.slope, -0.4);
  close(result.identity.product, 0.64);
  close(result.identity.magnitude, 0.8);
  close(result.identity.signed, -0.8);
  assert.equal(result.identity.agrees, true);
});

test('HW8 Pearson r is symmetric, invariant to positive rescaling and reversed by negative rescaling', () => {
  const data = load('positive');
  const swapped = analyzeRegression(data.map(([x, y]) => [y, x]));
  close(swapped.r, 0.8);
  close(swapped.yOnX.coefficients.slope, 0.4);
  close(swapped.xOnY.coefficients.slope, 1.6);
  close(analyzeRegression(data.map(([x, y]) => [10 * x, y / 8])).r, 0.8);
  close(analyzeRegression(data.map(([x, y]) => [-10 * x, y / 8])).r, -0.8);
});

test('HW8 perfect positive and negative correlations have coincident lines', () => {
  const positive = load('perfect');
  for (const [sign, points] of [[1, positive], [-1, positive.map(([x, y]) => [x, -y])], [1, positive.slice(0, 2)]]) {
    const result = analyzeRegression(points);
    close(result.r, sign);
    close(result.identity.product, 1);
    close(result.identity.signed, sign);
    close(result.yOnX.sse, 0);
    close(result.xOnY.sse, 0);
    const geometry = scatterGeometry(result);
    const reverse = sign < 0 ? [...geometry.reverse].reverse() : geometry.reverse;
    for (let i = 0; i < 2; i++) {
      close(geometry.forward[i][0], reverse[i][0]);
      close(geometry.forward[i][1], reverse[i][1]);
    }
  }
});

test('HW8 equal masses on the nonlinear support give zero covariance and a nonfactoring event', () => {
  const pairs = load('nonlinear');
  const expectation = f => pairs.reduce((sum, pair) => sum + f(pair), 0) / pairs.length;
  assert.equal(expectation(([x]) => x), 0);
  assert.equal(expectation(([, y]) => y), 2);
  assert.equal(expectation(([x, y]) => x * y), 0);
  assert.equal(expectation(([x, y]) => x * y) - expectation(([x]) => x) * expectation(([, y]) => y), 0);
  const joint = expectation(([x, y]) => Number(x === 0 && y === 0));
  const product = expectation(([x]) => Number(x === 0)) * expectation(([, y]) => Number(y === 0));
  close(joint, 1 / 5);
  close(product, 1 / 25);
  assert.notEqual(joint, product);
  const result = analyzeRegression(pairs);
  assert.ok(result.moments.varianceX > 0 && result.moments.varianceY > 0);
  assert.equal(result.r, 0);
  assert.equal(result.identity.signed, 0);
  assert.equal(result.yOnX.coefficients.slope, 0);
  assert.equal(result.xOnY.coefficients.slope, 0);
  const geometry = scatterGeometry(result);
  assert.ok(geometry.forward.every(([, y]) => y === 0));
  assert.ok(geometry.reverse.every(([x]) => x === 0));
});

test('HW8 constant predictors leave coefficients undefined but preserve fitted values at observed inputs', () => {
  const cX = analyzeRegression([[2, 1], [2, 3], [2, 5]]);
  assert.equal(cX.r, null);
  assert.equal(cX.identity, null);
  assert.equal(cX.yOnX.coefficients, null);
  assert.deepEqual(cX.yOnX.residuals, [-2, 0, 2]);
  assert.equal(cX.yOnX.sse, 8);
  assert.equal(cX.yOnX.rSquared, 0);
  assert.deepEqual(cX.xOnY.coefficients, { intercept: 2, slope: 0 });
  assert.equal(cX.xOnY.rSquared, null);
  const cY = analyzeRegression([[1, 2], [3, 2], [5, 2]]);
  assert.equal(cY.identity, null);
  assert.equal(cY.xOnY.coefficients, null);
  assert.deepEqual(cY.yOnX.coefficients, { intercept: 2, slope: 0 });
  const both = analyzeRegression([[1, 2], [1, 2]]);
  assert.equal(both.r, null);
  for (const fit of [both.yOnX, both.xOnY]) {
    assert.equal(fit.coefficients, null);
    assert.equal(fit.rSquared, null);
    assert.equal(fit.sse, 0);
  }
  assert.equal(scatterGeometry(both).reverse, null);
});

test('HW8 representably tiny variation near a large offset and very small slopes remain defined', () => {
  const near = analyzeRegression([[2 ** 48, 1], [2 ** 48 + 0.0625, 2]]);
  assert.equal(near.moments.sxx, 1 / 512);
  assert.equal(near.yOnX.coefficients.slope, 16);
  close(near.r, 1);
  assert.match(scatterChart(near), /X − \(281474976710656\)/);
  const tiny = analyzeRegression([[0, 1e-12], [1e15, 2e-12], [5e14, 3e-12]]);
  assert.ok(tiny.yOnX.coefficients.slope > 0 && tiny.yOnX.coefficients.slope < 1e-25);
  close(tiny.r, 0.5);
  close(tiny.identity.signed, 0.5);
  assert.doesNotMatch(scatterChart(tiny, 'horizontal'), /NaN|Infinity/);
});

test('HW8 scatter geometry uses the correct directional fits and residual endpoints', () => {
  const result = analyzeRegression(load('positive'));
  const vertical = scatterGeometry(result, 'vertical');
  const horizontal = scatterGeometry(result, 'horizontal');
  for (const [x, y] of vertical.forward) close(y, 1.6 * x);
  for (const [x, y] of vertical.reverse) close(x, 0.4 * y);
  for (const [segment, fixed] of [[vertical.forward, 0], [vertical.reverse, 1]]) {
    assert.ok(segment[0][fixed] < 0 && segment[1][fixed] > 0);
  }
  assert.deepEqual(vertical.centroid, [0, 0]);
  assert.deepEqual(vertical.residuals[0], [[-2, -2], [-2, -3.2]]);
  assert.deepEqual(horizontal.residuals[0], [[-2, -2], [-0.8, -2]]);
  assert.equal(scatterGeometry(result).residuals.length, 0);
  assert.throws(() => scatterGeometry(result, 'diagonal'), RangeError);
});

test('HW8 scatter SVG shows all pairs and uses accessible labels with finite coordinates', () => {
  for (const pairs of [...Object.keys(PRESETS).map(load), [[3, 10], [3, 10]], [[0, 1], [0, 2]], [[1, 0], [2, 0]]]) {
    for (const mode of ['none', 'vertical', 'horizontal']) {
      const svg = scatterChart(analyzeRegression(pairs), mode);
      assert.match(svg, /aria-labelledby="scatter-title scatter-description"/);
      assert.match(svg, /<title id="scatter-title"/);
      assert.equal([...svg.matchAll(/class="observation"/g)].length, pairs.length);
      assert.doesNotMatch(svg, /NaN|Infinity/);
      if (mode !== 'none') assert.equal([...svg.matchAll(/class="residual"/g)].length, pairs.length);
    }
  }
});

test('HW8 homepage card, report structure and executed excerpts preserve site conventions', async () => {
  const home = scanHTML(await read('docs/index.html'));
  const cards = home.filter(tag => tag.attributes.get('class') === 'homework-card');
  assert.equal(cards.filter(tag => tag.attributes.get('href') === './homework-8/').length, 1);
  assert.deepEqual(resolveLocalReference('./homework-8/', 'index.html'), { path: 'homework-8/index.html', hash: '' });
  const page = await read('docs/homework-8/index.html');
  assert.equal([...page.matchAll(/class="section-number"/g)].length, 4);
  assert.match(page, /id="references"/);
  assert.match(page, /Cauchy–Schwarz/);
  assert.match(page, /Fubini/);
  assert.match(page, /1\/5 ≠ 1\/25/);
  const source = await read('docs/homework-8/js/regression.js');
  const viewers = scanHTML(page).filter(tag => tag.attributes.has('data-source'));
  assert.deepEqual(viewers.map(tag => tag.attributes.get('data-region')), ['bivariate-moments', 'directional-fits', 'identity-check']);
  for (const [index, func] of ['computeBivariateMoments', 'regressionCoefficients', 'verifyCorrelationIdentity'].entries()) {
    assert.equal(viewers[index].attributes.get('data-source'), './js/regression.js');
    assert.match(extractCodeRegion(source, viewers[index].attributes.get('data-region')), new RegExp(`export function ${func}`));
  }
});
