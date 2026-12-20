// Levels 6-8: ingress rules, an exposed admin page, and the routing challenge.

import { el } from '../lib/dom.js';
import { createEditor } from '../lib/editor.js';
import { createMap } from '../lib/net.js';

// --- level 6 ---
export function mountIngress(root) {
  const editor = createEditor({
    rules: [
      { hostname: 'demo.example.com', path: '', service: 'http://localhost:3000' },
      { hostname: 'api.example.com', path: '^/v1/', service: 'http://localhost:8080' },
      { hostname: '', path: '', service: 'http_status:404' },
    ],
    requests: [
      { url: 'https://demo.example.com/' },
      { url: 'https://demo.example.com/about' },
      { url: 'https://api.example.com/v1/users' },
      { url: 'https://api.example.com/admin' },
      { url: 'https://random.example.com/' },
    ],
  });
  root.append(
    editor.el,
    el(
      'p',
      { class: 'muted small' },
      'Have a play: move the 404 rule to the top. Delete it. Change the api path to ^/v2/. Add a rule for *.example.com above the others. You can\'t break anything real here.',
    ),
  );
}

// --- level 7 ---
export function mountExposure(root) {
  const map = createMap({
    height: 260,
    nodes: {
      you: { x: 70, y: 50, kind: 'phone', label: 'You (logged in)', labelY: 38 },
      stranger: { x: 70, y: 135, kind: 'phone', label: 'A stranger', labelY: 38 },
      bot: { x: 70, y: 215, kind: 'bot', label: 'A scanner bot', labelY: 32 },
      edge: { x: 340, y: 135, kind: 'edge', label: 'Cloudflare', labelY: 40 },
      admin: { x: 610, y: 135, kind: 'laptop', label: 'Admin panel', sub: 'localhost:8000' },
    },
    links: [
      { id: 'a', from: 'you', to: 'edge', class: 'dashed' },
      { id: 'b', from: 'stranger', to: 'edge', class: 'dashed' },
      { id: 'c', from: 'bot', to: 'edge', class: 'dashed' },
      { id: 'd', from: 'edge', to: 'admin' },
    ],
  });
  const access = el('input', { type: 'checkbox', id: 'access' });
  const log = el('div', { class: 'log', 'aria-live': 'polite' });
  let busy = false;

  async function go() {
    if (busy) return;
    busy = true;
    log.replaceChildren();
    const who = [
      ['you', 'You', '#22c55e', true],
      ['stranger', 'Stranger', '#f87171', false],
      ['bot', 'Bot', '#f87171', false],
    ];
    await Promise.all(
      who.map(async ([id, name, color, loggedIn], i) => {
        await new Promise((r) => setTimeout(r, i * 200));
        const stopped = access.checked && !loggedIn;
        await map.send([id, 'edge', 'admin'], { color, stopAt: stopped ? 'edge' : null });
        log.append(
          el(
            'div',
            { class: stopped || loggedIn ? 'ok' : 'bad' },
            stopped ? `${name}: hit a login page at Cloudflare, never reached your laptop` : `${name}: opened your admin panel`,
          ),
        );
      }),
    );
    busy = false;
  }

  root.append(
    map.el,
    el('label', {}, access, ' Put Cloudflare Access (a login check) in front of admin.example.com'),
    el('div', {}, el('button', { onclick: go }, 'Send all three')),
    log,
  );
}

// --- level 8 ---
const REQUESTS = [
  { who: 'Anyone', url: 'https://example.com/', expect: { service: 'http://localhost:3000', login: false } },
  { who: 'Anyone', url: 'https://www.example.com/about', expect: { service: 'http://localhost:3000', login: false } },
  { who: 'Anyone', url: 'https://example.com/api/scores', expect: { service: 'http://localhost:8080', login: false } },
  { who: 'You', url: 'https://dash.example.com/', expect: { service: 'http://localhost:9000', login: true } },
  { who: 'Anyone', url: 'https://dash.example.com/settings', expect: { service: 'http://localhost:9000', login: true } },
  { who: 'A scanner', url: 'https://old.example.com/', expect: { service: 'http_status:404' } },
];

export function mountChallenge(root) {
  const score = el('p', { class: 'score', 'aria-live': 'polite' });
  const leak = el('p', { class: 'bad' });

  const editor = createEditor({
    access: true,
    rules: [{ hostname: '', path: '', service: 'http_status:404' }],
    requests: REQUESTS,
    onChange: (results, errs) => {
      const right = errs.length ? 0 : results.filter((r) => r.ok).length;
      score.textContent = right === results.length ? `All ${right} right. Look at you.` : `${right} of ${results.length} going to the right place.`;
      // is the dashboard reachable without logging in?
      const open = !errs.length && results.some((r) => r.match && r.match.rule.service.trim() === 'http://localhost:9000' && !r.match.rule.access);
      leak.textContent = open ? 'Careful, your private dashboard is open to anyone right now. Worth fixing that one.' : '';
    },
  });

  root.append(
    el(
      'ul',
      {},
      el('li', {}, 'Your website runs on ', el('code', {}, 'http://localhost:3000'), '. It should answer on example.com and www.example.com.'),
      el('li', {}, 'Your API runs on ', el('code', {}, 'http://localhost:8080'), '. It should only get paths that start with /api/.'),
      el('li', {}, 'Your private dashboard runs on ', el('code', {}, 'http://localhost:9000'), ' at dash.example.com. Only you should get in.'),
      el('li', {}, 'Everything else should get ', el('code', {}, 'http_status:404'), '.'),
    ),
    editor.el,
    score,
    leak,
    el(
      'p',
      { class: 'muted small' },
      'In the real Cloudflare dashboard, Access is set up per hostname, not in the config file. It\'s on the rule here just to keep things in one place, so don\'t go looking for it in your config.',
    ),
  );
}
