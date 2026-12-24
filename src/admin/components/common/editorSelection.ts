import type { MediaDoc } from '@/admin/types/media';
import { toMediaSrc } from '@/lib/brand';

export function selectedRange(editor: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  return editor.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
}

export function restoreRange(editor: HTMLElement, saved: Range | null) {
  const range = saved?.cloneRange() ?? document.createRange();
  if (!editor.contains(range.commonAncestorContainer)) {
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  editor.focus({ preventScroll: true });
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  return range;
}

export function caretAtPoint(editor: HTMLElement, x: number, y: number) {
  const position = document.caretPositionFromPoint?.(x, y);
  const range = position ? document.createRange() : document.caretRangeFromPoint?.(x, y);
  if (position && range) range.setStart(position.offsetNode, position.offset);
  return range && editor.contains(range.startContainer) ? range : null;
}

export function linkAt(range: Range) {
  const node = range.commonAncestorContainer;
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest('a') ?? null;
}

export function normalizeLink(input: string) {
  const value = input.trim();
  if (!value || /[\s\\]/.test(value) || value.startsWith('//')) return null;
  if (/^(\/|#.+|\?.+|tel:\+?[\d().-]+$|mailto:[^@]+@[^@]+$)/i.test(value)) return value;
  const href = /^(?:[\w-]+\.)+[a-z]{2,}(?:[/:?#]|$)/i.test(value) ? 'https://' + value : value;
  if (!/^https?:\/\//i.test(href)) return null;
  try {
    const parsed = new URL(href);
    if (parsed.username || parsed.password) return null;
    return href;
  } catch {
    return null;
  }
}

// Ưu tiên lệnh của trình duyệt để người viết có thể hoàn tác bằng Ctrl+Z.
export function insertElement(range: Range, node: HTMLElement) {
  // Tách đoạn sau ảnh để WebKit và Blink không gộp chú thích vào văn bản.
  const html = ['FIGURE', 'TABLE'].includes(node.tagName) ? node.outerHTML + '<p><br></p>' : node.outerHTML;
  if (document.execCommand?.('insertHTML', false, html)) return;
  range.deleteContents();
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
}

export function applyLink(range: Range, href: string, label: string, existing: HTMLAnchorElement | null, newTab = false) {
  const original = existing?.textContent ?? range.toString();
  if (existing) range.selectNodeContents(existing);
  if (!newTab && !existing?.target && !range.collapsed && original === label) {
    if (document.execCommand?.('createLink', false, href)) return;
    if (existing) {
      existing.setAttribute('href', href);
      return;
    }
  }
  const anchor = existing ? existing.cloneNode(false) as HTMLAnchorElement : document.createElement('a');
  anchor.setAttribute('href', href);
  if (newTab) {
    anchor.target = '_blank';
    anchor.relList.add('noopener');
  } else {
    anchor.removeAttribute('target');
  }
  if (existing) range.selectNode(existing);
  if (original && original === label) {
    if (existing) anchor.innerHTML = existing.innerHTML;
    else anchor.append(range.cloneContents());
    anchor.querySelectorAll('a').forEach(link => link.replaceWith(...link.childNodes));
  } else {
    anchor.textContent = label || href;
  }
  insertElement(range, anchor);
}

export function makeFigure(media: MediaDoc) {
  const size = [media.sizes?.hero, media, media.sizes?.card].find(item => item?.url);
  const src = toMediaSrc(size?.url);
  if (!src || !/^(?:\/(?!\/)|https?:\/\/)/i.test(src)) return null;
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.setAttribute('src', src);
  image.alt = media.alt.trim();
  image.setAttribute('loading', 'lazy');
  image.setAttribute('decoding', 'async');
  if (size?.width && size.height) {
    image.width = size.width;
    image.height = size.height;
  }
  figure.append(image);
  if (media.caption?.trim()) {
    const caption = document.createElement('figcaption');
    caption.textContent = media.caption.trim();
    figure.append(caption);
  }
  return figure;
}