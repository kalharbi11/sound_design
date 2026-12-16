import { Euler, MathUtils } from 'three';
import { view } from './design.js';

// Turning the head: the mouse while it is captured, otherwise dragging (and a finger on phones).
export function lookAround(camera, canvas) {
  const angle = new Euler(MathUtils.degToRad(view.startPitch), 0, 0, 'YXZ');
  const limit = MathUtils.degToRad(view.maxPitch);
  let dragging = null;
  const captured = () => document.pointerLockElement === canvas;
  const turn = (dx, dy, speed) => {
    angle.y -= dx * speed;
    angle.x = MathUtils.clamp(angle.x - dy * speed, -limit, limit);
  };
  const capture = () => {
    // Refused on phones, and for a moment after Esc. Dragging still works then.
    try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* same */ }
  };
  let lastX = 0, lastY = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => {
    if (dragging !== null || captured()) return;
    dragging = e.pointerId;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') capture();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (captured()) return turn(e.movementX, e.movementY, view.mouseSpeed);
    if (e.pointerId !== dragging) return;
    turn(e.clientX - lastX, e.clientY - lastY, view.dragSpeed);
    lastX = e.clientX; lastY = e.clientY;
  });
  const drop = (e) => { if (e.pointerId === dragging) dragging = null; };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('lostpointercapture', drop);
  return { angle, capture, apply: () => camera.quaternion.setFromEuler(angle) };
}
