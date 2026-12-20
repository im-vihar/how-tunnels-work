// A tiny SVG network map: boxes for devices, lines between them,
// and dots ("packets") that travel along a path.

const NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}, text) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
}

const SHAPES = {
  // each returns an SVG group centred on 0,0
  laptop: () => {
    const g = svgEl('g');
    g.append(svgEl('rect', { x: -26, y: -20, width: 52, height: 34, rx: 3, class: 'n-body' }));
    g.append(svgEl('rect', { x: -34, y: 14, width: 68, height: 6, rx: 2, class: 'n-body' }));
    return g;
  },
  phone: () => {
    const g = svgEl('g');
    g.append(svgEl('rect', { x: -14, y: -24, width: 28, height: 48, rx: 5, class: 'n-body' }));
    g.append(svgEl('circle', { cx: 0, cy: 17, r: 3, class: 'n-dot' }));
    return g;
  },
  router: () => {
    const g = svgEl('g');
    g.append(svgEl('line', { x1: -14, y1: -10, x2: -20, y2: -28, class: 'n-line' }));
    g.append(svgEl('line', { x1: 14, y1: -10, x2: 20, y2: -28, class: 'n-line' }));
    g.append(svgEl('rect', { x: -32, y: -10, width: 64, height: 24, rx: 4, class: 'n-body' }));
    return g;
  },
  cloud: () => {
    const g = svgEl('g');
    g.append(svgEl('ellipse', { cx: 0, cy: 0, rx: 46, ry: 26, class: 'n-cloud' }));
    return g;
  },
  edge: () => {
    const g = svgEl('g');
    g.append(svgEl('rect', { x: -30, y: -22, width: 60, height: 44, rx: 6, class: 'n-edge' }));
    return g;
  },
  bot: () => {
    const g = svgEl('g');
    g.append(svgEl('rect', { x: -16, y: -16, width: 32, height: 32, rx: 4, class: 'n-bot' }));
    return g;
  },
  internet: () => {
    const g = svgEl('g');
    g.append(svgEl('circle', { cx: 0, cy: 0, r: 28, class: 'n-net' }));
    g.append(svgEl('ellipse', { cx: 0, cy: 0, rx: 12, ry: 28, class: 'n-net' }));
    g.append(svgEl('line', { x1: -28, y1: 0, x2: 28, y2: 0, class: 'n-net' }));
    return g;
  },
};

/**
 * nodes: { id: { x, y, label, kind } }
 * links: [{ id, from, to }]
 * Returns { el, node(id), link(id), send(path, opts) }.
 */
export function createMap({ width = 700, height = 260, nodes, links = [] }) {
  const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, class: 'netmap', role: 'img' });
  const linkLayer = svgEl('g');
  const nodeLayer = svgEl('g');
  const fxLayer = svgEl('g');
  svg.append(linkLayer, nodeLayer, fxLayer);

  const nodeEls = {};
  const linkEls = {};

  for (const [id, n] of Object.entries(nodes)) {
    const g = svgEl('g', { transform: `translate(${n.x},${n.y})`, class: `node kind-${n.kind}` });
    g.append(SHAPES[n.kind]());
    const label = svgEl('text', { y: n.labelY ?? 44, class: 'n-label', 'text-anchor': 'middle' }, n.label);
    g.append(label);
    if (n.sub) g.append(svgEl('text', { y: (n.labelY ?? 44) + 16, class: 'n-sub', 'text-anchor': 'middle' }, n.sub));
    nodeLayer.append(g);
    nodeEls[id] = { g, label, ...n };
  }

  for (const l of links) {
    const a = nodes[l.from];
    const b = nodes[l.to];
    const dy = l.dy || 0; // shift parallel lines apart
    const line = svgEl('line', { x1: a.x, y1: a.y + dy, x2: b.x, y2: b.y + dy, class: `link ${l.class || ''}` });
    linkLayer.append(line);
    linkEls[l.id] = line;
  }

  // a dot travels from node to node; stops early at opts.stopAt with a red cross
  function send(path, { color = '#ef4444', stopAt = null, speed = 450, label = '' } = {}) {
    return new Promise((resolve) => {
      const pts = path.map((id) => nodeEls[id]);
      const dot = svgEl('circle', { r: 8, fill: color, class: 'packet' });
      const tag = label ? svgEl('text', { class: 'packet-label', 'text-anchor': 'middle' }, label) : null;
      fxLayer.append(dot);
      if (tag) fxLayer.append(tag);
      let seg = 0;
      let t0 = performance.now();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const step = (now) => {
        const a = pts[seg];
        const b = pts[seg + 1];
        const t = reduce ? 1 : Math.min(1, (now - t0) / speed);
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', y);
        if (tag) {
          tag.setAttribute('x', x);
          tag.setAttribute('y', y - 14);
        }
        if (t < 1) return requestAnimationFrame(step);
        if (stopAt && path[seg + 1] === stopAt) {
          const cross = svgEl('text', { x: b.x, y: b.y - 30, class: 'blocked-x', 'text-anchor': 'middle' }, '✕');
          fxLayer.append(cross);
          setTimeout(() => {
            dot.remove();
            tag?.remove();
            cross.remove();
          }, 900);
          return resolve('blocked');
        }
        seg++;
        t0 = now;
        if (seg >= pts.length - 1) {
          setTimeout(() => {
            dot.remove();
            tag?.remove();
          }, 250);
          return resolve('arrived');
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // on small screens the map keeps a readable size and scrolls sideways
  const wrap = document.createElement('div');
  wrap.className = 'map-wrap';
  wrap.append(svg);

  return {
    el: wrap,
    svg,
    layers: { links: linkLayer, nodes: nodeLayer, fx: fxLayer },
    svgEl,
    node: (id) => nodeEls[id],
    link: (id) => linkEls[id],
    send,
  };
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
