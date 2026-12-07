// match.js — the match itself: clock, score, halves, kickoffs, goals,
// throw-ins, corners, goal kicks and the full-time whistle. No Phaser
// imports: this is pure match logic the scene drives.

import { PITCH, TUNING } from './config.js';
import { releaseBall, takePossession } from './ball.js';

export const PHASES = ['menu', 'countdown', 'play', 'goal', 'halftime', 'fulltime'];

export class Match {
  constructor() {
    this.phase = 'menu';
    this.score = { home: 0, away: 0 };
    this.clockMinutes = 0; // 0..90 over two 45-minute halves
    this.half = 1;
    this.attacksRight = { home: true, away: false };
    this.kickoffTeam = 'home';
    this.ballOwner = null;
    this.lastTouch = null;
    this.phaseTimer = 0;
    this.chargePower = 0;
    this.protectTimer = 0; // seconds after a restart during which the carrier cannot be tackled
    this.stats = {
      home: { shots: 0, passes: 0, passesOk: 0 },
      away: { shots: 0, passes: 0, passesOk: 0 },
      possessionSec: { home: 0, away: 0 },
    };
    this.events = []; // human-readable log for the full-time panel
    this.onEvent = null; // (kind, data) => void — the scene hooks UI + sound here
  }

  emit(kind, data) {
    if (this.onEvent) this.onEvent(kind, data);
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clockMinutes = 0;
    this.half = 1;
    this.attacksRight = { home: true, away: false };
    this.kickoffTeam = 'home';
    this.stats = {
      home: { shots: 0, passes: 0, passesOk: 0 },
      away: { shots: 0, passes: 0, passesOk: 0 },
      possessionSec: { home: 0, away: 0 },
    };
    this.events = [];
    this.beginKickoff('home');
    this.emit('kickoff', { team: 'home' });
  }

  beginKickoff(team) {
    this.phase = 'countdown';
    this.phaseTimer = TUNING.kickoffCountdownSec;
    this.kickoffTeam = team;
  }

  kickoffReady(ball, teams) {
    // Place everyone on formation and hand the ball to the kickoff side.
    const cx = PITCH.x + PITCH.width / 2;
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of ['home', 'away']) {
      for (const p of teams[side].players) {
        p.sprite.setPosition(p.homeX, p.homeY);
        p.sprite.setVelocity(0, 0);
        p.stamina = Math.min(100, p.stamina + 20);
      }
    }
    const taker = teams[this.kickoffTeam].players[3]; // midfielder takes it
    taker.sprite.setPosition(cx - (this.attacksRight[this.kickoffTeam] ? 26 : -26), cy);
    ball.setPosition(cx, cy);
    ball.setVelocity(0, 0);
    takePossession(ball, taker);
    this.ballOwner = taker;
    this.lastTouch = this.kickoffTeam;
    this.protectTimer = 1.6; // let the kick-off pass breathe before the press arrives
    this.phase = 'play';
  }

  goalScored(scoringTeam, ball, teams) {
    this.score[scoringTeam]++;
    this.lastGoalTeam = scoringTeam;
    this.phase = 'goal';
    this.phaseTimer = TUNING.goalFreezeSec;
    this.events.push(`${scoringTeam === 'home' ? 'Crimson Comets' : 'Azure Arrows'} score — ${this.score.home}–${this.score.away}`);
    this.emit('goal', { team: scoringTeam, score: { ...this.score } });
    releaseBall(ball);
    ball.setVelocity(0, 0);
    ball.setPosition(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  }

  endGoalPhase(ball, teams) {
    // The team that conceded restarts.
    const conceding = this.lastGoalTeam === 'home' ? 'away' : 'home';
    this.beginKickoff(conceding);
    void ball;
    void teams;
  }

  onShot(player) {
    this.stats[player.team].shots++;
  }

  onPass(from, to) {
    this.stats[from.team].passes++;
    this.pendingPass = { from, to, team: from.team };
  }

  onPickup(player) {
    if (this.pendingPass && this.pendingPass.team === player.team && this.pendingPass.to === player) {
      this.stats[player.team].passesOk++;
      this.pendingPass = null;
    } else if (this.pendingPass && this.pendingPass.team !== player.team) {
      this.pendingPass = null; // intercepted
    }
    this.ballOwner = player;
  }

  onSteal(player, victim) {
    victim.pickupAt = performance.now() / 1000 + TUNING.pickupDelaySec;
    this.ballOwner = player;
    // A fresh steal buys the carrier a breath: without this the same two
    // players traded the ball back and forth every second (the longplay
    // log was pages of "Kian wins it off Fajar / Fajar wins it off
    // Kian"), and nobody could ever shape a move. Tackles are blocked
    // while this runs, the same protection restarts already use.
    this.protectTimer = 1.2;
    this.events.push(`${player.name} wins it off ${victim.name}`);
  }

  clockText() {
    const totalSeconds = Math.floor(this.clockMinutes * 60);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  halfText() {
    return this.half === 1 ? '1ST HALF' : '2ND HALF';
  }

  update(dt, ball, teams) {
    if (this.phase === 'play') {
      // Real seconds / secondsPerGameMinute = game minutes. (The old code
      // divided by 60 again, so a "90-minute" match took 90 real minutes
      // and no human ever saw full-time; the menu promises three.)
      this.clockMinutes += dt / TUNING.secondsPerGameMinute;
      this.protectTimer = Math.max(0, this.protectTimer - dt);
      if (ball.owner) this.stats.possessionSec[ball.owner.team] += dt;
      if (this.clockMinutes >= 90) {
        this.fullTime();
        return;
      }
      if (this.clockMinutes >= 45 && this.clockMinutes < 90 && this.half === 1) {
        this.halfTime(ball, teams);
        return;
      }
    } else if (this.phase === 'goal' || this.phase === 'countdown' || this.phase === 'halftime') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === 'goal') {
          this.endGoalPhase(ball, teams);
        } else if (this.phase === 'halftime') {
          this.secondHalf(ball, teams);
        } else if (this.phase === 'countdown') {
          this.emit('countdownDone', {});
        }
      }
    }
  }

  halfTime(ball, teams) {
    this.phase = 'halftime';
    this.phaseTimer = 3;
    this.half = 2;
    this.emit('halftime', { score: { ...this.score } });
    void ball;
    void teams;
  }

  secondHalf(ball, teams) {
    // Teams swap ends, as in real football.
    this.attacksRight = { home: false, away: true };
    for (const side of ['home', 'away']) {
      for (const p of teams[side].players) {
        p.homeX = PITCH.x + PITCH.width - (p.homeX - PITCH.x);
      }
    }
    this.beginKickoff('away');
    this.emit('kickoff', { team: 'away' });
    void ball;
  }

  fullTime() {
    this.phase = 'fulltime';
    this.clockMinutes = 90;
    const winner = this.score.home > this.score.away ? 'home'
      : this.score.away > this.score.home ? 'away' : 'draw';
    this.emit('fulltime', { score: { ...this.score }, winner });
  }

  resultText() {
    if (this.score.home > this.score.away) return 'CRIMSON COMETS WIN!';
    if (this.score.away > this.score.home) return 'AZURE ARROWS WIN!';
    return 'IT ENDS ALL SQUARE!';
  }
}

