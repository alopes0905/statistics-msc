export const LIMITS = Object.freeze({ rows: 1000, characters: 80000, minMagnitude: 1e-12, maxMagnitude: 1e15 });

const DEFAULT = 'X,Y\n1,8\n2,6\n3,12\n4,10\n5,14';
// F. J. Anscombe (1973), "Graphs in Statistical Analysis", table in §3, p. 19.
const QUARTET = {
  anscombeI: 'X,Y\n10,8.04\n8,6.95\n13,7.58\n9,8.81\n11,8.33\n14,9.96\n6,7.24\n4,4.26\n12,10.84\n7,4.82\n5,5.68',
  anscombeII: 'X,Y\n10,9.14\n8,8.14\n13,8.74\n9,8.77\n11,9.26\n14,8.10\n6,6.13\n4,3.10\n12,9.13\n7,7.26\n5,4.74',
  anscombeIII: 'X,Y\n10,7.46\n8,6.77\n13,12.74\n9,7.11\n11,7.81\n14,8.84\n6,6.08\n4,5.39\n12,8.15\n7,6.42\n5,5.73',
  anscombeIV: 'X,Y\n8,6.58\n8,5.76\n8,7.71\n8,8.84\n8,8.47\n8,7.04\n8,5.25\n19,12.50\n8,5.56\n8,7.91\n8,6.89'
};
export const ANSCOMBE_PRESETS = Object.freeze(Object.keys(QUARTET));
export const PRESETS = Object.freeze({
  positive: DEFAULT,
  negative: 'X,Y\n1,12\n2,14\n3,8\n4,10\n5,6',
  nonlinear: 'X,Y\n-2,4\n-1,1\n0,0\n1,1\n2,4',
  perfect: 'X,Y\n1,3\n2,5\n3,7\n4,9',
  ...QUARTET
});

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function validateValue(value, label) {
  if (!Number.isFinite(value)) throw new RangeError(`${label} must be finite.`);
  const magnitude = Math.abs(value);
  if (magnitude > LIMITS.maxMagnitude || (magnitude !== 0 && magnitude < LIMITS.minMagnitude)) {
    throw new RangeError(`${label} must be zero or have magnitude from 10⁻¹² through 10¹⁵.`);
  }
}

export function validatePairs(points) {
  if (!Array.isArray(points) || points.length < 2 || points.length > LIMITS.rows) {
    throw new RangeError('Provide between 2 and 1,000 paired observations.');
  }
  for (const [index, pair] of points.entries()) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new RangeError(`Observation ${index + 1} needs exactly two numbers.`);
    validateValue(pair[0], `Observation ${index + 1}, X`);
    validateValue(pair[1], `Observation ${index + 1}, Y`);
  }
}

export function parsePairedCSV(text) {
  if (typeof text !== 'string' || text.length > LIMITS.characters) {
    throw new RangeError('CSV input is limited to 80,000 characters.');
  }
  const points = [];
  let first = true;
  for (const [index, line] of text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).entries()) {
    if (!line.trim()) continue;
    const tokens = line.split(',').map(field => field.trim());
    if (first && tokens.length === 2 && tokens[0].toLowerCase() === 'x' && tokens[1].toLowerCase() === 'y') {
      first = false;
      continue;
    }
    first = false;
    if (tokens.length !== 2 || !tokens.every(token => decimal.test(token))) {
      throw new RangeError(`Line ${index + 1} needs two decimal numbers separated by a comma.`);
    }
    const pair = tokens.map((token, column) => {
      const value = Number(token);
      const label = `Line ${index + 1}, ${column === 0 ? 'X' : 'Y'}`;
      if (value === 0 && /[1-9]/.test(token.split(/e/i)[0])) {
        throw new RangeError(`${label} is too small to represent.`);
      }
      validateValue(value, label);
      return value;
    });
    points.push(pair);
    if (points.length > LIMITS.rows) throw new RangeError('At most 1,000 paired observations are supported.');
  }
  if (points.length < 2) throw new RangeError('Enter at least two paired observations.');
  return points;
}
