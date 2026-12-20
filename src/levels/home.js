// Levels 1-3: why your friend can't reach you, port forwarding, and why outbound works.

import { el } from '../lib/dom.js';
import { createMap, wait } from '../lib/net.js';

// 203.0.113.x is an address range reserved for examples, so it's nobody's real IP.
const HOME_IP = '203.0.113.7';

const homeNodes = (extra = {}) => ({
  friend: { x: 70, y: 140, kind: 'phone', label: 'Your friend' },
  net: { x: 250, y: 140, kind: 'internet', label: 'The internet' },
  router: { x: 450, y: 140, kind: 'router', label: 'Your router', sub: HOME_IP },
  laptop: { x: 630, y: 140, kind: 'laptop', label: 'Your laptop', sub: '192.168.1.20:3000' },
  ...extra,
});

const homeLinks = [
  { id: 'a', from: 'friend', to: 'net' },
  { id: 'b', from: 'net', to: 'router' },
  { id: 'c', from: 'router', to: 'laptop', class: 'dashed' },
];

// --- level 1 ---
export function mountBlocked(root) {
  const map = createMap({ height: 230, nodes: homeNodes(), links: homeLinks });
  const msg = el('p', { class: 'status', 'aria-live': 'polite' }, 'Go on, pick how your friend tries to reach you.');
  let busy = false;

  async function run(kind) {
    if (busy) return;
    busy = true;
    if (kind === 'home') {
      msg.textContent = `Your friend sends a request to ${HOME_IP}:3000...`;
      await map.send(['friend', 'net', 'router'], { stopAt: 'router', label: ':3000' });
      msg.textContent = "The router got it, but nobody inside asked for this, so it got dropped. Rude, but fair.";
    } else {
      msg.textContent = 'Your friend sends a request to 192.168.1.20:3000...';
      await map.send(['friend', 'net'], { stopAt: 'net', label: '192.168…' });
      msg.textContent = "Lost. 192.168.x.x addresses only exist inside a home network, and millions of homes reuse the same ones.";
    }
    busy = false;
  }

  root.append(
    map.el,
    el('button', { onclick: () => run('local') }, "Visit my laptop's address"),
    el('button', { onclick: () => run('home') }, "Visit my router's address"),
    msg,
  );
}

// --- level 2 ---
const PROBES = ['/wp-admin', '/.env', '/phpmyadmin', '/login', '/.git/config', '/admin', '/shell.php', '/api/keys'];

export function mountForward(root) {
  const nodes = homeNodes({
    bot1: { x: 170, y: 40, kind: 'bot', label: 'Bot', labelY: -24 },
    bot2: { x: 330, y: 40, kind: 'bot', label: 'Bot', labelY: -24 },
  });
  const map = createMap({
    height: 230,
    nodes,
    links: [...homeLinks, { id: 'x', from: 'bot1', to: 'net', class: 'dashed' }, { id: 'y', from: 'bot2', to: 'net', class: 'dashed' }],
  });
  const toggle = el('input', { type: 'checkbox', id: 'fwd' });
  const msg = el('p', { class: 'status', 'aria-live': 'polite' });
  const log = el('div', { class: 'log', hidden: true, 'aria-live': 'polite' });
  let hits = 0;

  function show() {
    map.link('c').classList.toggle('open', toggle.checked);
    msg.textContent = toggle.checked
      ? `Port 3000 on ${HOME_IP} now goes straight to your laptop.`
      : 'The router blocks everything that comes in. Try your friend first.';
  }
  toggle.addEventListener('change', show);

  async function friend() {
    const r = await map.send(['friend', 'net', 'router', 'laptop'], { stopAt: toggle.checked ? null : 'router', label: ':3000' });
    msg.textContent =
      r === 'arrived'
        ? `It works! Your friend sees your site. But now they also know your home IP: ${HOME_IP}.`
        : 'Blocked. Turn on port forwarding and try again, if you want to see the catch.';
  }

  async function bots() {
    log.hidden = false;
    const runs = [];
    for (let i = 0; i < 8; i++) {
      const from = i % 2 ? 'bot2' : 'bot1';
      const path = PROBES[i];
      runs.push(
        wait(i * 250).then(async () => {
          const r = await map.send([from, 'net', 'router', 'laptop'], {
            color: '#f87171',
            stopAt: toggle.checked ? null : 'router',
            speed: 350,
          });
          hits += r === 'arrived' ? 1 : 0;
          log.append(
            el('div', { class: r === 'arrived' ? 'bad' : 'ok' }, `bot GET ${path}  ${r === 'arrived' ? 'reached your laptop' : 'dropped by router'}`),
          );
          log.scrollTop = log.scrollHeight;
        }),
      );
    }
    await Promise.all(runs);
    msg.textContent = toggle.checked
      ? `${hits} bot requests hit your laptop. Nobody sent them a link. They just scan every address on the internet, all day.`
      : 'With the port closed, every bot request got stopped at the router.';
  }

  show();
  root.append(
    map.el,
    el('label', {}, toggle, ' Forward port 3000 to my laptop'),
    el('div', {}, el('button', { onclick: friend }, 'Friend visits'), el('button', { class: 'btn-secondary', onclick: bots }, 'Wait a while on the internet')),
    msg,
    log,
    el('p', { class: 'muted small' }, 'These bots are fake, don\'t worry. But real scanners actually do try paths like these on any open port.'),
  );
}

// --- level 3 ---
export function mountOutbound(root) {
  const map = createMap({
    height: 230,
    nodes: {
      site: { x: 70, y: 140, kind: 'phone', label: 'A website', sub: 'example.com' },
      net: { x: 250, y: 140, kind: 'internet', label: 'The internet' },
      router: { x: 450, y: 140, kind: 'router', label: 'Your router', sub: HOME_IP },
      laptop: { x: 630, y: 140, kind: 'laptop', label: 'Your laptop' },
    },
    links: [
      { id: 'a', from: 'site', to: 'net' },
      { id: 'b', from: 'net', to: 'router' },
      { id: 'c', from: 'router', to: 'laptop' },
    ],
  });
  const table = el('ul', { class: 'log', 'aria-label': "Router's conversation list" });
  const msg = el('p', { class: 'status', 'aria-live': 'polite' });
  let open = false;

  function drawTable() {
    table.replaceChildren(
      el('li', {}, "Router's list of conversations your devices started:"),
      open ? el('li', { class: 'ok' }, '  laptop  <->  example.com:443') : el('li', {}, '  (empty)'),
    );
  }

  async function out() {
    msg.textContent = 'Your laptop asks example.com for a page...';
    await map.send(['laptop', 'router', 'net', 'site'], { label: 'GET /' });
    open = true;
    drawTable();
    await map.send(['site', 'net', 'router', 'laptop'], { color: '#22c55e', label: 'reply' });
    msg.textContent = 'The reply got in, because the router remembers your laptop started this conversation.';
  }

  async function inbound() {
    msg.textContent = 'A stranger tries to start a conversation with your laptop...';
    await map.send(['site', 'net', 'router'], { stopAt: 'router', color: '#f87171', label: 'hello?' });
    msg.textContent = "Dropped. Nobody inside started this, so it's not on the router's list.";
  }

  drawTable();
  root.append(
    map.el,
    el('button', { onclick: out }, 'Laptop opens a website'),
    el('button', { class: 'btn-secondary', onclick: inbound }, 'Stranger connects in'),
    msg,
    table,
  );
}
