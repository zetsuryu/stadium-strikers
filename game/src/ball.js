// ball.js — the ball: an arcade body with rolling friction that can be
// owned (dribbled at a player's feet), kicked, passed and shot. While a
// player owns it the physics body sleeps and the ball rides the boot.

import { PITCH, TUNING } from './config.js';

export function createBall(scene) {
  const ball = scene.physics.add.sprite(
    PITCH.x + PITCH.width / 2,
    PITCH.y + PITCH.height / 2,
    'ball',
  );
  ball.setCircle(TUNING.ballRadius);
  ball.setDrag(TUNING.ballDrag, TUNING.ballDrag);
  ball.setBounce(TUNING.ballBounce);
  ball.setDepth(6);
  ball.setMaxVelocity(1100, 1100);
  return ball;
}

export function createPosts(scene, ball) {
  // Four invisible post bodies; the ball bounces off them.
  const { top, bottom } = {
    top: PITCH.y + PITCH.height / 2 - PITCH.goalHalfHeight,
    bottom: PITCH.y + PITCH.height / 2 + PITCH.goalHalfHeight,
  };
  const posts = [];
  for (const [px, py] of [
    [PITCH.x, top],
    [PITCH.x, bottom],
    [PITCH.x + PITCH.width, top],
    [PITCH.x + PITCH.width, bottom],
  ]) {
    const post = scene.physics.add.staticImage(px, py, 'ball');
    post.setCircle(5);
    post.setVisible(false);
    post.refreshBody();
    posts.push(post);
  }
  for (const post of posts) scene.physics.add.collider(ball, post);
  return posts;
}

export function takePossession(ball, player) {
  ball.owner = player;
  ball.body.enable = false;
  ball.setVelocity(0, 0);
}

export function releaseBall(ball) {
  ball.owner = null;
  ball.body.enable = true;
}

// Put the ball at a player's feet, slightly ahead of their facing.
export function dribbleBall(ball, player) {
  const fx = player.facingX || (player.team === 'home' ? 1 : -1);
  const fy = player.facingY || 0;
  ball.setPosition(player.sprite.x + fx * 16, player.sprite.y + fy * 16);
}

export function kickBall(ball, angle, speed, kicker) {
  releaseBall(ball);
  ball.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
  ball.lastTouch = kicker ? kicker.team : null;
  ball.lastKicker = kicker || null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.body.velocity.x, ball.body.velocity.y);
}
