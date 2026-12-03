import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extractCodeRegion } from '../docs/assets/js/code-viewer.js';
import { scanHTML, resolveLocalReference } from '../tools/check.js';
import { ANSCOMBE_PRESETS, LIMITS, PRESETS, parsePairedCSV } from '../docs/homework-8/js/dataset.js';
import { analyzeRegression, computeBivariateMoments, predictFit } from '../docs/homework-8/js/regression.js';
import { quartetPanel, scatterGeometry, scatterChart } from '../docs/homework-8/js/charts.js';
import { lineEquation } from '../docs/homework-8/js/equations.js';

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

test('HW8 separately accumulated anchors correct the reproduced intercept and preserve the fitted line', () => {
  const offset = 2 ** 48;
  const points = [[offset, 1], [offset + 0.0625, 2]];
  const result = analyzeRegression(points);
  close(result.r, 1);
  assert.deepEqual(result.yOnX.coefficients, { slope: 16, intercept: -4503599627370495 });
  assert.equal(result.xOnY.coefficients.intercept, offset - 0.0625);
  for (const [direction, index] of [['yOnX', 0], ['xOnY', 1]]) {
    const fit = result[direction];
    assert.deepEqual(points.map(row => predictFit(fit, row[index])), points.map(row => row[1 - index]));
    assert.deepEqual(fit.residuals, [0, 0]);
    assert.equal(fit.sse, 0);
    assert.equal(fit.rSquared, 1);
    assert.equal(fit.satisfiesNormalEquations, true);
    assert.ok(scatterGeometry(result).points.every((point, i) => point[1 - index] === fit.projected[i]));
  }
  assert.equal(result.identity.product, 1);
  assert.equal(result.identity.difference, 1 - result.r);
  close(result.identity.difference, 0);
  assert.equal(predictFit(result.yOnX, offset), 1);
  assert.deepEqual(lineEquation(result.yOnX, points.map(([x]) => x), 'ŷ', 'x'), {
    text: 'ŷ = 1 + [0.5 + 16((x − 281474976710656) − 0.03125)]',
    anchored: true, conventionalReliable: true
  });
  assert.deepEqual(lineEquation(result.xOnY, [1, 2], 'x̂', 'y'), {
    text: 'x̂ = 281474976710656 + [0.03125 + 0.0625((y − 1) − 0.5)]',
    anchored: true, conventionalReliable: true
  });
});

test('HW8 swapping the reproduced pair gives the same protection in both directions', () => {
  const a = 2 ** 48;
  const points = [[1, a], [2, a + 0.0625]];
  const result = analyzeRegression(points);
  assert.deepEqual(result.xOnY.coefficients, { slope: 16, intercept: -4503599627370495 });
  assert.equal(result.yOnX.coefficients.intercept, a - 0.0625);
  assert.deepEqual(points.map(([, y]) => predictFit(result.xOnY, y)), [1, 2]);
  assert.deepEqual(points.map(([x]) => predictFit(result.yOnX, x)), [a, a + 0.0625]);
  assert.equal(result.xOnY.sse, 0);
  assert.equal(result.xOnY.rSquared, 1);
  assert.match(lineEquation(result.xOnY, points.map(([, y]) => y), 'x̂', 'y').text, /16\(\(y − 281474976710656\) − 0\.03125\)/);
  assert.equal(lineEquation(result.yOnX, [1, 2], 'ŷ', 'x').anchored, true);
});

test('HW8 anchored equations preserve negative offsets, dual large offsets and tiny slopes', () => {
  const a = 2 ** 48;
  const b = 2 ** 49;
  for (const [points, slope, intercept] of [
    [[[-a - 0.0625, 1], [-a, 2]], 16, 16 * a + 2],
    [[[a + 0.0625, b], [a + 0.125, b + 0.25]], 4, b - 4 * (a + 0.0625)]
  ]) {
    const fit = analyzeRegression(points).yOnX;
    assert.deepEqual(fit.coefficients, { slope, intercept });
    assert.deepEqual(points.map(([x]) => predictFit(fit, x)), points.map(([, y]) => y));
    assert.equal(fit.sse, 0);
    assert.equal(lineEquation(fit, points.map(([x]) => x), 'ŷ', 'x').anchored, true);
  }
  const tiny = analyzeRegression([[0, 1e-12], [1e15, 2e-12]]);
  close(predictFit(tiny.yOnX, 5e14), 1.5e-12, 1e-26);
  assert.equal(tiny.yOnX.coefficients.slope, 1e-27);
  assert.equal(tiny.identity.agrees, true);
});

