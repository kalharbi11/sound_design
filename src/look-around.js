import { Euler, MathUtils } from 'three';
import { view } from './design.js';

// Turning the head: the mouse while it is captured, otherwise dragging (and a finger on phones).
// click(x, y) is asked first about every click or tap (-1..1 both ways); it returns true if it used it.
export function lookAround(camera, canvas, click = () => false) {
  const angle = new Euler(MathUtils.degToRad(view.startPitch), 0, 0, 'YXZ');
  const limit = MathUtils.degToRad(view.maxPitch);
  const pointer = { x: 0, y: 0 }; // where the visitor is pointing: the middle while the mouse is captured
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
  const point = (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; };
  const centre = () => { pointer.x = pointer.y = 0; };
  let lastX = 0, lastY = 0, moved = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => {
    if (captured()) { if (e.button === 0) click(0, 0); return; }
    if (dragging !== null) return;
    if (e.pointerType === 'mouse') {
      point(e);
      if (e.button === 0 && click(pointer.x, pointer.y)) return;
    }
    dragging = e.pointerId;
    moved = 0;
    lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') capture();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (captured()) return turn(e.movementX, e.movementY, view.mouseSpeed);
    if (e.pointerType === 'mouse') point(e);
    if (e.pointerId !== dragging) return;
    moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
    turn(e.clientX - lastX, e.clientY - lastY, view.dragSpeed);
    lastX = e.clientX; lastY = e.clientY;
  });
  const drop = (e) => { if (e.pointerId === dragging) dragging = null; };
  canvas.addEventListener('pointerup', (e) => {
    const tap = e.pointerId === dragging && e.pointerType !== 'mouse' && moved < 10;
    drop(e);
    if (tap) click((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  });
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('lostpointercapture', drop);
  document.addEventListener('pointerlockchange', centre);
  return { angle, pointer, capture, apply: () => camera.quaternion.setFromEuler(angle) };
}
