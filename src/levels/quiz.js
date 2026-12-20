// A short quiz at the end, one question at a time. Edit the questions freely.

import { el } from '../lib/dom.js';

const QUESTIONS = [
  {
    q: "Why can't your friend open http://192.168.1.20:3000 from their house?",
    options: ["Your laptop is turned off", "That address only exists inside your home network", "Port 3000 is too high"],
    answer: 1,
    why: "192.168.x.x addresses are private. Millions of homes reuse them, so the internet doesn't know which one you mean.",
  },
  {
    q: "With a Cloudflare Tunnel, which way does the connection between your laptop and Cloudflare start?",
    options: ["Your laptop connects out to Cloudflare", "Cloudflare connects in to your laptop", "Your friend connects straight to your laptop"],
    answer: 0,
    why: "cloudflared dials out. Routers allow outgoing connections, so you don't have to open anything for incoming ones.",
  },
  {
    q: "One of the four tunnel connections drops. What happens to your site?",
    options: ["It goes down until you restart", "Cloudflare deletes the tunnel", "It keeps working over the other connections"],
    answer: 2,
    why: "That's why cloudflared keeps four connections to two data centers. It reconnects on its own, so you don't have to babysit it.",
  },
  {
    q: "Your rules are: 1) *.example.com goes to localhost:4000, 2) demo.example.com goes to localhost:3000, 3) everything else gets a 404. Where does demo.example.com go?",
    options: ["localhost:3000", "localhost:4000", "A 404 page"],
    answer: 1,
    why: "Rules are checked top to bottom, first match wins. *.example.com already matches demo.example.com, so rule 2 never gets a chance. Put specific rules above wildcards.",
  },
  {
    q: "You point a tunnel at your router's admin page so you can check it from school. Is that safe?",
    options: ["Only if you put a login check like Cloudflare Access in front", "Yes, tunnels hide everything"],
    answer: 0,
    why: "The tunnel hides your IP and closes ports, but whatever you point it at is public unless something checks who's asking.",
  },
];

export function mountQuiz(root) {
  let index = 0;
  let right = 0;

  function showQuestion() {
    const item = QUESTIONS[index];
    const last = index === QUESTIONS.length - 1;
    const feedback = el('p', { 'aria-live': 'polite' });
    const nav = el('div', { class: 'quiz-nav' });
    const buttons = item.options.map((text, oi) =>
      el('button', { class: 'btn-secondary quiz-option', type: 'button', onclick: () => pick(oi) }, text),
    );

    function pick(oi) {
      buttons.forEach((b) => (b.disabled = true));
      buttons[item.answer].classList.add('correct');
      const ok = oi === item.answer;
      if (!ok) buttons[oi].classList.add('wrong');
      if (ok) right++;
      feedback.replaceChildren(el('strong', { class: ok ? 'ok' : 'bad' }, ok ? 'Right. ' : 'Not quite, but close. '), item.why);
      const next = el(
        'button',
        {
          type: 'button',
          onclick: () => {
            index++;
            if (index < QUESTIONS.length) showQuestion();
            else showScore();
          },
        },
        last ? 'See your score' : 'Next question',
      );
      nav.append(next);
    }

    root.replaceChildren(
      el('p', { class: 'muted small quiz-progress' }, `Question ${index + 1} of ${QUESTIONS.length}`),
      el('div', { class: 'quiz-q' }, el('p', {}, item.q), el('div', {}, buttons), feedback, nav),
    );
  }

  function showScore() {
    const note =
      right === QUESTIONS.length
        ? 'All of them. Okay, show-off.'
        : right >= 3
          ? 'Decent. Most of it stuck.'
          : 'Worth another run. No shame in it.';
    root.replaceChildren(
      el('p', { class: 'quiz-score', 'aria-live': 'polite' }, `You got ${right} out of ${QUESTIONS.length}.`),
      el('p', {}, note),
      el('div', { class: 'quiz-nav' }, el('button', { type: 'button', onclick: restart }, 'Run it back')),
    );
  }

  function restart() {
    index = 0;
    right = 0;
    showQuestion();
  }

  showQuestion();
}
