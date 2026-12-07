// ui.js — everything drawn over the pitch: the scoreboard, the goal and
// restart banners, the title menu, the pause card and the full-time
// report. All of it is Phaser objects, so screenshots capture it too.

import { GAME_WIDTH, GAME_HEIGHT, PITCH, TEAMS, CONTROLS } from './config.js';

export class UI {
  constructor(scene, match) {
    this.scene = scene;
    this.match = match;
    this.buildScoreboard();
    this.buildBanner();
    this.buildMenu();
    this.buildPauseCard();
    this.buildFullTimeCard();
    this.buildStaminaBar();
    this.buildPowerMeter();
    this.hint = scene.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 8,
      'WASD move · SHIFT sprint · SPACE shoot · X / click pass · C tackle · P pause', {
        fontFamily: 'Arial, sans-serif', fontSize: '12px', color: '#cfe3ff',
      }).setOrigin(0.5, 1).setDepth(20);
  }

  buildScoreboard() {
    // NOTE (finisher fix, tested 8 Des ~00:10 WIB): the old bar was 530px
    // wide with the clock at centre-118 and the half at centre+118, so the
    // clock printed on top of "CRIMSON COMETS" and "1ST HALF" on top of
    // "AZURE ARROWS" in every screenshot. The bar is now 600px wide and
    // the five items sit in separate zones with real gaps between them:
    // home name | clock | score | half | away name.
    const s = this.scene;
    const bar = s.add.graphics();
    bar.fillStyle(0x0b1020, 0.92);
    bar.fillRoundedRect(GAME_WIDTH / 2 - 300, 6, 600, 34, 8);
    bar.lineStyle(2, 0xffffff, 0.25);
    bar.strokeRoundedRect(GAME_WIDTH / 2 - 300, 6, 600, 34, 8);
    bar.setDepth(20);
    this.homeName = s.add.text(GAME_WIDTH / 2 - 288, 23, 'CRIMSON COMETS', {
      fontFamily: 'Arial, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#ff5b6e',
    }).setOrigin(0, 0.5).setDepth(21);
    this.awayName = s.add.text(GAME_WIDTH / 2 + 288, 23, 'AZURE ARROWS', {
      fontFamily: 'Arial, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#5aa2ff',
    }).setOrigin(1, 0.5).setDepth(21);
    this.scoreText = s.add.text(GAME_WIDTH / 2, 23, '0 — 0', {
      fontFamily: 'Arial, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5).setDepth(21);
    this.clockText = s.add.text(GAME_WIDTH / 2 - 110, 23, "00:00", {
      fontFamily: 'Arial, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#f4d35e',
    }).setOrigin(0.5).setDepth(21);
    this.halfText = s.add.text(GAME_WIDTH / 2 + 110, 23, '1ST HALF', {
      fontFamily: 'Arial, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#cfe3ff',
    }).setOrigin(0.5).setDepth(21);
  }

  updateScoreboard() {
    const m = this.match;
    this.scoreText.setText(`${m.score.home} — ${m.score.away}`);
    this.clockText.setText(m.clockText());
    this.halfText.setText(m.phase === 'fulltime' ? 'FULL-TIME' : m.halfText());
  }

  buildBanner() {
    const s = this.scene;
    this.bannerBg = s.add.graphics().setDepth(30).setVisible(false);
    this.bannerText = s.add.text(GAME_WIDTH / 2, 200, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '64px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#0b1020', strokeThickness: 10,
    }).setOrigin(0.5).setDepth(31).setVisible(false);
    this.bannerSub = s.add.text(GAME_WIDTH / 2, 252, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#f4d35e',
      stroke: '#0b1020', strokeThickness: 6,
    }).setOrigin(0.5).setDepth(31).setVisible(false);
  }

  showBanner(main, sub, color) {
    this.bannerText.setText(main);
    this.bannerText.setColor(color || '#ffffff');
    this.bannerSub.setText(sub || '');
    this.bannerBg.clear();
    this.bannerBg.fillStyle(0x0b1020, 0.55);
    this.bannerBg.fillRect(0, 150, GAME_WIDTH, 140);
    this.bannerBg.setVisible(true);
    this.bannerText.setVisible(true);
    this.bannerSub.setVisible(true);
    this.bannerText.setScale(0.6);
    this.scene.tweens.add({ targets: this.bannerText, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  hideBanner() {
    this.bannerBg.setVisible(false);
    this.bannerText.setVisible(false);
    this.bannerSub.setVisible(false);
  }

  buildMenu() {
    const s = this.scene;
    this.menu = s.add.container(0, 0).setDepth(40);
    const bg = s.add.graphics();
    bg.fillStyle(0x0b1020, 0.82);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const title = s.add.text(GAME_WIDTH / 2, 92, 'STADIUM STRIKERS', {
      fontFamily: 'Arial, sans-serif', fontSize: '58px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#d7263d', strokeThickness: 2,
    }).setOrigin(0.5);
    const sub = s.add.text(GAME_WIDTH / 2, 142,
      'Crimson Comets vs Azure Arrows — a full 90-minute match in three', {
        fontFamily: 'Arial, sans-serif', fontSize: '18px', color: '#f4d35e',
      }).setOrigin(0.5);
    const lines = CONTROLS.map(([k, v]) => `  ${k.padEnd(26, ' ')} ${v}`);
    const controls = s.add.text(GAME_WIDTH / 2 - 260, 185, lines.join('\n'), {
      fontFamily: 'monospace', fontSize: '15px', color: '#e8f0ff', lineSpacing: 8,
    });
    const go = s.add.text(GAME_WIDTH / 2, 400, '▶  PRESS ENTER OR CLICK TO KICK OFF', {
      fontFamily: 'Arial, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#7bd389',
    }).setOrigin(0.5);
    s.tweens.add({ targets: go, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    const pitchNote = s.add.text(GAME_WIDTH / 2, 440,
      'Pass, press, shoot — stamina matters. Outwit the Azure press, then finish.', {
        fontFamily: 'Arial, sans-serif', fontSize: '14px', fontStyle: 'italic', color: '#9fb4d8',
      }).setOrigin(0.5);
    this.menu.add([bg, title, sub, controls, go, pitchNote]);
    this.menuGo = go;
  }

  showMenu() { this.menu.setVisible(true); }
  hideMenu() { this.menu.setVisible(false); }

  buildPauseCard() {
    const s = this.scene;
    this.pauseCard = s.add.container(0, 0).setDepth(40).setVisible(false);
    const bg = s.add.graphics();
    bg.fillStyle(0x0b1020, 0.75);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const t = s.add.text(GAME_WIDTH / 2, 210, 'PAUSED', {
      fontFamily: 'Arial, sans-serif', fontSize: '52px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    const sub = s.add.text(GAME_WIDTH / 2, 262, 'Press P to resume · R to restart the match', {
      fontFamily: 'Arial, sans-serif', fontSize: '17px', color: '#cfe3ff',
    }).setOrigin(0.5);
    this.pauseCard.add([bg, t, sub]);
  }

  showPause(v) { this.pauseCard.setVisible(v); }

  buildFullTimeCard() {
    const s = this.scene;
    this.fullTimeCard = s.add.container(0, 0).setDepth(40).setVisible(false);
    const bg = s.add.graphics();
    bg.fillStyle(0x0b1020, 0.88);
    bg.fillRoundedRect(GAME_WIDTH / 2 - 330, 70, 660, 340, 14);
    bg.lineStyle(3, 0xf4d35e, 0.9);
    bg.strokeRoundedRect(GAME_WIDTH / 2 - 330, 70, 660, 340, 14);
    this.ftTitle = s.add.text(GAME_WIDTH / 2, 112, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '40px', fontStyle: 'bold', color: '#f4d35e',
    }).setOrigin(0.5);
    this.ftScore = s.add.text(GAME_WIDTH / 2, 168, '', {
      fontFamily: 'Arial, sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.ftStats = s.add.text(GAME_WIDTH / 2, 228, '', {
      fontFamily: 'monospace', fontSize: '15px', color: '#e8f0ff', align: 'center', lineSpacing: 8,
    }).setOrigin(0.5, 0);
    const again = s.add.text(GAME_WIDTH / 2, 392, 'Press R or click to play again', {
      fontFamily: 'Arial, sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#7bd389',
    }).setOrigin(0.5);
    this.fullTimeCard.add([bg, this.ftTitle, this.ftScore, this.ftStats, again]);
  }

  showFullTime(match) {
    const st = match.stats;
    const possTotal = Math.max(1, st.possessionSec.home + st.possessionSec.away);
    const possHome = Math.round((st.possessionSec.home / possTotal) * 100);
    this.ftTitle.setText(match.resultText());
    this.ftScore.setText(`CRIMSON COMETS ${match.score.home} — ${match.score.away} AZURE ARROWS`);
    const passRate = (t) => st[t].passes === 0 ? '—' : `${Math.round((st[t].passesOk / st[t].passes) * 100)}%`;
    this.ftStats.setText([
      `SHOTS          ${st.home.shots} — ${st.away.shots}`,
      `PASSES         ${st.home.passes} — ${st.away.passes}  (accuracy ${passRate('home')} — ${passRate('away')})`,
      `POSSESSION     ${possHome}% — ${100 - possHome}%`,
      '',
      match.events.slice(-2).join('\n') || 'A quiet night at the stadium.',
    ].join('\n'));
    this.fullTimeCard.setVisible(true);
  }

  hideFullTime() { this.fullTimeCard.setVisible(false); }

  buildStaminaBar() {
    const s = this.scene;
    this.staminaBg = s.add.graphics().setDepth(22).setVisible(false);
    this.staminaFg = s.add.graphics().setDepth(23).setVisible(false);
  }

  updateStamina(player) {
    if (!player) {
      this.staminaBg.setVisible(false);
      this.staminaFg.setVisible(false);
      return;
    }
    const x = player.sprite.x - 22;
    const y = player.sprite.y + 20;
    this.staminaBg.clear();
    this.staminaBg.fillStyle(0x0b1020, 0.8);
    this.staminaBg.fillRoundedRect(x, y, 44, 6, 3);
    this.staminaBg.setVisible(true);
    const w = 42 * Math.max(0, player.stamina / 100);
    const color = player.stamina > 30 ? 0x7bd389 : 0xff8c42;
    this.staminaFg.clear();
    this.staminaFg.fillStyle(color, 1);
    this.staminaFg.fillRoundedRect(x + 1, y + 1, Math.max(0, w), 4, 2);
    this.staminaFg.setVisible(true);
  }

  buildPowerMeter() {
    const s = this.scene;
    this.powerBg = s.add.graphics().setDepth(22).setVisible(false);
    this.powerFg = s.add.graphics().setDepth(23).setVisible(false);
  }

  updatePower(player, power) {
    if (!player || power <= 0) {
      this.powerBg.setVisible(false);
      this.powerFg.setVisible(false);
      return;
    }
    const x = player.sprite.x - 26;
    const y = player.sprite.y - 34;
    this.powerBg.clear();
    this.powerBg.fillStyle(0x0b1020, 0.8);
    this.powerBg.fillRoundedRect(x, y, 52, 7, 3);
    this.powerBg.setVisible(true);
    const w = 50 * power;
    this.powerFg.clear();
    this.powerFg.fillStyle(power > 0.75 ? 0xd7263d : 0xf4d35e, 1);
    this.powerFg.fillRoundedRect(x + 1, y + 1, w, 5, 2);
    this.powerFg.setVisible(true);
  }
}
