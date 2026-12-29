// Shape contracts: the field paths and JSON types of a real provider response, with no values.
// Tests compare a mock response against the shape captured from the provider's documentation.

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Flattens a JSON value into { "a.b[].c": "string", ... }. Arrays merge the shapes of all their items. */
export function shapeOf(value, path = '$', out = {}) {
  const t = typeOf(value);
  out[path] = out[path] && out[path] !== t ? [...new Set([out[path], t].flat())].sort().join('|') : t;
  if (t === 'array') value.forEach((item) => shapeOf(item, `${path}[]`, out));
  if (t === 'object') for (const [k, v] of Object.entries(value)) shapeOf(v, `${path}.${k}`, out);
  return out;
}

const insideEmptyArray = (path, actual) => {
  for (let i = path.indexOf('[]'); i !== -1; i = path.indexOf('[]', i + 2)) {
    const items = path.slice(0, i + 2);
    if (!(items in actual) && String(actual[path.slice(0, i)]).includes('array')) return true;
  }
  return false;
};

/**
 * Lists contract paths the mock is missing, or whose type differs.
 * `null` in either side is compatible with any type (providers send null for missing values).
 * Paths under `ignore` prefixes are skipped (fields the mock deliberately leaves out).
 */
export function compareToContract(contract, actualValue, ignore = []) {
  const actual = shapeOf(actualValue);
  const problems = [];
  for (const [path, expected] of Object.entries(contract)) {
    if (ignore.some((p) => path === p || path.startsWith(`${p}.`) || path.startsWith(`${p}[`))) continue;
    if (!(path in actual)) {
      if (!insideEmptyArray(path, actual)) problems.push(`thiếu ${path} (${expected})`);
      continue;
    }
    const exp = String(expected).split('|');
    const got = String(actual[path]).split('|');
    if (exp.includes('null') || got.every((g) => g === 'null' || exp.includes(g))) continue;
    problems.push(`${path}: mong đợi ${expected}, nhận ${actual[path]}`);
  }
  return problems;
}
