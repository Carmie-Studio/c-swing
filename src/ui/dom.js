// Small helpers to build the page without a framework.

/**
 * Builds an element: h('button.main', { onclick: go }, 'Import a swing video').
 * Text is always added as text, never as HTML, so nothing from a file can run as code.
 */
export function h(spec, props, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props !== null && props !== undefined && (typeof props !== 'object' || Array.isArray(props) || props instanceof Node)) {
    kids.unshift(props);
    props = null;
  }
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && !key.includes('-')) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return el;
}

const PATHS = {
  close: 'M7 7l10 10M17 7 7 17',
  share: 'M12 14.5V4M8.2 7.3 12 3.5l3.8 3.8M7 10.5H5.5v9.5h13v-9.5H17',
  play: 'M8.5 5.6v12.8L18.6 12z',
  stop: 'M7.5 7.5h9v9h-9z',
};

/** A small line drawing in the color of the text around it. */
export function icon(name) {
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  box.setAttribute('viewBox', '0 0 24 24');
  box.setAttribute('aria-hidden', 'true');
  box.setAttribute('class', `icon ${name}`);
  path.setAttribute('d', PATHS[name]);
  box.append(path);
  return box;
}

/** Rows in one rounded group. A row opens something, so it says where it leads. */
export const group = (...rows) => h('div.group', rows);
export const row = (label, value, onclick, kind = '') => h('button', { type: 'button', className: `line ${kind}`.trim(), onclick }, h('span', label), value && h('small', value));

/** A question with a few answers to tap. */
export function choice({ legend, name, options, value, onpick, hint }) {
  return h('fieldset.choice',
    h('legend', legend),
    hint && h('p.hint', hint),
    h('div.options', options.map(([key, text]) => h('label', h('input', { type: 'radio', name, value: String(key), checked: key === value, onchange: () => onpick(key) }), h('span', text)))));
}

const tray = document.querySelector('.tray'); // on the page from the start, so what appears in it is read out

/**
 * A short message at the bottom of the screen, with an optional way to undo. It stays long
 * enough to read and waits while the mouse or the keyboard is on it.
 */
export function toast(text, action) {
  const button = action && h('button', { type: 'button', onclick: async () => { box.remove(); await action.run(); if (document.activeElement === document.body) document.querySelector('main').focus({ preventScroll: true }); } }, action.label);
  const box = h('div.toast', h('span', text), button);
  tray.replaceChildren(box);
  let timer = 0;
  const hold = () => clearTimeout(timer);
  const wait = () => { hold(); timer = setTimeout(() => box.remove(), action ? 20000 : Math.max(6000, 90 * text.length)); };
  box.addEventListener('click', () => box.remove()); // it may sit on something: a tap takes it away
  box.addEventListener('pointerenter', hold);
  box.addEventListener('pointerleave', wait);
  box.addEventListener('focusin', hold);
  box.addEventListener('focusout', wait);
  wait();
  if (action?.focus) button.focus({ preventScroll: true });
}

/**
 * Remembers where the golfer is on the page: which control has the focus and which
 * sections are open. Call the result after drawing the page again.
 */
export function keepPlace(root) {
  const name = (e) => `${e.tagName} ${e.getAttribute('aria-label') ?? e.textContent}`;
  const like = (el) => [...root.querySelectorAll(el.tagName)].filter((e) => name(e) === name(el));
  const at = (el) => { const wanted = name(el), nth = like(el).indexOf(el), tag = el.tagName; return () => [...root.querySelectorAll(tag)].filter((e) => name(e) === wanted)[nth]; };
  const opened = [...root.querySelectorAll('details[open] > summary')].map(at);
  const el = document.activeElement, focused = el !== root && root.contains(el) ? at(el) : null;
  return () => {
    for (const find of opened) { const s = find(); if (s) s.parentElement.open = true; }
    if (focused) (focused() ?? root).focus({ preventScroll: true });
  };
}

export const day = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(at).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
