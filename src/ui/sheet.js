// A page that slides over the one below: up from the bottom on a phone, in the middle of a
// big screen. One at a time. It closes with its button, a tap beside it, a pull down or Escape.

import { h, icon, calm } from './dom.js';

let open = null;

/** Closes the sheet at once, for when the page below changes. */
export const closeSheet = () => open?.(null, true);

/**
 * @param content  one element or a list
 * @param onclose  called after it is gone, for example to draw the page below again
 * @returns close(then): closes it, and calls `then` once it is gone. Before that nothing below can take the focus
 */
export function sheet(title, content, { onclose } = {}) {
  closeSheet();
  const head = h('header',
    h('h2', { id: 'sheet-title', tabIndex: -1, autofocus: true }, title),
    h('button.round', { type: 'button', 'aria-label': 'Close', onclick: () => close() }, icon('close')));
  const box = h('dialog.sheet', { 'aria-labelledby': 'sheet-title' }, head, h('div.inside', content));

  function close(then, now = false) {
    if (open !== close) return;
    open = null;
    const gone = () => { box.close(); box.remove(); onclose?.(); then?.(); };
    if (now || calm()) return gone();
    box.classList.add('leaving');
    setTimeout(gone, 240);
  }

  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });

  // Pull it down by its head, like every other sheet on a phone.
  let from = null, before = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || innerWidth > 832) return;
    from = e.clientY; before = { y: e.clientY, t: e.timeStamp };
    head.setPointerCapture(e.pointerId);
    box.style.transition = 'none';
  });
  head.addEventListener('pointermove', (e) => {
    if (from === null) return;
    box.style.translate = `0 ${Math.max(0, e.clientY - from)}px`;
    if (e.timeStamp - before.t > 60) before = { y: e.clientY, t: e.timeStamp };
  });
  const drop = (e) => {
    if (from === null) return;
    const way = e.clientY - from, speed = (e.clientY - before.y) / Math.max(1, e.timeStamp - before.t);
    from = null;
    box.style.transition = '';
    box.style.translate = '';
    if (e.type === 'pointerup' && (way > box.clientHeight * 0.3 || (way > 24 && speed > 0.5))) close();
  };
  head.addEventListener('pointerup', drop);
  head.addEventListener('pointercancel', drop);

  document.body.append(box);
  box.showModal();
  open = close;
  return close;
}
