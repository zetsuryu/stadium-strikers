// shots.js — deterministic screenshot scenes. Each one puts the real game
// into an exact state (score, clock, positions, ball) and steps it a fixed
// number of frames, so the screenshots are real renders of the game's own
// code and reproducible. Query: ?shot=cover|action|goal|end

import { PITCH } from './config.js';
import { takePossession } from './ball.js';

function at(scene, side, index, x, y) {
  const p = scene.teams[side].players[index];
  p.sprite.setPosition(x, y);
  p.sprite.setVelocity(0, 0);
  p.label.setPosition(x, y - 2);
  return p;
}

function setClock(match, minutes) {
  match.clockMinutes = minutes;
}

export function applyShot(scene, name) {
  // NOTE (finisher fix, tested 8 Des ~00:05 WIB): the scene stores its
  // sound bank as `soundBank`, not `sound` — destructuring `sound` here
  // made every ?shot= mode throw on setCrowd() and crash create(), so no
  // screenshot could ever be taken. Alias it to the local name `sound`.
  const { match, ball, teams, ui, soundBank: sound } = scene;
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  match.phase = 'play';
  ui.hideMenu();
  ui.hideFullTime();
  ui.hideBanner();
  scene.shotMode = name;
  scene.shotStepsLeft = 24;
  // The 'action' shot is a shot in flight: freeze it early (12 frames)
  // while the ball is still in open play. At 24 frames the ball has
  // already reached the goal line (x≈63), where the goal frame hides it
  // and the frame before a goal registers — the screenshot showed no
  // ball at all.
  if (name === 'action') scene.shotStepsLeft = 12;

  if (name === 'cover') {
    // Kick-off shape turning into an attack: Comets 1–0 up, 23rd minute,
    // the midfielder carrying the ball with the forward making a run.
    match.score = { home: 1, away: 0 };
    match.half = 1;
    setClock(match, 23.23);
    at(scene, 'home', 0, PITCH.x + 40, cy);
    at(scene, 'home', 1, PITCH.x + 300, PITCH.y + 80);
    at(scene, 'home', 2, PITCH.x + 300, PITCH.y + PITCH.height - 80);
    const carrier = at(scene, 'home', 3, cx - 60, cy + 10);
    const fw = at(scene, 'home', 4, cx + 210, cy - 70);
    at(scene, 'away', 0, PITCH.x + PITCH.width - 40, cy);
    at(scene, 'away', 1, cx + 60, PITCH.y + 70);
    at(scene, 'away', 2, cx + 60, PITCH.y + PITCH.height - 70);
    at(scene, 'away', 3, cx - 10, cy - 60);
    at(scene, 'away', 4, cx - 180, cy + 80);
    carrier.facingX = 1;
    carrier.facingY = 0;
    fw.facingX = 1;
    fw.facingY = -0.3;
    ball.setPosition(cx - 44, cy + 10);
    ball.setVelocity(0, 0);
    takePossession(ball, carrier);
    match.ballOwner = carrier;
    match.lastTouch = 'home';
    scene.controlled = carrier;
    scene.crowd.setExcitement(0.35);
    sound.setCrowd(0.3);
  } else if (name === 'action') {
    // A shot in flight: Azure's forward has just struck it, the Comets
    // keeper is diving, 67th minute, 1–1.
    match.score = { home: 1, away: 1 };
    match.half = 2;
    setClock(match, 67.68);
    at(scene, 'home', 0, PITCH.x + 60, cy + 40);
    at(scene, 'home', 1, PITCH.x + 260, PITCH.y + 70);
    at(scene, 'home', 2, PITCH.x + 260, PITCH.y + PITCH.height - 70);
    at(scene, 'home', 3, cx - 120, cy - 40);
    at(scene, 'home', 4, cx - 240, cy + 60);
    at(scene, 'away', 0, PITCH.x + PITCH.width - 50, cy - 20);
    at(scene, 'away', 1, cx + 140, PITCH.y + 80);
    at(scene, 'away', 2, cx + 140, PITCH.y + PITCH.height - 80);
    at(scene, 'away', 3, cx + 40, cy + 30);
    const shooter = at(scene, 'away', 4, PITCH.x + 300, cy - 30);
    shooter.facingX = -1;
    ball.setPosition(PITCH.x + 280, cy - 28);
    ball.body.enable = true;
    ball.owner = null;
    ball.setVelocity(-760, 60);
    ball.lastTouch = 'away';
    match.ballOwner = null;
    match.lastTouch = 'away';
    match.stats.away.shots = 5;
    match.stats.home.shots = 4;
    scene.controlled = teams.home.players[1];
    scene.crowd.setExcitement(0.8);
    sound.setCrowd(0.7);
  } else if (name === 'goal') {
    // The ball is in the net, the crowd is on its feet, confetti is
    // falling: Comets 2–1, 78th minute.
    match.score = { home: 2, away: 1 };
    match.half = 2;
    setClock(match, 78.08);
    match.phase = 'goal';
    match.phaseTimer = 2.6;
    at(scene, 'home', 0, PITCH.x + 40, cy);
    at(scene, 'home', 1, PITCH.x + 320, PITCH.y + 90);
    at(scene, 'home', 2, PITCH.x + 320, PITCH.y + PITCH.height - 90);
    at(scene, 'home', 3, cx + 80, cy + 20);
    const scorer = at(scene, 'home', 4, PITCH.x + PITCH.width - 150, cy - 40);
    scorer.facingX = 1;
    at(scene, 'away', 0, PITCH.x + PITCH.width - 30, cy + 60);
    at(scene, 'away', 1, cx + 120, PITCH.y + 70);
    at(scene, 'away', 2, cx + 120, PITCH.y + PITCH.height - 70);
    at(scene, 'away', 3, cx - 40, cy - 50);
    at(scene, 'away', 4, cx - 200, cy + 70);
    ball.setPosition(PITCH.x + PITCH.width - 8, cy - 10);
    ball.body.enable = true;
    ball.owner = null;
    ball.setVelocity(120, -30);
    match.ballOwner = null;
    match.lastTouch = 'home';
    scene.controlled = scorer;
    scene.celebrateGoal(PITCH.x + PITCH.width - 40, cy);
    ui.showBanner('GOAL!', 'Fajar finishes the counter — Comets 2–1 Arrows', '#f4d35e');
    scene.crowd.setExcitement(1);
    sound.setCrowd(1);
  } else if (name === 'end') {
    // Full-time: the report card over the pitch, Comets 3–2.
    match.score = { home: 3, away: 2 };
    match.half = 2;
    match.phase = 'fulltime';
    match.clockMinutes = 90;
    match.stats.home = { shots: 9, passes: 41, passesOk: 34 };
    match.stats.away = { shots: 7, passes: 38, passesOk: 29 };
    match.stats.possessionSec = { home: 96, away: 84 };
    match.events = [
      'Fajar scores — 3–2',
      'Luca equalises — 2–2',
      'Raka wins it off Milo',
    ];
    for (const side of ['home', 'away']) {
      teams[side].players.forEach((p, i) => {
        p.sprite.setVelocity(0, 0);
        p.label.setPosition(p.sprite.x, p.sprite.y - 2);
        void i;
      });
    }
    ball.setPosition(cx, cy);
    ball.setVelocity(0, 0);
    ball.body.enable = true;
    ball.owner = null;
    ui.showFullTime(match);
    scene.crowd.setExcitement(0.6);
    sound.setCrowd(0.5);
  }
}
