export function format(value) {
  if (value === null) return 'Undefined';
  if (typeof value !== 'number') return value;
  if (value !== 0 && (Math.abs(value) < 1e-4 || Math.abs(value) >= 1e8)) return value.toExponential(6);
  return Number(value.toPrecision(8)).toString();
}

/** Widely separated coordinates can make evaluation sensitive even with round-trip coefficients. */
export function lineEquation(fit, observedPredictors, response, predictor) {
  const { coefficients, basis, responseScale, projected } = fit;
  if (coefficients === null) {
    return {
      text: `${response} fitted at the observed predictor value = ${basis.response.mean}. Slope and intercept are not separately identifiable.`,
      anchored: false, conventionalReliable: null
    };
  }
  const { intercept, slope } = coefficients;
  const { anchor: responseAnchor, meanOffset: responseOffset } = basis.response;
  const { anchor: predictorAnchor, meanOffset: predictorOffset } = basis.predictor;
  // Compare offsets before adding the response anchor. Comparison in original units can
  // conceal error when both predictions round to the same large coordinate.
  const agrees = (a, b, relativeTolerance) => observedPredictors.every((value, i) => {
    const conventional = (a + b * value) - responseAnchor;
    return Math.abs(conventional - (responseOffset + projected[i])) <= relativeTolerance * responseScale;
  });
  const conventionalReliable = agrees(intercept, slope, 64 * Number.EPSILON);
  const a = format(intercept);
  const b = format(Math.abs(slope));
  const shortReliable = conventionalReliable && agrees(Number(a), slope < 0 ? -Number(b) : Number(b), 2e-8);
  const sign = slope < 0 ? '−' : '+';
  if (shortReliable) return { text: `${response} = ${a} ${sign} ${b}${predictor}`, anchored: false, conventionalReliable };

  if (slope === 0) {
    const offset = responseOffset === 0 ? '' : ` + [${responseOffset}]`;
    return { text: `${response} = ${responseAnchor}${offset}`, anchored: true, conventionalReliable };
  }

  const subtract = (value, offset) => offset < 0 ? `${value} + ${-offset}` : `${value} − ${offset}`;
  const centered = subtract(`(${subtract(predictor, predictorAnchor)})`, predictorOffset);
  const text = `${response} = ${responseAnchor} + [${responseOffset} ${sign} ${Math.abs(slope)}(${centered})]`;
  return { text, anchored: true, conventionalReliable };
}