test('HW8 rounded conventional intercepts and cancellation are flagged on the response scale', () => {
  const a = 2 ** 48 + 0.0625;
  for (const [points, wrong, fixed] of [
    [[[a, 0.25], [a + 0.0625, 1.25]], [0, 1], [0.25, 1.25]],
    [[[1, 8], [1 + Number.EPSILON, 14]], [8, 16], [8, 14]]
  ]) {
    const fit = analyzeRegression(points).yOnX;
    const { intercept, slope } = fit.coefficients;
    assert.deepEqual(points.map(([x]) => intercept + slope * x), wrong);
    assert.deepEqual(points.map(([x]) => predictFit(fit, x)), fixed);
    assert.deepEqual(fit.residuals, [0, 0]);
    const equation = lineEquation(fit, points.map(([x]) => x), 'ŷ', 'x');
    assert.equal(equation.anchored, true);
    assert.equal(equation.conventionalReliable, false);
    assert.ok(equation.text.includes(String(points[0][0])));
    assert.ok(equation.text.includes(String(slope)));
    assert.doesNotMatch(equation.text, /NaN|Infinity/);
  }
});

test('HW8 ordinary equations stay readable and constant-predictor predictions remain identifiable only at the data', () => {
  const points = load('positive');
  const result = analyzeRegression(points);
  assert.equal(lineEquation(result.yOnX, points.map(([x]) => x), 'ŷ', 'x').text, 'ŷ = 5.2 + 1.6x');
  assert.equal(lineEquation(result.xOnY, points.map(([, y]) => y), 'x̂', 'y').text, 'x̂ = -1 + 0.4y');
  const constant = analyzeRegression([[2, 1], [2, 3], [2, 5]]).yOnX;
  assert.equal(predictFit(constant, 2), 3);
  assert.equal(predictFit(constant, 3), null);
  assert.throws(() => predictFit(constant, Infinity), RangeError);
  const equation = lineEquation(constant, [2, 2, 2], 'ŷ', 'x');
  assert.equal(equation.conventionalReliable, null);
  assert.match(equation.text, /not separately identifiable/);
});

test('HW8 a horizontal fit at a large response offset retains the mean offset', () => {
  const a = 2 ** 48;
  const result = analyzeRegression([[-1, a], [0, a + 0.25], [1, a]]);
  const fit = result.yOnX;
  assert.equal(fit.coefficients.slope, 0);
  assert.equal(fit.coefficients.intercept, a + 0.0625);
  assert.equal(predictFit(fit, 0), a + 0.0625);
  close(fit.sse, 1 / 24, 1e-16);
  assert.equal(fit.rSquared, 0);
  assert.equal(result.r, 0);
  assert.deepEqual(lineEquation(fit, [-1, 0, 1], 'ŷ', 'x'), {
    text: 'ŷ = 281474976710656 + [0.08333333333333333]', anchored: true, conventionalReliable: false
  });
});

test('HW8 scatter tick labels at the lower left have separate baselines', () => {
  const svg = scatterChart(analyzeRegression(load('positive')));
  const [, xBaseline] = svg.match(/y="(\d+)" text-anchor="middle">0\.52</);
  const [, yBaseline] = svg.match(/y="(\d+)" text-anchor="end">5\.04</);
  assert.ok(Number(xBaseline) - Number(yBaseline) >= 20);
});

const QUARTET_TABLE = [
  [10, 804, 914, 746, 8, 658], [8, 695, 814, 677, 8, 576], [13, 758, 874, 1274, 8, 771],
  [9, 881, 877, 711, 8, 884], [11, 833, 926, 781, 8, 847], [14, 996, 810, 884, 8, 704],
  [6, 724, 613, 608, 8, 525], [4, 426, 310, 539, 19, 1250], [12, 1084, 913, 815, 8, 556],
  [7, 482, 726, 642, 8, 791], [5, 568, 474, 573, 8, 689]
];

// Original paper, §3 table. Y is recorded as exact hundredths for the independent reference.
const originalPairs = index => QUARTET_TABLE.map(row => index === 3 ? [row[4], row[5]] : [row[0], row[index + 1]]);
const sumInt = values => values.reduce((a, b) => a + b, 0n);
function exactReference(pairs) {
  const n = BigInt(pairs.length);
  const xs = pairs.map(([x]) => BigInt(x));
  const ys = pairs.map(([, y]) => BigInt(y));
  const sx = sumInt(xs), sy = sumInt(ys);
  // Raw-moment subtraction here is on exact integers, independent of production centering.
  const xx = n * sumInt(xs.map(x => x * x)) - sx * sx;
  const yy = n * sumInt(ys.map(y => y * y)) - sy * sy;
  const xy = n * sumInt(xs.map((x, i) => x * ys[i])) - sx * sy;
  const unexplained = xx * yy - xy * xy;
  const ratio = (a, b) => Number(a) / Number(b);
  return {
    xMean: ratio(sx, n), yMean: ratio(sy, 100n * n),
    varianceX: ratio(xx, n * (n - 1n)), varianceY: ratio(yy, 10000n * n * (n - 1n)),
    r: Math.sqrt(ratio(xy * xy, xx * yy)),
    slopeY: ratio(xy, 100n * xx), interceptY: ratio(sy * xx - xy * sx, 100n * n * xx),
    slopeX: ratio(100n * xy, yy), interceptX: ratio(sx * yy - xy * sy, n * yy),
    sseY: ratio(unexplained, 10000n * n * xx), sseX: ratio(unexplained, n * yy),
    rSquared: ratio(xy * xy, xx * yy)
  };
}

