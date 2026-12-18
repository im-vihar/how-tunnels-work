// Tiny DOM helper: el('div', { class: 'x', onclick: fn }, 'text', child)

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
}

export const $ = (sel, root = document) => root.querySelector(sel);

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
