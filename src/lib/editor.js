// An editable list of ingress rules with live results for a set of test requests.

import { el } from './dom.js';
import { match, validate, toYaml } from './ingress.js';

/**
 * opts.rules: [{ hostname, path, service, access? }]
 * opts.requests: [{ url, who?, expect? }]
 * opts.access: show a "login required" column
 * opts.onChange(results): called after every edit
 */
export function createEditor({ rules: start, requests, access = false, onChange }) {
  let rules = start.map((r) => ({ access: false, ...r }));

  const table = el('table', { class: 'rules' });
  const errors = el('div', { class: 'errors', 'aria-live': 'polite' });
  const list = el('ul', { class: 'requests', 'aria-live': 'polite' });
  const yaml = el('pre', { class: 'yaml' });

  const field = (r, key, placeholder) =>
    el('input', {
      type: 'text',
      value: r[key],
      placeholder,
      spellcheck: 'false',
      autocomplete: 'off',
      'aria-label': key,
      oninput: (e) => {
        r[key] = e.target.value;
        update();
      },
    });

  function move(i, d) {
    const j = i + d;
    if (j < 0 || j >= rules.length) return;
    [rules[i], rules[j]] = [rules[j], rules[i]];
    drawTable();
  }

  function drawTable() {
    table.replaceChildren(
      el(
        'tr',
        {},
        el('th', {}, '#'),
        el('th', {}, 'hostname'),
        el('th', {}, 'path (regex)'),
        el('th', {}, 'service'),
        access ? el('th', {}, 'login required') : null,
        el('th', {}, ''),
      ),
      ...rules.map((r, i) =>
        el(
          'tr',
          { 'data-i': i },
          el('td', { class: 'n' }, String(i + 1)),
          el('td', {}, field(r, 'hostname', '(any)')),
          el('td', {}, field(r, 'path', '(any)')),
          el('td', {}, field(r, 'service', 'http://localhost:3000')),
          access
            ? el(
                'td',
                {},
                el('input', {
                  type: 'checkbox',
                  checked: r.access,
                  'aria-label': `Require login for rule ${i + 1}`,
                  onchange: (e) => {
                    r.access = e.target.checked;
                    update();
                  },
                }),
              )
            : null,
          el(
            'td',
            {},
            el('button', { class: 'row-btn btn-secondary', title: 'Move up', 'aria-label': `Move rule ${i + 1} up`, onclick: () => move(i, -1) }, 'up'),
            el('button', { class: 'row-btn btn-secondary', title: 'Move down', 'aria-label': `Move rule ${i + 1} down`, onclick: () => move(i, 1) }, 'down'),
            el(
              'button',
              {
                class: 'row-btn btn-secondary',
                title: 'Delete',
                'aria-label': `Delete rule ${i + 1}`,
                onclick: () => {
                  rules.splice(i, 1);
                  drawTable();
                },
              },
              'x',
            ),
          ),
        ),
      ),
    );
    update();
  }

  function update() {
    const errs = validate(rules);
    errors.replaceChildren(...errs.map((e) => el('p', {}, e)), errs.length ? el('p', {}, 'cloudflared won\'t start with these rules, sorry. Fix the bits above and it\'ll be happy.') : '');
    yaml.textContent = toYaml(rules);

    const results = requests.map((q) => {
      const m = errs.length ? null : match(rules, q.url);
      return { ...q, match: m };
    });

    list.replaceChildren(
      ...results.map((r) => {
        let to;
        let cls = '';
        if (errs.length) {
          to = 'tunnel not running';
          cls = 'miss';
        } else if (!r.match) {
          to = 'no rule matched';
          cls = 'miss';
        } else {
          const rule = r.match.rule;
          to = `rule ${r.match.index + 1}: ${rule.service.trim()}`;
          if (rule.access) to += ' (asks for login first)';
        }
        if (r.expect) {
          const ok = check(r);
          cls = ok ? 'right' : 'wrong';
          r.ok = ok;
        }
        const li = el('li', { class: cls }, r.who ? `${r.who}: ` : '', r.url, el('br'), el('span', { class: 'to' }, '  goes to ', to));
        li.addEventListener('mouseenter', () => highlight(r.match?.index));
        li.addEventListener('mouseleave', () => highlight(null));
        return li;
      }),
    );
    onChange?.(results, errs);
  }

  // does a result do what the challenge expects?
  function check(r) {
    if (!r.match) return false;
    const rule = r.match.rule;
    if (rule.service.trim() !== r.expect.service) return false;
    if (r.expect.login != null && !!rule.access !== r.expect.login) return false;
    return true;
  }

  function highlight(i) {
    table.querySelectorAll('tr[data-i]').forEach((tr) => tr.classList.toggle('hit', +tr.dataset.i === i));
  }

  const addBtn = el(
    'button',
    {
      class: 'btn-secondary',
      onclick: () => {
        // new rules go just above the last one, so the catch-all stays at the bottom
        rules.splice(Math.max(0, rules.length - 1), 0, { hostname: '', path: '', service: '', access: false });
        drawTable();
      },
    },
    'Add another rule',
  );

  drawTable();
  return {
    el: el(
      'div',
      {},
      el('div', { class: 'rules-wrap' }, table),
      addBtn,
      errors,
      el('p', { class: 'muted small' }, 'Incoming requests (hover one to see which rule caught it, it\'s quite satisfying):'),
      list,
      el('details', {}, el('summary', {}, 'Show the config file cloudflared reads'), yaml),
    ),
    getRules: () => rules,
  };
}