test('HW8 four Anscombe presets preserve every observation from the published table', async () => {
  assert.deepEqual(ANSCOMBE_PRESETS, ['anscombeI', 'anscombeII', 'anscombeIII', 'anscombeIV']);
  assert.deepEqual(Object.keys(PRESETS).filter(key => key.startsWith('anscombe')), ANSCOMBE_PRESETS);
  for (const [index, key] of ANSCOMBE_PRESETS.entries()) {
    assert.equal(load(key).length, 11);
    assert.deepEqual(load(key), originalPairs(index).map(([x, y]) => [x, y / 100]));
  }
  const page = await read('docs/homework-8/index.html');
  assert.deepEqual([...page.matchAll(/<option value="(anscombe\w+)"/g)].map(match => match[1]), ANSCOMBE_PRESETS);
  assert.match(page, /10\.1080\/00031305\.1973\.10478966/);
});

test('HW8 all Anscombe statistics agree with exact independent rational references', () => {
  const correlations = [];
  for (const [index, key] of ANSCOMBE_PRESETS.entries()) {
    const reference = exactReference(originalPairs(index));
    const result = analyzeRegression(load(key));
    const { moments, yOnX, xOnY, r, identity } = result;
    for (const [actual, expected] of [
      [moments.x.mean, reference.xMean], [moments.y.mean, reference.yMean],
      [moments.varianceX, reference.varianceX], [moments.varianceY, reference.varianceY],
      [r, reference.r], [yOnX.coefficients.slope, reference.slopeY], [xOnY.coefficients.slope, reference.slopeX],
      [yOnX.coefficients.intercept, reference.interceptY], [xOnY.coefficients.intercept, reference.interceptX],
      [yOnX.sse, reference.sseY], [xOnY.sse, reference.sseX],
      [yOnX.rSquared, reference.rSquared], [xOnY.rSquared, reference.rSquared],
      [identity.product, reference.rSquared], [identity.signed, reference.r]
    ]) close(actual, expected, 5e-14);
    assert.equal(identity.agrees, true);
    assert.equal(yOnX.satisfiesNormalEquations, true);
    assert.equal(xOnY.satisfiesNormalEquations, true);
    correlations.push(r);
  }
  assert.equal(new Set(correlations).size, 4);
  assert.ok(Math.max(...correlations) - Math.min(...correlations) < 0.001);
});

test('HW8 Anscombe panels retain 44 points on shared axes with separately calculated in-bounds fits', () => {
  let observations = 0;
  const paths = [];
  for (const [index, key] of ANSCOMBE_PRESETS.entries()) {
    const svg = quartetPanel(analyzeRegression(load(key)), key.slice(8));
    observations += [...svg.matchAll(/class="observation"/g)].length;
    assert.doesNotMatch(svg, /NaN|Infinity/);
    assert.match(svg, /X from 0 to 20, Y from 0 to 14/);
    assert.deepEqual([...svg.matchAll(/y="149" text-anchor="middle">([^<]+)/g)].map(match => match[1]), ['0', '5', '10', '15', '20']);
    assert.deepEqual([...svg.matchAll(/text-anchor="end">([^<]+)/g)].map(match => match[1]), ['0', '7', '14']);
    const path = svg.match(/class="fit-y" d="M([^L]+)L([^"]+)"/);
    paths.push(path[0]);
    const reference = exactReference(originalPairs(index));
    for (const point of path.slice(1)) {
      const [x, y] = point.split(' ').map(Number);
      assert.ok(x >= 30 && x <= 252 && y >= 16 && y <= 133);
      const dataX = 20 * (x - 30) / 222;
      const dataY = 14 * (133 - y) / 117;
      close(dataY, reference.interceptY + reference.slopeY * dataX, 1e-7);
    }
  }
  assert.equal(observations, 44);
  assert.equal(new Set(paths).size, 4);
});

test('HW8 Anscombe IV loses its Y-on-X slope when the high-leverage observation is removed', () => {
  const pairs = load('anscombeIV').filter(([x, y]) => x !== 19 || y !== 12.5);
  assert.equal(pairs.length, 10);
  const result = analyzeRegression(pairs);
  assert.equal(result.moments.x.mean, 8);
  assert.equal(result.moments.sxx, 0);
  assert.equal(result.yOnX.coefficients, null);
  assert.deepEqual(result.xOnY.coefficients, { slope: 0, intercept: 8 });
  assert.equal(result.r, null);
  assert.equal(result.identity, null);
});
