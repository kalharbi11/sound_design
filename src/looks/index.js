const files = {
  hall: () => import('./hall.js'),
  panels: () => import('./panels.js'),
  stage: () => import('./stage.js'),
};
const names = Object.keys(files);
const asked = new URLSearchParams(location.search).get('look');
const current = names.includes(asked) ? asked : 'panels'; // the one picked; the others stay for comparison

export const loadLook = async () => (await files[current]()).default;

// Temporary, until one look is picked: the 1-3 keys or the buttons in the corner.
export function buildSwitcher() {
  const go = (name) => {
    const url = new URL(location.href);
    url.searchParams.set('look', name);
    location.href = url.href;
  };
  const nav = document.createElement('nav');
  nav.id = 'looks';
  names.forEach((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = i + 1;
    button.ariaLabel = `Look ${i + 1}: ${name}`;
    if (name === current) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => go(name));
    nav.append(button);
  });
  document.body.append(nav);
  addEventListener('keydown', (e) => {
    const name = names[Number(e.key) - 1];
    if (name && name !== current && !e.ctrlKey && !e.altKey && !e.metaKey) go(name);
  });
}
