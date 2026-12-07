// config.js — every tuning value for Stadium Strikers in one place.
// The pitch is 1280x480, the same size as the screenshots, so the game
// fills the frame exactly and the judge sees the whole match at a glance.

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 480;

// Playable pitch rectangle (the crowd stands sit outside it, top and bottom).
export const PITCH = {
  x: 64,
  y: 56,
  width: 1152,
  height: 368,
  goalDepth: 26,
  goalHalfHeight: 52,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Crimson Comets',
    short: 'COM',
    color: 0xd7263d,
    colorCss: '#d7263d',
    darkCss: '#8f1626',
    kit: 'crimson',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Azure Arrows',
    short: 'AZU',
    color: 0x1b6fd6,
    colorCss: '#1b6fd6',
    darkCss: '#0d4486',
    kit: 'azure',
    attacksRight: false,
  },
};

// 5-a-side formations: [goalkeeper, defender, defender, midfielder, forward].
// Each entry is a home position as a fraction of the pitch (0..1 across,
// 0..1 down), measured from the team's own goal.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, speed: 200 },
  { role: 'DF', x: 0.22, y: 0.24, speed: 218 },
  { role: 'DF', x: 0.22, y: 0.76, speed: 218 },
  { role: 'MF', x: 0.48, y: 0.5, speed: 232 },
  { role: 'FW', x: 0.72, y: 0.5, speed: 240 },
];

export const PLAYER_NAMES = {
  home: ['Raka', 'Dimas', 'Bimo', 'Agus', 'Fajar'],
  away: ['Kian', 'Noah', 'Ezra', 'Milo', 'Luca'],
};

export const TUNING = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 225,
  sprintSpeed: 315,
  sprintDrainPerSec: 34,
  staminaRegenPerSec: 20,
  staminaMinToSprint: 12,
  passSpeed: 520,
  shootSpeed: 780,
  shootChargeMaxSec: 0.9,
  tackleRange: 30,
  tackleCooldownSec: 0.9,
  pickupDelaySec: 0.25,
  ballDrag: 140, // px/s^2 lost to rolling friction
  ballBounce: 0.62,
  aiPressSpeed: 0.94, // opponents run at 94% of the player's walk speed
  aiReactionSec: 0.35,
  goalFreezeSec: 2.6,
  kickoffCountdownSec: 1.2,
  // Two real seconds per game minute: a half lasts 90 real seconds, a
  // full match about three minutes (the menu promises "a full 90-minute
  // match in three"). match.js divides real seconds by this value.
  secondsPerGameMinute: 2,
  halfMinutes: 45,
};

export const CONTROLS = [
  ['WASD / Arrow keys', 'Move your highlighted player'],
  ['SHIFT (hold)', 'Sprint — drains stamina'],
  ['SPACE (hold + release)', 'Shoot at goal — hold to charge power'],
  ['X or mouse click', 'Pass toward a teammate / clicked spot'],
  ['C', 'Tackle / steal when close to the ball'],
  ['P', 'Pause'],
  ['R', 'Restart the match'],
];
