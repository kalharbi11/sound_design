import { sound } from './sound/index.js';
import { pageOf } from './works.js';

// A work's own page, in a rectangle over the gallery. Closing it unloads the page, which stops its sound.
const FADE = 0.6; // seconds for the gallery's sound to fade out, and back in

export function buildViewer({ opened, closed }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'viewer';
  dialog.innerHTML = `
    <header>
      <h2></h2>
      <a target="_blank" rel="noopener" hidden>Open in its own tab</a>
      <button type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19"/></svg></button>
    </header>
    <div class="page"><p>Loading…</p></div>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2'), link = dialog.querySelector('a'), page = dialog.querySelector('.page');
  const close = () => dialog.close();
  dialog.querySelector('button').addEventListener('click', close);
  // A click on the gallery around the page closes it too
  let outside = false;
  dialog.addEventListener('pointerdown', (e) => { outside = e.target === dialog; });
  dialog.addEventListener('click', (e) => { if (outside && e.target === dialog) close(); });
  dialog.addEventListener('close', () => {
    page.querySelector('iframe')?.remove();
    sound.resume?.(FADE);
    closed();
  });

  return {
    get open() { return dialog.open; },
    show(work) {
      if (dialog.open) return;
      title.textContent = work.title;
      link.hidden = !work.url;
      if (work.url) link.href = work.url;
      const frame = document.createElement('iframe');
      frame.title = work.title;
      frame.allow = 'autoplay; fullscreen; midi; clipboard-read; clipboard-write';
      frame.addEventListener('load', () => {
        frame.classList.add('loaded');
        frame.focus();
        // Once the page has the keyboard it is the one that hears Esc. A page on another site keeps that to itself.
        try { frame.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) close(); }); } catch { /* another site */ }
      });
      frame.src = pageOf(work);
      page.append(frame);
      document.exitPointerLock?.();
      dialog.showModal();
      sound.pause?.(FADE);
      opened();
    },
  };
}
