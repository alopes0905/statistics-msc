export const LIMITS = Object.freeze({ rows: 1000, characters: 80000, minMagnitude: 1e-12, maxMagnitude: 1e15 });

const DEFAULT = 'X,Y\n1,8\n2,6\n3,12\n4,10\n5,14';
export const PRESETS = Object.freeze({
  positive: DEFAULT,
  negative: 'X,Y\n1,12\n2,14\n3,8\n4,10\n5,6',
  nonlinear: 'X,Y\n-2,4\n-1,1\n0,0\n1,1\n2,4',
  perfect: 'X,Y\n1,3\n2,5\n3,7\n4,9'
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
