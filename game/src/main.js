// main.js — boots Stadium Strikers: one Phaser game, one scene, the
// match state, input (keyboard + mouse) and the per-frame update that ties
// the rules, the AI and the ball together.

import { GAME_WIDTH, GAME_HEIGHT, PITCH, TEAMS, TUNING } from './config.js';
import { drawPitch, goalMouthY, Crowd } from './pitch.js';
import { createTeams, nearestPlayer } from './teams.js';
import {
  createBall, createPosts, takePossession, releaseBall, dribbleBall,
  kickBall, ballSpeed,
} from './ball.js';
import { updateOutfieldAI, tryPickup } from './ai.js';
import { Match, restartAfterOutOfBounds } from './match.js';
import { UI } from './ui.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';

const Phaser = window.Phaser;

class PlayScene extends Phaser.Scene {
  constructor() {
    super('play');
  }

  create() {
    this.soundBank = new SoundBank();
    this.match = new Match();
    this.crowd = new Crowd(this);
    drawPitch(this);
    this.physics.world.setBounds(
      PITCH.x - PITCH.goalDepth, PITCH.y,
      PITCH.width + PITCH.goalDepth * 2, PITCH.height,
    );
    this.teams = createTeams(this);
    this.ball = createBall(this);
    this.ball.owner = null;
    this.ball.lastTouch = null;
    createPosts(this, this.ball);
    // Goalkeeper saves: the keepers' bodies stop shots. Without this,
    // every on-target shot scored — a fast ball can never be picked up
    // (tryPickup caps at 560 px/s) and nothing else could touch it, so
    // the AI scored about twice a game-minute. A diving keeper now
    // genuinely parries; the ball bounces loose off their body.
    for (const side of ['home', 'away']) {
      this.physics.add.collider(this.ball, this.teams[side].players[0].sprite);
    }
    this.ui = new UI(this, this.match);
    this.match.onEvent = (kind, data) => this.onMatchEvent(kind, data);
    this.controlled = this.teams.home.players[3];
    this.pendingControl = null;
    this.charging = false;
    this.charge = 0;
    this.paused = false;
    this.bannerUntil = 0;
    this.shotMode = null;
    this.shotStepsLeft = 0;
    this.shotFrozen = false;
    this.timeSec = 0;
    this.makeConfetti();
    this.makeControlRing();
    this.bindInput();
    this.match.phase = 'menu';
    this.ui.showMenu();

    // Deterministic screenshot mode: ?shot=cover|action|goal|end
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      applyShot(this, shot);
      this.ui.updateScoreboard();
    }
    window.__strikers = { scene: this, match: this.match, ball: this.ball, teams: this.teams };
  }

  makeConfetti() {
    if (!this.textures.exists('dot')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture('dot', 8, 8);
      g.destroy();
    }
    this.confetti = this.add.particles(0, 0, 'dot', {
      speed: { min: 60, max: 260 },
      angle: { min: 0, max: 360 },
      gravityY: 320,
      lifespan: 1600,
      scale: { start: 1.4, end: 0 },
      tint: [0xf4d35e, 0xd7263d, 0x1b6fd6, 0x7bd389, 0xffffff, 0xff8c42],
      emitting: false,
    });
    this.confetti.setDepth(35);
  }

  celebrateGoal(x, y) {
    this.confetti.explode(90, x, y);
    this.confetti.explode(60, x - 120, y - 40);
    this.confetti.explode(60, x - 120, y + 40);
  }

  makeControlRing() {
    this.controlRing = this.add.graphics().setDepth(7);
  }

  bindInput() {
    this.keys = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up2: Phaser.Input.Keyboard.KeyCodes.UP,
      down2: Phaser.Input.Keyboard.KeyCodes.DOWN,
      left2: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right2: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      pass: Phaser.Input.Keyboard.KeyCodes.X,
      tackle: Phaser.Input.Keyboard.KeyCodes.C,
      pause: Phaser.Input.Keyboard.KeyCodes.P,
      restart: Phaser.Input.Keyboard.KeyCodes.R,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
    });
    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.match.phase === 'play' && this.ball.owner === this.controlled) {
        this.charging = true;
        this.charge = 0;
      }
    });
    this.input.keyboard.on('keyup-SPACE', () => {
      if (this.charging) this.shootCharged();
      this.charging = false;
      this.charge = 0;
    });
    this.input.keyboard.on('keydown-X', () => this.passToTeammate(null));
    this.input.keyboard.on('keydown-C', () => this.tryTackle());
    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-R', () => this.restartMatch());
    this.input.keyboard.on('keydown-ENTER', () => this.startFromMenu());
    this.input.on('pointerdown', (pointer) => {
      this.soundBank.ensure();
      if (this.match.phase === 'menu') {
        this.startFromMenu();
      } else if (this.match.phase === 'fulltime') {
        this.restartMatch();
      } else if (this.match.phase === 'play') {
        this.passToTeammate({ x: pointer.worldX, y: pointer.worldY });
      }
    });
  }

  startFromMenu() {
    if (this.match.phase !== 'menu') return;
    this.soundBank.ensure();
    this.soundBank.click();
    this.soundBank.whistle(false);
    this.ui.hideMenu();
    this.match.startMatch();
  }

  restartMatch() {
    if (this.match.phase === 'menu') return;
    this.soundBank.ensure();
    this.ui.hideFullTime();
    this.ui.showPause(false);
    this.paused = false;
    this.ui.hideBanner();
    this.match.startMatch();
    this.controlled = this.teams.home.players[3];
  }

  togglePause() {
    if (this.match.phase !== 'play' && this.match.phase !== 'countdown') return;
    this.paused = !this.paused;
    this.ui.showPause(this.paused);
    this.soundBank.click();
  }

  onMatchEvent(kind, data) {
    if (kind === 'kickoff') {
      this.ui.showBanner('KICK-OFF', data.team === 'home' ? 'Crimson Comets to start' : 'Azure Arrows to start');
      this.bannerUntil = this.timeSec + 1.1;
      this.controlled = this.teams.home.players[3];
    } else if (kind === 'countdownDone') {
      this.match.kickoffReady(this.ball, this.teams);
      this.ui.hideBanner();
      this.controlled = this.teams.home.players[3];
    } else if (kind === 'goal') {
      const scorer = data.team === 'home' ? TEAMS.home.name : TEAMS.away.name;
      this.soundBank.goalCheer();
      this.soundBank.whistle(false);
      this.crowd.setExcitement(1);
      const gx = data.team === 'home' && this.match.attacksRight.home
        ? PITCH.x + PITCH.width - 40 : PITCH.x + 40;
      this.celebrateGoal(gx, PITCH.y + PITCH.height / 2);
      this.ui.showBanner('GOAL!', `${scorer} — ${data.score.home}–${data.score.away}`, '#f4d35e');
      this.bannerUntil = this.timeSec + TUNING.goalFreezeSec;
    } else if (kind === 'restart') {
      this.ui.showBanner(data.label, data.team === 'home' ? 'Crimson Comets ball' : 'Azure Arrows ball', '#cfe3ff');
      this.bannerUntil = this.timeSec + 1.2;
    } else if (kind === 'halftime') {
      this.soundBank.whistle(true);
      this.ui.showBanner('HALF-TIME', `Comets ${data.score.home} — ${data.score.away} Arrows`, '#ffffff');
      this.bannerUntil = this.timeSec + 2.8;
    } else if (kind === 'fulltime') {
      this.soundBank.whistle(true);
      this.crowd.setExcitement(0.6);
      this.ui.hideBanner();
      this.ui.showFullTime(this.match);
    }
  }

  shootCharged() {
    const player = this.controlled;
    if (!player || this.ball.owner !== player) return;
    const attacksRight = this.match.attacksRight.home;
    const gx = attacksRight ? PITCH.x + PITCH.width : PITCH.x;
    const gy = PITCH.y + PITCH.height / 2;
    let aimY = gy;
    if (this.keys.up.isDown || this.keys.up2.isDown) aimY = gy - 34;
    if (this.keys.down.isDown || this.keys.down2.isDown) aimY = gy + 34;
    const angle = Math.atan2(aimY - player.sprite.y, gx - player.sprite.x);
    const speed = 430 + 360 * this.charge;
    kickBall(this.ball, angle, speed, player);
    this.match.onShot(player);
    this.soundBank.kick(this.charge);
    this.match.lastTouch = 'home';
  }

  passToTeammate(point) {
    if (this.match.phase !== 'play') return;
    const player = this.controlled;
    if (!player || this.ball.owner !== player) return;
    let target = null;
    let angle;
    if (point) {
      angle = Math.atan2(point.y - player.sprite.y, point.x - player.sprite.x);
      // Prefer a teammate near the clicked line; else pass to the spot.
      const mates = this.teams.home.players.filter((p) => p !== player);
      let best = null;
      let bestScore = 0.55;
      for (const m of mates) {
        const ma = Math.atan2(m.sprite.y - player.sprite.y, m.sprite.x - player.sprite.x);
        let diff = Math.abs(ma - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        const align = 1 - diff / Math.PI;
        const d = Math.hypot(m.sprite.x - player.sprite.x, m.sprite.y - player.sprite.y);
        const score = align * 0.7 + Math.max(0, 1 - d / 500) * 0.3;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      target = best;
    } else {
      // Keyboard pass: the teammate best aligned with the move input.
      const ix = (this.keys.right.isDown || this.keys.right2.isDown ? 1 : 0)
        - (this.keys.left.isDown || this.keys.left2.isDown ? 1 : 0);
      const iy = (this.keys.down.isDown || this.keys.down2.isDown ? 1 : 0)
        - (this.keys.up.isDown || this.keys.up2.isDown ? 1 : 0);
      const mates = this.teams.home.players.filter((p) => p !== player && !p.isGk);
      if (ix === 0 && iy === 0) {
        // No direction: the most forward teammate.
        const dir = this.match.attacksRight.home ? 1 : -1;
        target = mates.sort((a, b) => (b.sprite.x - a.sprite.x) * dir)[0];
      } else {
        const want = Math.atan2(iy, ix);
        let bestScore = -Infinity;
        for (const m of mates) {
          const ma = Math.atan2(m.sprite.y - player.sprite.y, m.sprite.x - player.sprite.x);
          let diff = Math.abs(ma - want);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (1 - diff / Math.PI > bestScore) {
            bestScore = 1 - diff / Math.PI;
            target = m;
          }
        }
      }
      angle = target
        ? Math.atan2(target.sprite.y - player.sprite.y, target.sprite.x - player.sprite.x)
        : Math.atan2(iy, ix);
    }
    kickBall(this.ball, angle, TUNING.passSpeed, player);
    this.match.onPass(player, target);
    this.match.lastTouch = 'home';
    this.soundBank.pass();
    if (target) this.pendingControl = target;
  }

  tryTackle() {
    if (this.match.phase !== 'play') return;
    const player = this.controlled;
    if (!player || player.tackleCooldown > 0) return;
    if (this.match.protectTimer > 0) return; // the carrier is protected after a restart
    player.tackleCooldown = TUNING.tackleCooldownSec;
    const carrier = this.ball.owner;
    if (carrier && carrier.team !== 'home') {
      const d = Math.hypot(player.sprite.x - carrier.sprite.x, player.sprite.y - carrier.sprite.y);
      if (d < TUNING.tackleRange + 8) {
        takePossession(this.ball, player);
        this.match.onSteal(player, carrier);
        this.soundBank.kick(0.4);
        return;
      }
    }
    // Whiffed tackle: a short lunge toward the ball.
    const dx = this.ball.x - player.sprite.x;
    const dy = this.ball.y - player.sprite.y;
    const d = Math.hypot(dx, dy) || 1;
    player.sprite.setVelocity((dx / d) * 380, (dy / d) * 380);
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.timeSec += dt;
    if (this.shotFrozen) return;
    if (this.shotMode) {
      // Screenshot mode: step a fixed number of frames, then freeze.
      if (this.shotStepsLeft > 0) {
        this.shotStepsLeft--;
        if (this.shotStepsLeft === 0) {
          this.shotFrozen = true;
          // Freeze the physics world too. The Arcade step runs on the
          // scene's update event, not inside this method, so returning
          // early here alone let the ball keep flying after the logic
          // froze — in the action shot it sailed off-screen (x≈-770)
          // and the screenshot showed no ball at all.
          this.physics.world.pause();
        }
      }
    }
    this.soundBank.update(dt);
    this.crowd.setExcitement(Math.max(0.12, this.crowd.excitement - dt * 0.12));
    this.crowd.update(dt);
    if (this.paused) return;
    const m = this.match;
    m.update(dt, this.ball, this.teams);
    if (m.phase === 'play') this.updatePlay(dt);
    else if (m.phase === 'goal' || m.phase === 'halftime') this.idlePlayers(dt);
    this.syncLabels();
    this.ui.updateScoreboard();
    this.ui.updateStamina(this.match.phase === 'play' ? this.controlled : null);
    this.ui.updatePower(this.controlled, this.charging ? this.charge : 0);
    if (this.ui.bannerText.visible && this.timeSec > this.bannerUntil
      && m.phase !== 'goal' && m.phase !== 'halftime') {
      this.ui.hideBanner();
    }
  }

  idlePlayers() {
    for (const side of ['home', 'away']) {
      for (const p of this.teams[side].players) p.sprite.setVelocity(0, 0);
    }
    if (this.ball.owner) dribbleBall(this.ball, this.ball.owner);
  }

  updatePlay(dt) {
    const now = this.timeSec;
    const m = this.match;
    const ball = this.ball;
    // Cooldowns tick down.
    for (const side of ['home', 'away']) {
      for (const p of this.teams[side].players) {
        p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      }
    }
    // The human controls the nearest Comet to the ball when defending.
    if (!ball.owner || ball.owner.team === 'away') {
      const best = nearestPlayer(
        this.teams.home.players.filter((p) => !p.isGk), ball.x, ball.y,
      );
      if (best && best !== this.controlled && (!ball.owner || this.controlled.isGk)) {
        this.controlled = best;
      }
    }
    if (this.pendingControl && ball.owner === this.pendingControl) {
      this.controlled = this.pendingControl;
      this.pendingControl = null;
    }
    this.moveControlled(dt);
    // AI runs every other player (and the away side entirely).
    for (const side of ['home', 'away']) {
      for (const p of this.teams[side].players) {
        if (p === this.controlled) continue;
        updateOutfieldAI(p, ball, m, this.teams, now);
      }
    }
    // The ball: dribble it, or let it roll and check the lines.
    if (ball.owner) {
      dribbleBall(ball, ball.owner);
      m.ballOwner = ball.owner;
      this.checkOwnedBallGoal();
    } else {
      ball.setDrag(TUNING.ballDrag, TUNING.ballDrag);
      tryPickup(ball, this.teams, now, m);
      m.ballOwner = ball.owner;
      // A pass that someone else wins ends the receiver's run.
      if (ball.owner && this.pendingControl && ball.owner !== this.pendingControl) {
        this.pendingControl = null;
      }
      if (!ball.owner) this.checkBallLines();
    }
    this.drawControlRing();
  }

  moveControlled(dt) {
    const p = this.controlled;
    if (!p) return;
    // While a pass is in flight to the controlled player, they run onto it.
    if (!this.ball.owner && this.pendingControl === p) {
      const dx = this.ball.x - p.sprite.x;
      const dy = this.ball.y - p.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) p.sprite.setVelocity((dx / d) * p.speed, (dy / d) * p.speed);
      else p.sprite.setVelocity(0, 0);
      return;
    }
    const k = this.keys;
    const ix = (k.right.isDown || k.right2.isDown ? 1 : 0) - (k.left.isDown || k.left2.isDown ? 1 : 0);
    const iy = (k.down.isDown || k.down2.isDown ? 1 : 0) - (k.up.isDown || k.up2.isDown ? 1 : 0);
    const sprinting = (k.shift.isDown) && p.stamina > 0 && (ix !== 0 || iy !== 0);
    if (sprinting) {
      p.stamina = Math.max(0, p.stamina - TUNING.sprintDrainPerSec * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + TUNING.staminaRegenPerSec * dt);
    }
    let speed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
    if (this.charging) speed *= 0.4;
    if (this.charging) this.charge = Math.min(1, this.charge + dt / TUNING.shootChargeMaxSec);
    if (ix === 0 && iy === 0) {
      p.sprite.setVelocity(0, 0);
      return;
    }
    const len = Math.hypot(ix, iy);
    p.sprite.setVelocity((ix / len) * speed, (iy / len) * speed);
    p.facingX = ix / len;
    p.facingY = iy / len;
  }

  // A carrier can walk the ball over the line: that counts too.
  checkOwnedBallGoal() {
    const ball = this.ball;
    const m = this.match;
    if (!ball.owner) return;
    const { top, bottom } = goalMouthY();
    if (ball.y <= top || ball.y >= bottom) return;
    if (ball.x < PITCH.x - 2) {
      const scoring = m.attacksRight.home ? 'away' : 'home';
      if (ball.owner.team === scoring) m.goalScored(scoring, ball, this.teams);
    } else if (ball.x > PITCH.x + PITCH.width + 2) {
      const scoring = m.attacksRight.home ? 'home' : 'away';
      if (ball.owner.team === scoring) m.goalScored(scoring, ball, this.teams);
    }
  }

  checkBallLines() {
    const ball = this.ball;
    const m = this.match;
    const { top, bottom } = goalMouthY();
    const inMouth = ball.y > top && ball.y < bottom;
    const goalDepth = PITCH.goalDepth;
    // Goal line crossings.
    if (ball.x < PITCH.x - 2 && inMouth) {
      const scoring = m.attacksRight.home ? 'away' : 'home';
      m.goalScored(scoring, ball, this.teams);
      return;
    }
    if (ball.x > PITCH.x + PITCH.width + 2 && inMouth) {
      const scoring = m.attacksRight.home ? 'home' : 'away';
      m.goalScored(scoring, ball, this.teams);
      return;
    }
    // Inside the net mouth but past the line is impossible here: goals end play.
    // Out of bounds: let the match decide the restart.
    const outLeft = ball.x < PITCH.x - TUNING.ballRadius;
    const outRight = ball.x > PITCH.x + PITCH.width + TUNING.ballRadius;
    const outTop = ball.y < PITCH.y - TUNING.ballRadius;
    const outBottom = ball.y > PITCH.y + PITCH.height + TUNING.ballRadius;
    if (outLeft || outRight || outTop || outBottom) {
      // Keep the ball visible while the restart is placed.
      ball.setVelocity(0, 0);
      restartAfterOutOfBounds(ball, m, this.teams);
      if (m.ballOwner) {
        dribbleBall(ball, m.ballOwner);
      }
    }
    void goalDepth;
  }

  drawControlRing() {
    const g = this.controlRing;
    g.clear();
    const p = this.controlled;
    if (!p || this.match.phase !== 'play') return;
    g.lineStyle(3, 0xffffff, 0.95);
    g.strokeCircle(p.sprite.x, p.sprite.y, 19);
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(p.sprite.x - 6, p.sprite.y - 30, p.sprite.x + 6, p.sprite.y - 30, p.sprite.x, p.sprite.y - 22);
  }

  syncLabels() {
    for (const side of ['home', 'away']) {
      for (const p of this.teams[side].players) {
        p.label.setPosition(p.sprite.x, p.sprite.y - 2);
      }
    }
  }
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#141a24',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [PlayScene],
};

window.__strikersGame = new Phaser.Game(config);
