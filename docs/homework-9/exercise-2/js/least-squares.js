import { dot } from '../../shared/numbers.js';

export const RANK_TOLERANCE = Math.sqrt(Number.EPSILON);

// #region householder
/** Reflect successive column tails and the response, then solve the triangular system. */
export function householderFit(columns, response) {
  const size = columns.length;
  const matrix = columns.map(column => column.slice());
  const rhs = response.slice();
  const threshold = RANK_TOLERANCE * Math.sqrt(response.length);
  for (let j = 0; j < size; j++) {
    const reflector = matrix[j].slice(j);
    const length = Math.sqrt(dot(reflector, reflector));
    if (length <= threshold) return null;
    const diagonal = reflector[0] >= 0 ? -length : length;
    reflector[0] -= diagonal;
    const strength = 2 / dot(reflector, reflector);
    matrix[j][j] = diagonal;
    for (const column of [...matrix.slice(j + 1), rhs]) {
      const multiplier = strength * dot(reflector, column.slice(j));
      for (let i = 0; i < reflector.length; i++) column[j + i] -= multiplier * reflector[i];
    }
  }

  const coefficients = Array(size).fill(0);
  for (let j = size - 1; j >= 0; j--) {
    let residual = rhs[j];
    for (let k = j + 1; k < size; k++) residual -= matrix[k][j] * coefficients[k];
    coefficients[j] = residual / matrix[j][j];
  }
  return coefficients;
}
// #endregion householder
