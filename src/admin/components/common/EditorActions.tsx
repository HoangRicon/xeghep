import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Link as LinkIcon, Unlink } from 'lucide-react';
import { Button } from '@/admin/components/ui/Button';
import { Input } from '@/admin/components/ui/Input';
import { Modal } from '@/admin/components/ui/Modal';
import { InternalLinkSearch } from './InternalLinkSearch';
import { normalizeLink } from './editorSelection';

interface EditorActions {
  link: HTMLAnchorElement | null;
  onClose: () => void;
  onUnlink: () => void;
}

export function LinkDialog({ link, selectedText, onClose, onUnlink, onSave }: EditorActions & {
  selectedText: string;
  onSave: (url: string, label: string, newTab: boolean) => void;
}) {
  const [newTab, setNewTab] = useState(link?.target === '_blank');
  const [url, setUrl] = useState(link?.getAttribute('href') ?? '');
  const [label, setLabel] = useState(link?.textContent ?? selectedText);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const title = link ? 'Sửa liên kết' : 'Chèn liên kết';
  return (
    <Modal isOpen title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={event => {
        event.preventDefault();
        event.stopPropagation();
        const href = normalizeLink(url);
        if (!href) {
          setError('Nhập địa chỉ hợp lệ, ví dụ https://zalo.me hoặc /lien-he.');
          input.current?.focus();
          return;
        }
        onSave(href, label.trim() ? label : href, newTab);
      }}>
        <Input label="Đường dẫn" id="editor-link-url" type="text" inputMode="url" autoFocus
          autoComplete="off" ref={input} value={url} data-testid="link-url-input"
          placeholder="https://… hoặc /tuyen-lien-tinh" error={error}
          onChange={event => { setUrl(event.target.value); setError(''); }} />
        <Input label="Chữ hiển thị" id="editor-link-label" value={label}
          placeholder="Để trống để dùng đường dẫn" onChange={event => setLabel(event.target.value)} />
        <InternalLinkSearch choose={item => {
          setUrl(item.href);
          if (!label.trim()) setLabel(item.label);
          setError('');
        }} />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={newTab} onChange={event => setNewTab(event.target.checked)} />Mở trong thẻ mới
        </label>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {link && (
            <Button variant="ghost" size="sm" className="mr-auto text-red-700" onClick={onUnlink}>
              <Unlink className="mr-1.5 size-4" />Gỡ liên kết
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" data-testid="confirm-link-btn">{link ? 'Lưu thay đổi' : title}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function EditorMenu({ x, y, link, onClose, onUnlink, onLink, onImage }: EditorActions & {
  x: number;
  y: number;
  onLink: () => void;
  onImage: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [onClose]);

  const itemClass = 'flex items-center w-full gap-2.5 rounded-md px-3 py-2.5 text-left hover:bg-blue-50 hover:text-blue-700 focus:bg-blue-50 focus:text-blue-700 focus:outline-none';
  return createPortal(
    <div ref={menu} role="menu" aria-label="Thao tác trong bài viết"
      className="fixed z-[60] w-56 max-w-[95vw] rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-lg"
      style={{ left: Math.max(4, Math.min(x, window.innerWidth - 232)),
        top: Math.max(4, Math.min(y, window.innerHeight - (link ? 144 : 104))) }}
      onMouseDown={event => event.preventDefault()}
      onKeyDown={event => {
        if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll('button'));
        const next = items.indexOf(document.activeElement as HTMLButtonElement) + (event.key === 'ArrowDown' ? 1 : -1);
        items[(next + items.length) % items.length]?.focus();
      }}
    >
      <button type="button" role="menuitem" autoFocus className={itemClass} onClick={onLink}>
        <LinkIcon size={16} />{link ? 'Sửa liên kết' : 'Chèn liên kết'}
        <kbd className="ml-auto font-sans text-xs text-slate-500">Ctrl+K</kbd>
      </button>
      {link && <button type="button" role="menuitem" className={itemClass} onClick={onUnlink}>
        <Unlink size={16} />Gỡ liên kết
      </button>}
      <button type="button" role="menuitem" className={itemClass} onClick={onImage}>
        <ImageIcon size={16} />Chèn ảnh
      </button>
    </div>, document.body
  );
}