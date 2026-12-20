// A small copy of how cloudflared picks an ingress rule.
// Rules are checked first to last; the first match wins.
// hostname: exact, or a leading wildcard like *.example.com
// path: a regular expression, matched anywhere in the path (like Go's regexp MatchString)
// The last rule has to be a catch-all (no hostname, no path).

export function hostMatches(pattern, host) {
  if (!pattern) return true;
  if (pattern.startsWith('*.')) return host.endsWith(pattern.slice(1)) && host.length > pattern.length - 1;
  return pattern === host;
}

export function pathMatches(pattern, path) {
  if (!pattern) return true;
  try {
    return new RegExp(pattern).test(path);
  } catch {
    return false; // a broken regex never matches
  }
}

export function badPath(pattern) {
  if (!pattern) return null;
  try {
    new RegExp(pattern);
    return null;
  } catch (e) {
    return 'not a valid regular expression';
  }
}

export const isCatchAll = (r) => !r.hostname && !r.path;

/** Returns { index, rule } of the first matching rule, or null. */
export function match(rules, url) {
  const u = new URL(url);
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (hostMatches(r.hostname.trim(), u.hostname) && pathMatches(r.path.trim(), u.pathname)) {
      return { index: i, rule: r };
    }
  }
  return null;
}

/** Problems that would stop cloudflared from starting. */
export function validate(rules) {
  const errors = [];
  if (!rules.length) errors.push('There are no rules.');
  else if (!isCatchAll(rules[rules.length - 1])) errors.push('The last rule has to be a catch-all: leave its hostname and path empty.');
  rules.forEach((r, i) => {
    if (!r.service.trim()) errors.push(`Rule ${i + 1} has no service.`);
    const p = badPath(r.path.trim());
    if (p) errors.push(`Rule ${i + 1}: path is ${p}.`);
    if (r.hostname.includes('*') && !r.hostname.startsWith('*.')) errors.push(`Rule ${i + 1}: a wildcard can only go at the start, like *.example.com.`);
  });
  return errors;
}

/** The YAML that cloudflared would read. */
export function toYaml(rules) {
  const lines = ['ingress:'];
  for (const r of rules) {
    const parts = [];
    if (r.hostname.trim()) parts.push(`hostname: ${r.hostname.trim()}`);
    if (r.path.trim()) parts.push(`path: ${r.path.trim()}`);
    parts.push(`service: ${r.service.trim() || '???'}`);
    lines.push(`  - ${parts[0]}`);
    for (const p of parts.slice(1)) lines.push(`    ${p}`);
  }
  return lines.join('\n');
}