// Out-of-bounds restarts, decided by who touched the ball last.
export function restartAfterOutOfBounds(ball, match, teams) {
  const cy = PITCH.y + PITCH.height / 2;
  const inMouth = ball.y > cy - PITCH.goalHalfHeight && ball.y < cy + PITCH.goalHalfHeight;
  const leftSide = ball.x < PITCH.x;
  const attackingLeft = match.attacksRight.home ? 'away' : 'home'; // team attacking the left goal
  if ((leftSide || ball.x > PITCH.x + PITCH.width) && inMouth) {
    // Already handled as a goal by the scene; never reaches here.
    return null;
  }
  if (leftSide || ball.x > PITCH.x + PITCH.width) {
    // Crossed a goal line outside the mouth: goal kick or corner.
    const defendingLeft = attackingLeft === 'home' ? 'away' : 'home';
    const lastAttacker = match.lastTouch === attackingLeft;
    if (lastAttacker) {
      // Goal kick: keeper of the defending side restarts.
      const gk = teams[defendingLeft].players[0];
      const gx = leftSide ? PITCH.x + 60 : PITCH.x + PITCH.width - 60;
      placeRestart(ball, gk, gx, cy, match, 'GOAL KICK');
      return 'GOAL KICK';
    }
    const fw = teams[attackingLeft].players[4];
    const cx = leftSide ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
    const cornerY = ball.y < cy ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
    placeRestart(ball, fw, cx, cornerY, match, 'CORNER');
    return 'CORNER';
  }
  // Touchline: throw-in to the team that did not touch it last.
  const throwTeam = match.lastTouch === 'home' ? 'away' : 'home';
  const taker = nearestOutfieldTo(teams[throwTeam].players, ball.x, ball.y);
  const tx = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.width - 14, ball.x));
  const ty = ball.y < PITCH.y ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
  placeRestart(ball, taker, tx, ty, match, 'THROW-IN');
  return 'THROW-IN';
}

function placeRestart(ball, player, x, y, match, label) {
  player.sprite.setPosition(x, y);
  player.sprite.setVelocity(0, 0);
  ball.setPosition(x, y);
  ball.setVelocity(0, 0);
  takePossession(ball, player);
  match.ballOwner = player;
  match.protectTimer = 1.2;
  match.emit('restart', { label, team: player.team });
}

function nearestOutfieldTo(players, x, y) {
  let best = players[1];
  let bestD = Infinity;
  for (const p of players) {
    if (p.isGk) continue;
    const d = (p.sprite.x - x) ** 2 + (p.sprite.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
