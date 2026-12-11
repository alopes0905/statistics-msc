export const MODULUS = 2147483647;
const MULTIPLIER = 16807;

export function createUniform(seed, offset = 0) {
  if (!Number.isInteger(seed) || seed < 1 || seed >= MODULUS) throw new RangeError('Seed must be an integer from 1 to 2,147,483,646.');
  if (!Number.isInteger(offset) || offset < 0 || offset >= MODULUS - 1) throw new RangeError('Invalid Park–Miller stream offset.');
  // Jump directly to a reserved segment of the Park–Miller cycle used in Homework 3.
  const modulus = BigInt(MODULUS);
  let state = BigInt(seed);
  let factor = BigInt(MULTIPLIER);
  for (let power = BigInt(offset); power > 0n; power >>= 1n) {
    if (power & 1n) state = state * factor % modulus;
    factor = factor * factor % modulus;
  }
  let current = Number(state);
  return () => {
    current = MULTIPLIER * current % MODULUS;
    return current / MODULUS;
  };
}

// #region normal-sampling
export function boxMuller(u1, u2) {
  if (!(Number.isFinite(u1) && Number.isFinite(u2) && u1 > 0 && u1 < 1 && u2 > 0 && u2 < 1)) {
    throw new RangeError('Box–Muller requires two uniforms strictly between 0 and 1.');
  }
  const radius = Math.sqrt(-2 * Math.log(u1));
  const angle = 2 * Math.PI * u2;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

export function createNormal(uniform) {
  let spare;
  return () => {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    const [first, second] = boxMuller(uniform(), uniform());
    spare = second;
    return first;
  };
}
// #endregion normal-sampling
