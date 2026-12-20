// Level 5: one request's whole trip, step by step, plus a map of where visitors land.

import { el } from '../lib/dom.js';
import { createMap } from '../lib/net.js';

const STEPS = [
  {
    at: 'visitor',
    from: null,
    text: 'Your friend types demo.example.com into their browser. Here we go.',
  },
  {
    at: 'dns',
    from: 'visitor',
    text: 'DNS looks up the name. It finds a CNAME pointing to <tunnel-id>.cfargotunnel.com, which belongs to Cloudflare. Your home IP never shows up in DNS.',
  },
  {
    at: 'near',
    from: 'dns',
    text: "The request goes to the nearest Cloudflare data center. Cloudflare uses the same IPs everywhere (anycast), so the internet's routing just sends you to whichever one is closest.",
  },
  {
    at: 'home',
    from: 'near',
    text: "That data center doesn't have your tunnel, which is fine. Cloudflare passes the request across its own network to one that does.",
  },
  {
    at: 'cfd',
    from: 'home',
    text: 'The request goes down one of the tunnel connections your laptop opened earlier. The router lets it through because your laptop started that connection.',
  },
  {
    at: 'app',
    from: 'cfd',
    text: 'cloudflared checks its ingress rules, finds demo.example.com, and sends the request to http://localhost:3000. Your app responds, and the page goes back up the same way.',
  },
];

export function mountJourney(root) {
  const map = createMap({
    width: 760,
    height: 200,
    nodes: {
      visitor: { x: 50, y: 100, kind: 'phone', label: 'Friend' },
      dns: { x: 170, y: 100, kind: 'cloud', label: 'DNS' },
      near: { x: 310, y: 100, kind: 'edge', label: 'Nearby', sub: 'data center' },
      home: { x: 450, y: 100, kind: 'edge', label: 'Tunnel', sub: 'data center' },
      cfd: { x: 590, y: 100, kind: 'laptop', label: 'cloudflared' },
      app: { x: 710, y: 100, kind: 'phone', label: 'Your app', sub: 'localhost:3000' },
    },
    links: [
      { id: '1', from: 'visitor', to: 'dns', class: 'dashed' },
      { id: '2', from: 'dns', to: 'near', class: 'dashed' },
      { id: '3', from: 'near', to: 'home', class: 'dashed' },
      { id: '4', from: 'home', to: 'cfd' },
      { id: '5', from: 'cfd', to: 'app' },
    ],
  });

  let i = 0;
  let busy = false;
  const count = el('p', { class: 'step-count' });
  const text = el('p', { class: 'step-text', 'aria-live': 'polite' });
  const back = el('button', { class: 'btn-secondary' }, 'Step back');
  const next = el('button', {}, 'Next step');

  function draw() {
    const s = STEPS[i];
    count.textContent = `Step ${i + 1} of ${STEPS.length}`;
    text.textContent = s.text;
    for (const id of ['visitor', 'dns', 'near', 'home', 'cfd', 'app']) map.node(id).g.classList.toggle('lit', id === s.at);
    back.disabled = i === 0 || busy;
    next.disabled = busy;
    next.textContent = i === STEPS.length - 1 ? 'Again, from the top' : 'Next step';
  }

  next.addEventListener('click', async () => {
    if (i === STEPS.length - 1) {
      i = 0;
      return draw();
    }
    i++;
    busy = true;
    draw();
    await map.send([STEPS[i].from, STEPS[i].at], { speed: 600 });
    busy = false;
    draw();
  });
  back.addEventListener('click', () => {
    i = Math.max(0, i - 1);
    draw();
  });

  draw();
  root.append(map.el, count, text, el('div', {}, back, next));
}

// A pretend world with a few data centers. Click to move the visitor.
// Positions are rough, the map is not to scale.
const DCS = [
  { name: 'Seattle', x: 110, y: 95 },
  { name: 'New York', x: 225, y: 110 },
  { name: 'São Paulo', x: 260, y: 245 },
  { name: 'London', x: 395, y: 85, home: true },
  { name: 'Lagos', x: 405, y: 190 },
  { name: 'Mumbai', x: 545, y: 160 },
  { name: 'Singapore', x: 615, y: 200 },
  { name: 'Tokyo', x: 690, y: 115 },
  { name: 'Sydney', x: 705, y: 275 },
];

export function mountAnycast(root) {
  const map = createMap({ width: 780, height: 320, nodes: {} });
  const svg = map.svg;
  svg.classList.add('worldmap');
  svg.setAttribute('aria-label', 'A simple world map with data centers. Click to move the visitor.');

  const toNear = map.svgEl('line', { class: 'route' });
  const toHome = map.svgEl('line', { class: 'route backbone' });
  map.layers.links.append(toNear, toHome);

  for (const d of DCS) {
    map.layers.nodes.append(
      map.svgEl('circle', { cx: d.x, cy: d.y, r: d.home ? 9 : 7, class: `dc-dot${d.home ? ' home' : ''}` }),
      map.svgEl('text', { x: d.x + 11, y: d.y + 4, class: 'dc-name' }, d.home ? `${d.name} (your tunnel)` : d.name),
    );
  }
  const you = map.svgEl('circle', { r: 9, class: 'you-dot' });
  map.layers.fx.append(you);

  const msg = el('p', { 'aria-live': 'polite' });
  const home = DCS.find((d) => d.home);

  function place(x, y) {
    you.setAttribute('cx', x);
    you.setAttribute('cy', y);
    const near = DCS.reduce((best, d) => (Math.hypot(d.x - x, d.y - y) < Math.hypot(best.x - x, best.y - y) ? d : best));
    toNear.setAttribute('x1', x);
    toNear.setAttribute('y1', y);
    toNear.setAttribute('x2', near.x);
    toNear.setAttribute('y2', near.y);
    toHome.setAttribute('x1', near.x);
    toHome.setAttribute('y1', near.y);
    toHome.setAttribute('x2', home.x);
    toHome.setAttribute('y2', home.y);
    toHome.style.display = near === home ? 'none' : '';
    msg.textContent =
      near === home
        ? `The visitor lands in ${near.name}, which already has your tunnel. Shortest trip possible. Nice when it happens.`
        : `The visitor lands in ${near.name} first (green), then Cloudflare carries the request over to ${home.name} where your tunnel is (orange, dashed).`;
  }

  svg.addEventListener('click', (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    place(p.x, p.y);
  });

  // keyboard-friendly way to move the visitor too
  const PLACES = [
    ["Brazil", 280, 230],
    ["Canada", 160, 70],
    ["Kenya", 470, 215],
    ["Germany", 420, 75],
    ["India", 555, 150],
    ["Japan", 700, 100],
    ["Australia", 680, 260],
  ];
  const pick = el(
    "select",
    { "aria-label": "Put the visitor in", onchange: (e) => { const p = PLACES[+e.target.value]; place(p[1], p[2]); } },
    PLACES.map(([n], i) => el("option", { value: i }, n)),
  );

  place(PLACES[0][1], PLACES[0][2]);
  root.append(el("label", {}, "Put the visitor in ", pick), map.el, msg, el('p', { class: 'muted small' }, 'Click anywhere on the map to move the visitor. It\'s not to scale, and Cloudflare has way more data centers than this, but you get the idea.'));
}
