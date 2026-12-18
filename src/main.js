import './style.css';

import { $ } from './lib/dom.js';
import { mountBlocked, mountForward, mountOutbound } from './levels/home.js';
import { mountTunnel } from './levels/tunnel.js';
import { mountJourney, mountAnycast } from './levels/journey.js';
import { mountIngress, mountExposure, mountChallenge } from './levels/rules.js';
import { mountQuiz } from './levels/quiz.js';

mountBlocked($('#toy-blocked'));
mountForward($('#toy-forward'));
mountOutbound($('#toy-outbound'));
mountTunnel($('#toy-tunnel'));
mountJourney($('#toy-journey'));
mountAnycast($('#toy-anycast'));
mountIngress($('#toy-ingress'));
mountExposure($('#toy-exposure'));
mountChallenge($('#toy-challenge'));
mountQuiz($('#toy-quiz'));
