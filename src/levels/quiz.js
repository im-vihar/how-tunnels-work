// A short quiz at the end. Edit the questions freely.

import { el } from '../lib/dom.js';

const QUESTIONS = [
  {
    q: "Why can't your friend open http://192.168.1.20:3000 from their house?",
    options: ["Your laptop is turned off", "That address only exists inside your home network", "Port 3000 is too high"],
    answer: 1,
    why: "192.168.x.x addresses are private. Millions of homes reuse them, so the internet has no idea which one you mean.",
  },
  {
    q: "With a Cloudflare Tunnel, which way does the connection between your laptop and Cloudflare start?",
    options: ["Your laptop connects out to Cloudflare", "Cloudflare connects in to your laptop", "Your friend connects straight to your laptop"],
    answer: 0,
    why: "cloudflared dials out. Routers allow outgoing connections, so nothing has to be opened for incoming ones.",
  },
  {
    q: "One of the four tunnel connections drops. What happens to your site?",
    options: ["It goes down until you restart", "Cloudflare deletes the tunnel", "It keeps working over the other connections"],
    answer: 2,
    why: "That is why cloudflared keeps four connections to two data centers, and it reconnects on its own.",
  },
  {
    q: "Your rules are: 1) *.example.com goes to localhost:4000, 2) demo.example.com goes to localhost:3000, 3) everything else gets a 404. Where does demo.example.com go?",
    options: ["localhost:3000", "localhost:4000", "A 404 page"],
    answer: 1,
    why: "Rules are checked first to last and the first match wins. *.example.com already matches demo.example.com, so rule 2 never gets a turn. Put specific rules above wildcards.",
  },
  {
    q: "You point a tunnel at your router's admin page so you can check it from school. Is that safe?",
    options: ["Only if you put a login check like Cloudflare Access in front", "Yes, tunnels hide everything"],
    answer: 0,
    why: "The tunnel hides your IP and closes ports, but whatever you point it at is public unless something checks who is asking.",
  },
];

export function mountQuiz(root) {
  let right = 0;
  let answered = 0;
  const score = el('p', { class: 'quiz-score' });

  QUESTIONS.forEach((item, qi) => {
    const feedback = el('p', { 'aria-live': 'polite' });
    const buttons = item.options.map((text, oi) =>
      el('button', { class: 'btn-secondary quiz-option', onclick: () => pick(oi) }, text),
    );

    function pick(oi) {
      buttons.forEach((b) => (b.disabled = true));
      buttons[item.answer].classList.add('correct');
      const ok = oi === item.answer;
      if (!ok) buttons[oi].classList.add('wrong');
      feedback.replaceChildren(el('strong', { class: ok ? 'ok' : 'bad' }, ok ? 'Right. ' : 'Not quite. '), item.why);
      answered++;
      if (ok) right++;
      if (answered === QUESTIONS.length) {
        score.textContent = `You got ${right} out of ${QUESTIONS.length}.`;
      }
    }

    root.append(el('div', { class: 'quiz-q' }, el('p', {}, el('strong', {}, `${qi + 1}. `), item.q), el('div', {}, buttons), feedback));
  });
  root.append(score);
}
