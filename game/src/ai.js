// ai.js — the brains for every player the human does not control:
// pressing, marking, supporting runs, through passes, shots, tackles and
// goalkeeping. Opponents think on a short reaction delay so the human can
// beat a press with a quick pass.

import { PITCH, TUNING } from './config.js';
import { nearestPlayer } from './teams.js';
import { kickBall, takePossession, ballSpeed } from './ball.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function moveToward(player, tx, ty, speedFactor, dt) {
  const dx = tx - player.sprite.x;
  const dy = ty - player.sprite.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.sprite.setVelocity(0, 0);
    return;
  }
  const speed = player.speed * speedFactor;
  player.sprite.setVelocity((dx / d) * speed, (dy / d) * speed);
  player.facingX = dx / d;
  player.facingY = dy / d;
  void dt;
}

function goalXFor(team, match) {
  const attacksRight = match.attacksRight[team];
  return attacksRight ? PITCH.x + PITCH.width : PITCH.x;
}

function ownGoalX(team, match) {
  const attacksRight = match.attacksRight[team];
  return attacksRight ? PITCH.x : PITCH.x + PITCH.width;
}

function formationSpot(player, ball, match) {
  // Shift the formation toward the ball so the team stays compact.
  const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.28;
  const fx = match.attacksRight[player.team] ? player.homeX : PITCH.x + PITCH.width - (player.homeX - PITCH.x);
  const spotX = clamp(fx + shift * 0.3, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  const spotY = clamp(player.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22,
    PITCH.y + 18, PITCH.y + PITCH.height - 18);
  return { x: spotX, y: spotY };
}

export function updateGoalkeeper(player, ball, match, now) {
  const gx = ownGoalX(player.team, match);
  const lineX = player.team === 'home' && match.attacksRight.home
    ? gx + 22 : gx - 22;
  const inBox = Math.abs(ball.x - gx) < 190;
  const ballComing = ball.body.enable &&
    ((gx < PITCH.x + PITCH.width / 2 && ball.body.velocity.x < -240) ||
      (gx > PITCH.x + PITCH.width / 2 && ball.body.velocity.x > 240));
  if (!ball.owner && ballComing && Math.abs(ball.x - gx) < 330) {
    // A shot is flying at the goal: dive at its predicted height.
    const t = Math.abs((gx - ball.x) / Math.max(1, Math.abs(ball.body.velocity.x)));
    const py = clamp(ball.y + ball.body.velocity.y * t, PITCH.y + 14, PITCH.y + PITCH.height - 14);
    moveToward(player, gx + (gx < 640 ? 26 : -26), py, 1.5, 0);
  } else if (ball.owner && ball.owner.team !== player.team && inBox) {
    // A carrier in the box: rush them and try to win it.
    moveToward(player, ball.owner.sprite.x, ball.owner.sprite.y, 1.3, 0);
    tryTackle(player, ball, match);
  } else if (!ball.owner && inBox && ballSpeed(ball) < 200) {
    // Loose ball in the box: claim it.
    moveToward(player, ball.x, ball.y, 1.15, 0);
  } else {
    // Hold the line, tracking the ball's height.
    const ty = clamp(ball.y, PITCH.y + PITCH.height / 2 - 70, PITCH.y + PITCH.height / 2 + 70);
    moveToward(player, lineX, ty, 0.8, 0);
  }
  void now;
}

export function updateOutfieldAI(player, ball, match, teams, now) {
  if (now < player.reactAt) return;
  player.reactAt = now + TUNING.aiReactionSec;
  const myTeam = teams[player.team].players;
  const oppTeam = teams[player.team === 'home' ? 'away' : 'home'].players;
  const hasBall = ball.owner && ball.owner.team === player.team;
  const oppHasBall = ball.owner && ball.owner.team !== player.team;
  const loose = !ball.owner;

  if (player.isGk) {
    updateGoalkeeper(player, ball, match, now);
    return;
  }

  if (hasBall && ball.owner === player) {
    aiWithBall(player, ball, match, teams);
    return;
  }
  if (hasBall) {
    // Support: push ahead of the carrier into space.
    const carrier = ball.owner;
    const ahead = goalXFor(player.team, match) > 640 ? 1 : -1;
    const spot = formationSpot(player, ball, match);
    const tx = clamp(spot.x + ahead * 70, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    const ty = clamp(spot.y + (carrier.sprite.y > PITCH.y + PITCH.height / 2 ? -46 : 46),
      PITCH.y + 18, PITCH.y + PITCH.height - 18);
    moveToward(player, tx, ty, 0.85, 0);
    return;
  }
  if (oppHasBall) {
    const carrier = ball.owner;
    const pressers = [...myTeam].filter((p) => !p.isGk)
      .sort((a, b) => dist(a, carrier.sprite) - dist(b, carrier.sprite));
    if (pressers[0] === player || pressers[1] === player) {
      // Press the carrier, with a lead on their run. Sprint to cut off a
      // carrier who is closing on our goal.
      const goalDist = Math.abs(carrier.sprite.x - ownGoalX(player.team, match));
      const pressSpeed = goalDist < 320 ? 1.18 : 0.92;
      moveToward(player, carrier.sprite.x + carrier.sprite.body.velocity.x * 0.12,
        carrier.sprite.y + carrier.sprite.body.velocity.y * 0.12, pressSpeed, 0);
      tryTackle(player, ball, match);
    } else {
      // Mark the nearest opponent, goal-side.
      const mark = nearestPlayer(oppTeam, player.sprite.x, player.sprite.y);
      if (mark) {
        const gx = ownGoalX(player.team, match);
        const mx = mark.sprite.x + (gx - mark.sprite.x) * 0.22;
        const my = mark.sprite.y + ((PITCH.y + PITCH.height / 2) - mark.sprite.y) * 0.22;
        moveToward(player, mx, my, 0.8, 0);
      }
    }
    return;
  }
  if (loose) {
    // Closest outfield player chases the loose ball; the rest hold shape.
    const chasers = [...myTeam].filter((p) => !p.isGk)
      .sort((a, b) => dist(a, ball) - dist(b, ball));
    const oppChaser = [...oppTeam].filter((p) => !p.isGk)
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    const iAmClosest = chasers[0] === player;
    const oppWillGetIt = oppChaser && dist(oppChaser, ball) < dist(player, ball) - 40;
    if (iAmClosest && !oppWillGetIt) {
      moveToward(player, ball.x, ball.y, 1.1, 0);
    } else {
      const spot = formationSpot(player, ball, match);
      moveToward(player, spot.x, spot.y, 0.75, 0);
    }
  }
}

function dist(p, target) {
  return Math.hypot(p.sprite.x - target.x, p.sprite.y - target.y);
}

function tryTackle(player, ball, match) {
  if (player.tackleCooldown > 0) return;
  if (match.protectTimer > 0) return; // the carrier is protected after a restart
  const carrier = ball.owner;
  if (!carrier) return;
  const d = Math.hypot(player.sprite.x - carrier.sprite.x, player.sprite.y - carrier.sprite.y);
  if (d < TUNING.tackleRange + 6) {
    player.tackleCooldown = TUNING.tackleCooldownSec;
    takePossession(ball, player);
    match.onSteal(player, carrier);
  }
}

function aiWithBall(player, ball, match, teams) {
  const gx = goalXFor(player.team, match);
  const gy = PITCH.y + PITCH.height / 2;
  const dx = gx - player.sprite.x;
  const dy = gy - player.sprite.y;
  const distGoal = Math.hypot(dx, dy);
  const presser = [...teams[player.team === 'home' ? 'away' : 'home'].players]
    .filter((p) => !p.isGk)
    .sort((a, b) => dist(a, player.sprite) - dist(b, player.sprite))[0];
  const pressed = presser && dist(presser, player.sprite) < 46;

  if (distGoal < 250 && Math.abs(dy) < 130) {
    // In range: shoot at the far corner.
    const aimY = gy + (player.sprite.y > gy ? -30 : 30);
    const angle = Math.atan2(aimY - player.sprite.y, gx - player.sprite.x);
    kickBall(ball, angle, TUNING.shootSpeed * 0.92, player);
    match.onShot(player);
    return;
  }
  if (pressed) {
    // Pass to the most forward open teammate.
    const mates = teams[player.team].players.filter((p) => p !== player && !p.isGk);
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = (goalXFor(player.team, match) > 640 ? m.sprite.x : -m.sprite.x);
      const openness = nearestOpponentDistance(m, teams, player.team);
      const score = forward * 0.6 + openness;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (best) {
      const angle = Math.atan2(best.sprite.y - player.sprite.y, best.sprite.x - player.sprite.x);
      kickBall(ball, angle, TUNING.passSpeed, player);
      match.onPass(player, best);
      return;
    }
  }
  // Dribble toward goal, arcing away from the nearest presser.
  let mx = dx / distGoal;
  let my = dy / distGoal;
  if (presser) {
    const px = player.sprite.x - presser.sprite.x;
    const py = player.sprite.y - presser.sprite.y;
    const pd = Math.hypot(px, py) || 1;
    mx += (px / pd) * 0.5;
    my += (py / pd) * 0.5;
  }
  const len = Math.hypot(mx, my) || 1;
  player.sprite.setVelocity((mx / len) * player.speed * 0.9, (my / len) * player.speed * 0.9);
  player.facingX = mx / len;
  player.facingY = my / len;
}

function nearestOpponentDistance(player, teams, team) {
  const opps = teams[team === 'home' ? 'away' : 'home'].players;
  let best = Infinity;
  for (const o of opps) best = Math.min(best, dist(o, player.sprite));
  return best;
}

// Pickup: a loose, slow ball near a player becomes theirs. The intended
// receiver of a pass can trap it at full pace; everyone else needs it slow.
export function tryPickup(ball, teams, now, match) {
  if (ball.owner || ballSpeed(ball) > 560) return;
  for (const side of ['home', 'away']) {
    for (const p of teams[side].players) {
      if (p.pickupAt && now < p.pickupAt) continue;
      const isTarget = match.pendingPass && match.pendingPass.to === p;
      const maxSpeed = isTarget ? 560 : 300;
      const range = isTarget ? 32 : 26;
      if (ballSpeed(ball) > maxSpeed) continue;
      const d = Math.hypot(p.sprite.x - ball.x, p.sprite.y - ball.y);
      if (d < range) {
        takePossession(ball, p);
        match.onPickup(p);
        return;
      }
    }
  }
}
