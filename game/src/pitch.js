// pitch.js — draws the stadium: mowed stripes, marked lines, penalty
// areas, goals with nets, and the crowd stands that react to goals.
// Everything is drawn with Phaser graphics, so there are no image files.

import { PITCH, GAME_WIDTH, GAME_HEIGHT } from './config.js';

export function goalMouthY() {
  return {
    top: PITCH.y + PITCH.height / 2 - PITCH.goalHalfHeight,
    bottom: PITCH.y + PITCH.height / 2 + PITCH.goalHalfHeight,
  };
}

export function drawPitch(scene) {
  const g = scene.add.graphics();
  const { x, y, width, height } = PITCH;
  const cx = x + width / 2;
  const cy = y + height / 2;

  // Surroundings: dark stands.
  g.fillStyle(0x141a24, 1);
  g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Mowing stripes across the pitch.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle(i % 2 === 0 ? 0x2f9e44 : 0x2b8f3e, 1);
    g.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }

  // Touchline glow and white markings.
  g.lineStyle(3, 0xffffff, 0.95);
  g.strokeRect(x, y, width, height);
  g.lineBetween(cx, y, cx, y + height);
  g.strokeCircle(cx, cy, 52);
  g.fillStyle(0xffffff, 0.95);
  g.fillCircle(cx, cy, 3);

  // Penalty areas, six-yard boxes and penalty spots.
  const boxDepth = 132;
  const boxHalf = 96;
  const sixDepth = 52;
  const sixHalf = 52;
  for (const side of [-1, 1]) {
    const bx = side < 0 ? x : x + width;
    const dir = side < 0 ? 1 : -1;
    g.strokeRect(side < 0 ? x : x + width - boxDepth, cy - boxHalf, boxDepth, boxHalf * 2);
    g.strokeRect(side < 0 ? x : x + width - sixDepth, cy - sixHalf, sixDepth, sixHalf * 2);
    g.fillCircle(bx + dir * 92, cy, 3);
    // Penalty arc outside the box.
    g.beginPath();
    g.arc(bx + dir * 92, cy, 44, side < 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side < 0 ? Math.PI / 3 : Math.PI * 4 / 3, false);
    g.strokePath();
    // Corner arcs.
    const cornerY = side < 0 ? y : y;
    g.lineStyle(3, 0xffffff, 0.95);
    g.beginPath();
    g.arc(x, y, 12, 0, Math.PI / 2, false);
    g.strokePath();
    g.beginPath();
    g.arc(x + width, y, 12, Math.PI / 2, Math.PI, false);
    g.strokePath();
    g.beginPath();
    g.arc(x, y + height, 12, Math.PI * 1.5, Math.PI * 2, false);
    g.strokePath();
    g.beginPath();
    g.arc(x + width, y + height, 12, Math.PI, Math.PI * 1.5, false);
    g.strokePath();
    void cornerY;
  }

  drawGoals(scene, g);
  return g;
}

function drawGoals(scene, g) {
  const { top, bottom } = goalMouthY();
  const { x, y, height, goalDepth } = PITCH;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? x - goalDepth : x + PITCH.width;
    // Net: light mesh on a dark pocket behind the line.
    g.fillStyle(0x0e1420, 1);
    g.fillRect(gx, top, goalDepth, bottom - top);
    g.lineStyle(1, 0xffffff, 0.35);
    for (let ny = top + 8; ny < bottom; ny += 10) g.lineBetween(gx, ny, gx + goalDepth, ny);
    for (let nx = gx + 8; nx < gx + goalDepth; nx += 10) g.lineBetween(nx, top, nx, bottom);
    // Posts and crossbar: thick white.
    g.lineStyle(6, 0xffffff, 1);
    g.lineBetween(gx, top, gx, bottom);
    g.lineBetween(gx, top, side === 'left' ? gx + goalDepth : gx, top);
    g.lineBetween(gx, bottom, side === 'left' ? gx + goalDepth : gx, bottom);
    void scene;
  }
}

// The crowd: two stands of dots above and below the pitch. Each fan is a
// small circle with a home colour; excitement makes them jump.
export class Crowd {
  constructor(scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.fans = [];
    this.excitement = 0;
    this.time = 0;
    const rng = mulberry(scene);
    const palette = [0xd7263d, 0x1b6fd6, 0xf4d35e, 0xffffff, 0xff8c42, 0x7bd389];
    for (let i = 0; i < 340; i++) {
      const top = i < 170;
      this.fans.push({
        x: 8 + rng() * (GAME_WIDTH - 16),
        y: top ? 6 + rng() * 42 : GAME_HEIGHT - 48 + rng() * 42,
        r: 2 + rng() * 2.4,
        color: palette[Math.floor(rng() * palette.length)],
        phase: rng() * Math.PI * 2,
        speed: 2 + rng() * 3,
      });
    }
  }

  setExcitement(v) {
    this.excitement = v;
  }

  update(dt) {
    this.time += dt;
    const g = this.graphics;
    g.clear();
    for (const f of this.fans) {
      const jump = this.excitement * Math.abs(Math.sin(this.time * f.speed * 2 + f.phase)) * 7;
      g.fillStyle(f.color, 0.9);
      g.fillCircle(f.x, f.y - jump, f.r);
    }
  }
}

function mulberry(scene) {
  let a = (scene.sys.settings.key.length * 2654435761 + 12345) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
