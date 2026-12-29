// Renames JSON keys so each mock has its own response format instead of a copy of the provider's.
// A map entry is either "key" (renamed everywhere) or "parent.key" (only inside that parent; for items of an
// array the parent is the array's key). Parents are matched by their ORIGINAL name. A null target drops the key.

const target = (map, parent, key) => {
  const specific = `${parent}.${key}`;
  return specific in map ? map[specific] : key in map ? map[key] : key;
};

export function renameKeys(value, map, parent = '$') {
  if (Array.isArray(value)) return value.map((v) => renameKeys(v, map, parent));
  if (value === null || typeof value !== 'object' || Buffer.isBuffer(value)) return value;
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    const name = target(map, parent, key);
    if (name !== null) out[name] = renameKeys(v, map, key);
  }
  return out;
}

/** Same renaming for a contract path such as "$.results[].vote_average"; null when the key is dropped. */
export function renamePath(path, map) {
  const parts = path.split('.');
  let parent = '$';
  const out = [parts[0]];
  for (const part of parts.slice(1)) {
    const key = part.replace(/\[\]$/, '');
    const name = target(map, parent, key);
    if (name === null) return null;
    out.push(name + part.slice(key.length));
    parent = key;
  }
  return out.join('.');
}

export function renameContractShape(shape, map) {
  return Object.fromEntries(Object.entries(shape).map(([p, t]) => [renamePath(p, map), t]).filter(([p]) => p !== null));
}
