// A full-window look at one of a set of images; arrow keys step through the set.
import { h, icon } from './dom.js';

let dialog = null;

export const lightboxOpen = () => !!dialog?.open;

/** images: [{ src, caption, dark }] */
export function openLightbox(images, index = 0) {
  if (!images.length) return;
  dialog?.remove();
  let at = Math.max(0, Math.min(images.length - 1, index));
  const img = h('img.lightbox-img', { alt: '' });
  const caption = h('p.lightbox-caption');
  const prev = h('button.icon-button.lightbox-prev', { type: 'button', 'aria-label': 'Previous image', onclick: () => step(-1) }, icon('left'));
  const next = h('button.icon-button.lightbox-next', { type: 'button', 'aria-label': 'Next image', onclick: () => step(1) }, icon('right'));
  const close = h('button.icon-button.lightbox-close', { type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close'));
  dialog = h('dialog.lightbox', { 'aria-label': 'Image viewer' }, close, prev, h('figure.lightbox-figure', img, caption), next);

  function show() {
    const item = images[at];
    img.src = item.src;
    img.alt = item.caption || '';
    caption.textContent = images.length > 1 ? `${item.caption || ''}  ·  ${at + 1} of ${images.length}` : item.caption || '';
    dialog.dataset.dark = item.dark ? 'true' : 'false';
    prev.hidden = next.hidden = images.length < 2;
  }
  function step(by) {
    at = (at + by + images.length) % images.length;
    show();
  }

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.classList.contains('lightbox-figure')) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    dialog = null;
  });
  document.body.append(dialog);
  show();
  dialog.showModal();
}
