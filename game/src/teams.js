// teams.js — builds the two squads: five players a side with roles,
// formations, names and numbers. Players are arcade bodies drawn as kit
// circles with a number; the goalkeeper wears a distinct yellow kit.

import { PITCH, FORMATION, PLAYER_NAMES, TEAMS, TUNING } from './config.js';

export function makePlayerTextures(scene) {
  // One circle texture per team kit, plus the goalkeeper kit and the ball.
  const kits = [
    { key: 'kit-home', fill: TEAMS.home.color, ring: TEAMS.home.darkCss },
    { key: 'kit-away', fill: TEAMS.away.color, ring: TEAMS.away.darkCss },
    { key: 'kit-gk', fill: 0xf4d35e, ring: '#8a6d00' },
  ];
  for (const kit of kits) {
    if (scene.textures.exists(kit.key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(kit.fill, 1);
    g.fillCircle(16, 16, 14);
    g.lineStyle(3, 0xffffff, 0.9);
    g.strokeCircle(16, 16, 14);
    g.lineStyle(2, parseInt(kit.ring.slice(1), 16), 0.8);
    g.strokeCircle(16, 16, 9);
    g.generateTexture(kit.key, 32, 32);
    g.destroy();
  }
  if (!scene.textures.exists('ball')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(10, 10, 9);
    g.fillStyle(0x222222, 1);
    g.fillCircle(10, 10, 3.5);
    g.fillCircle(4, 5, 1.8);
    g.fillCircle(16, 5, 1.8);
    g.fillCircle(4, 15, 1.8);
    g.fillCircle(16, 15, 1.8);
    g.generateTexture('ball', 20, 20);
    g.destroy();
  }
}

export function createTeams(scene) {
  makePlayerTextures(scene);
  const teams = {};
  for (const side of ['home', 'away']) {
    const def = TEAMS[side];
    const players = FORMATION.map((slot, i) => {
      const attacksRight = def.attacksRight;
      const fx = attacksRight ? slot.x : 1 - slot.x;
      const px = PITCH.x + PITCH.width * fx;
      const py = PITCH.y + PITCH.height * slot.y;
      const isGk = slot.role === 'GK';
      const sprite = scene.physics.add.sprite(px, py, isGk ? 'kit-gk' : `kit-${side}`);
      sprite.setCircle(TUNING.playerRadius);
      sprite.setCollideWorldBounds(true);
      sprite.setDrag(900, 900);
      sprite.setMaxVelocity(420, 420);
      const label = scene.add.text(px, py - 2, String(i + 1), {
        fontFamily: 'Arial, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0.5);
      label.setDepth(5);
      sprite.setDepth(4);
      return {
        sprite,
        label,
        team: side,
        role: slot.role,
        number: i + 1,
        name: PLAYER_NAMES[side][i],
        homeX: px,
        homeY: py,
        speed: slot.speed,
        stamina: 100,
        tackleCooldown: 0,
        isGk,
        // AI memory: where this player is heading and when it may react.
        targetX: px,
        targetY: py,
        reactAt: 0,
      };
    });
    teams[side] = { def, players };
  }
  // Players push each other apart but never leave the pitch.
  const all = [...teams.home.players, ...teams.away.players];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      scene.physics.add.collider(all[i].sprite, all[j].sprite);
    }
  }
  return teams;
}

export function resetPositions(teams, attackingSide) {
  // After a goal, both teams walk back to formation; the team that
  // conceded restarts with the ball at the centre spot.
  for (const side of ['home', 'away']) {
    for (const p of teams[side].players) {
      p.sprite.setPosition(p.homeX, p.homeY);
      p.sprite.setVelocity(0, 0);
      p.stamina = Math.min(100, p.stamina + 25);
    }
  }
  void attackingSide;
}

export function nearestPlayer(players, x, y, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p === exclude) continue;
    const d = (p.sprite.x - x) ** 2 + (p.sprite.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
