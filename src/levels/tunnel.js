// Level 4: cloudflared opens 4 connections to 2 data centers. Cut them and see what still works.

import { el } from '../lib/dom.js';
import { createMap, wait } from '../lib/net.js';

export function mountTunnel(root) {
  const nodes = {
    laptop: { x: 90, y: 155, kind: 'laptop', label: 'Your laptop', sub: 'running cloudflared' },
    A: { x: 390, y: 60, kind: 'edge', label: 'Data center A', labelY: 40 },
    B: { x: 390, y: 250, kind: 'edge', label: 'Data center B', labelY: 40 },
    visitor: { x: 630, y: 155, kind: 'phone', label: 'Visitor' },
  };
  const map = createMap({
    height: 320,
    nodes,
    links: [
      { id: 'va', from: 'visitor', to: 'A', class: 'dashed' },
      { id: 'vb', from: 'visitor', to: 'B', class: 'dashed' },
      { id: 'ab', from: 'A', to: 'B', class: 'dashed' },
    ],
  });

  // the 4 tunnel connections, drawn as slightly separated parallel lines
  const conns = [
    { dc: 'A', dy: -7 },
    { dc: 'A', dy: 7 },
    { dc: 'B', dy: -7 },
    { dc: 'B', dy: 7 },
  ].map((c, i) => {
    const a = nodes.laptop;
    const b = nodes[c.dc];
    const line = map.svgEl('line', { x1: a.x + 30, y1: a.y + c.dy, x2: b.x - 30, y2: b.y + c.dy, class: 'conn hidden' });
    const hit = map.svgEl('line', { x1: a.x + 30, y1: a.y + c.dy, x2: b.x - 30, y2: b.y + c.dy, class: 'conn-hit' });
    hit.append(map.svgEl('title', {}, `Connection ${i + 1} to data center ${c.dc}. Click to cut it.`));
    map.layers.links.append(line, hit);
    const conn = { ...c, line, hit, cut: false };
    hit.addEventListener('click', () => {
      if (!started) return;
      conn.cut = !conn.cut;
      draw();
    });
    return conn;
  });

  const down = { A: false, B: false };
  let started = false;
  const status = el('p', { class: 'status', 'aria-live': 'polite' });
  const msg = el('p', { 'aria-live': 'polite' }, 'Hit "Start cloudflared" when you\'re ready to open the tunnel.');

  for (const dc of ['A', 'B']) {
    const g = map.node(dc).g;
    g.classList.add('clickable');
    g.addEventListener('click', () => {
      if (!started) return;
      down[dc] = !down[dc];
      msg.textContent = down[dc]
        ? `Data center ${dc} went offline. Its connections are gone with it.`
        : `Data center ${dc} is back.`;
      draw();
    });
  }

  const alive = (c) => !c.cut && !down[c.dc];
  const liveAt = (dc) => conns.some((c) => c.dc === dc && alive(c));

  function draw() {
    conns.forEach((c) => {
      c.line.classList.toggle('hidden', !c.shown);
      c.line.classList.toggle('cut', c.shown && !alive(c));
    });
    for (const dc of ['A', 'B']) map.node(dc).g.classList.toggle('down', down[dc]);
    const n = conns.filter(alive).length;
    status.textContent = started ? `Live tunnel connections: ${n} of 4` : 'Tunnel not running';
    startBtn.disabled = started;
  }

  async function start() {
    started = true;
    msg.textContent = 'cloudflared dials out to Cloudflare. Your router lets it through, because the laptop started these calls.';
    for (const c of conns) {
      c.shown = true;
      draw();
      await wait(300);
    }
    msg.textContent = 'Four connections, two data centers. Go ahead, click a line to cut it, or click a data center to take it offline. See what survives.';
  }

  async function visit() {
    if (!started) {
      msg.textContent = 'Nothing listening yet. Start cloudflared first, then try again.';
      return;
    }
    // the visitor lands on the nearest working data center (A, unless it's down)
    const entry = !down.A ? 'A' : !down.B ? 'B' : null;
    if (!entry) {
      await map.send(['visitor', 'A'], { stopAt: 'A', color: '#f87171' });
      msg.textContent = 'Both data centers are down. (In real life Cloudflare has hundreds, so this basically never happens.)';
      return;
    }
    const target = liveAt(entry) ? entry : liveAt(entry === 'A' ? 'B' : 'A') ? (entry === 'A' ? 'B' : 'A') : null;
    if (!target) {
      await map.send(['visitor', entry], { stopAt: entry, color: '#f87171' });
      msg.textContent = 'The visitor reached Cloudflare, but there are no tunnel connections left, so they get an error page.';
      return;
    }
    const path = entry === target ? ['visitor', entry, 'laptop'] : ['visitor', entry, target, 'laptop'];
    await map.send(path, { label: 'GET /' });
    await map.send([...path].reverse(), { color: '#22c55e', label: 'page' });
    msg.textContent =
      entry === target
        ? `Went in at data center ${entry} and straight down a tunnel connection.`
        : `Data center ${entry} had no live connection, so Cloudflare passed it across to ${target}, which still does.`;
  }

  function fix() {
    conns.forEach((c) => (c.cut = false));
    down.A = down.B = false;
    msg.textContent = 'All reconnected. Nice, cloudflared retries on its own when a connection drops.';
    draw();
  }

  const startBtn = el('button', { onclick: start }, 'Start cloudflared');
  draw();
  root.append(
    map.el,
    status,
    el('div', {}, startBtn, el('button', { onclick: visit }, 'Send a visitor'), el('button', { class: 'btn-secondary', onclick: fix }, 'Reconnect everything')),
    msg,
  );
}
