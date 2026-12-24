import { useState, useRef, useEffect } from 'react';
import { Code, Eye, BookOpen } from 'lucide-react';
import DOMPurify from 'dompurify';
import { EditorToolbar } from './EditorToolbar';
import { EditorHistory } from './editorHistory';
import { EditImageDialog, TableDialog } from './EditorBlocks';
import { Modal } from '@/admin/components/ui/Modal';
import { EditorMenu, LinkDialog } from './EditorActions';
import { applyLink, caretAtPoint, insertElement, linkAt, makeFigure, normalizeLink, restoreRange, selectedRange } from './editorSelection';
import { MediaPickerModal } from './MediaPickerModal';
import { injectTocIds } from '@/admin/lib/utils';
import type { MediaDoc } from '@/admin/types/media';

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  minHeight?: string;
  className?: string;
  id?: string;
}

export function RichTextEditor({
  value,
  onChange,
  label,
  placeholder = 'Nhập nội dung bài viết...',
  error,
  minHeight = '300px',
  className = '',
  id,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<'visual' | 'code'>('visual');
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [dialog, setDialog] = useState<'link' | 'image' | 'editImage' | 'table' | 'preview' | null>(null);
  const [expanded, setExpanded] = useState(false);
  const block = useRef<HTMLTableElement | HTMLImageElement | null>(null);
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState('');
  const editorRef = useRef<HTMLDivElement>(null);
  const [history] = useState(() => new EditorHistory());
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastSelection = useRef<Range | null>(null);
  const saved = useRef<Range | null>(null);
  const link = useRef<HTMLAnchorElement | null>(null);
  const codePosition = useRef(0);
  const emitted = useRef<string | null>(null);

  // Không ghi đè DOM vừa soạn khi cha trả lại HTML đã gắn ID mục lục.
  // Việc thay innerHTML sẽ làm mất vùng chọn và lịch sử hoàn tác.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || mode !== 'visual') {
      emitted.current = null;
      return;
    }
    if (value !== emitted.current) {
      editor.innerHTML = DOMPurify.sanitize(value || '', { USE_PROFILES: { html: true }, ADD_ATTR: ['target'], FORBID_TAGS: ['style', 'form', 'input', 'button'] });
      lastSelection.current = null;
      history.reset(editor);
      emitted.current = null;
    }
  }, [value, mode, history]);

  useEffect(() => {
    function remember() {
      const editor = editorRef.current;
      if (!editor) return;
      const range = selectedRange(editor);
      if (range) lastSelection.current = range;
    }
    document.addEventListener('selectionchange', remember);
    return () => document.removeEventListener('selectionchange', remember);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const escape = (event: KeyboardEvent) => {
      if (!dialog && !menu && event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded, dialog, menu]);

  function handleContentUpdate(typing = false) {
    const editor = editorRef.current;
    if (!editor) return;
    history.record(editor, typing);
    const { html } = injectTocIds(editor.innerHTML);
    emitted.current = html;
    onChange(html);
  }

  function capture(target?: EventTarget | null, explicitRange?: Range | null) {
    block.current = null;
    setMessage('');
    const editor = editorRef.current;
    if (!editor) {
      codePosition.current = textareaRef.current?.selectionEnd ?? value.length;
      return;
    }
    const range = explicitRange || selectedRange(editor) || lastSelection.current;
    saved.current = range?.cloneRange() ?? null;
    link.current = (target instanceof Element && target.closest('a')) || (range && linkAt(range));
  }

  function closeDialog() {
    setDialog(null);
    setFile(undefined);
    if (editorRef.current) restoreRange(editorRef.current, saved.current);
    else textareaRef.current?.focus({ preventScroll: true });
  }

  function openLink() {
    setMenu(null);
    setDialog('link');
  }

  function openImage(upload?: File) {
    setMenu(null);
    setFile(upload);
    setDialog('image');
  }

  function execCommand(command: string, arg?: string) {
    const editor = editorRef.current;
    if (!editor) return;
    if (command === 'undo' || command === 'redo') {
      if (history.move(editor, command === 'undo' ? -1 : 1)) {
        lastSelection.current = selectedRange(editor);
        handleContentUpdate();
      }
      return;
    }
    restoreRange(editor, selectedRange(editor) || lastSelection.current);
    document.execCommand?.(command, false, arg);
    handleContentUpdate();
  }

  function saveBlock(node: HTMLElement | null) {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, saved.current);
    const previous = block.current;
    if (previous && editor.contains(previous)) {
      const target = previous.closest('figure') && previous instanceof HTMLImageElement ? previous.closest('figure')! : previous;
      // insertHTML gộp chú thích vào đoạn kế tiếp khi thay cả khối trên WebKit.
      range.setStartAfter(target);
      range.collapse(true);
      if (node) target.replaceWith(node);
      else target.remove();
    } else if (node) {
      range.collapse(false);
      insertElement(range, node);
    }
    block.current = null;
    setDialog(null);
    setFile(undefined);
    handleContentUpdate();
  }

  function saveLink(href: string, label: string, newTab = false) {
    const editor = editorRef.current;
    if (!editor) return;
    const range = restoreRange(editor, saved.current);
    applyLink(range, href, label, link.current, newTab);
    const selection = window.getSelection();
    if (selection?.rangeCount) selection.collapseToEnd();
    setDialog(null);
    handleContentUpdate();
  }

  function unlink() {
    const editor = editorRef.current;
    const anchor = link.current;
    if (!editor || !anchor || !editor.contains(anchor)) return;
    const range = restoreRange(editor, saved.current);
    range.selectNodeContents(anchor);
    if (!document.execCommand?.('unlink', false)) anchor.replaceWith(...anchor.childNodes);
    setMenu(null);
    setDialog(null);
    handleContentUpdate();
  }

  function handleSelectMedia(media: MediaDoc) {
    const figure = makeFigure(media);
    if (!figure) {
      setMessage('Ảnh chưa có đường dẫn hợp lệ. Vui lòng chọn ảnh khác.');
      closeDialog();
      return;
    }
    if (editorRef.current) return saveBlock(figure);
    if (textareaRef.current) {
      const pos = codePosition.current;
      const before = value.slice(0, pos) + figure.outerHTML;
      const { html } = injectTocIds(before + value.slice(pos));
      onChange(html);
      const offset = injectTocIds(before).html.length;
      requestAnimationFrame(() => textareaRef.current?.setSelectionRange(offset, offset));
    }
    setDialog(null);
    setFile(undefined);
  }

  function onContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    if (event.shiftKey || (event.nativeEvent as PointerEvent).pointerType === 'touch') return;
    event.preventDefault();
    const { clientX: x, clientY: y } = event;
    const current = selectedRange(event.currentTarget);
    const point = x || y ? caretAtPoint(event.currentTarget, x, y) : null;
    const keep = current && !current.collapsed && (!point || current.isPointInRange(point.startContainer, point.startOffset));
    capture(event.target, keep ? current : point);
    const box = saved.current?.getBoundingClientRect?.();
    setMenu({ x: x || box?.left || 8, y: y || box?.bottom || 8 });
  }

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const image = Array.from(event.clipboardData.files || []).find(item => item.type.startsWith('image/'));
    if (image) {
      event.preventDefault();
      capture();
      openImage(image);
      return;
    }
    const href = normalizeLink(event.clipboardData.getData('text/plain'));
    const selection = selectedRange(event.currentTarget);
    if (!href || !selection?.toString().trim()) return;
    event.preventDefault();
    capture();
    saveLink(href, link.current?.textContent ?? selection.toString());
  }

  const words = value.replace(/<[^>]*>|&nbsp;/gi, ' ').trim().match(/\S+/g)?.length ?? 0;
  const outline = injectTocIds(value).toc;
  return (
    <div className={expanded ? 'fixed inset-0 z-40 overflow-y-auto bg-white p-3 sm:p-6 space-y-2' : `space-y-1.5 ${className}`}>
      {/* Label & Chuyển đổi chế độ */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {label && (
          <label htmlFor={id} className="block text-xs font-semibold text-slate-700">
            {label}
          </label>
        )}

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
          <button type="button" onClick={() => { capture(); setDialog('preview'); }}
            className="flex items-center gap-1 rounded px-2 py-1 font-medium text-slate-700 hover:bg-white">
            <BookOpen size={14} />Xem trước
          </button>
          <button
            type="button"
            onClick={() => setMode('visual')}
            className={`px-2.5 py-1 rounded font-medium transition cursor-pointer flex items-center gap-1 ${
              mode === 'visual'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            data-testid="mode-visual-btn"
          >
            <Eye className="w-3.5 h-3.5" />
            Trực quan
          </button>
          <button
            type="button"
            onClick={() => setMode('code')}
            className={`px-2.5 py-1 rounded font-medium transition cursor-pointer flex items-center gap-1 ${
              mode === 'code'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            data-testid="mode-code-btn"
          >
            <Code className="w-3.5 h-3.5" />
            Mã HTML
          </button>
        </div>
      </div>

      {/* Editor Box */}
      <div
        className={`rounded-2xl border bg-white transition ${
          error ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-slate-200 focus-within:border-blue-500'
        }`}
      >
        <EditorToolbar code={mode === 'code'} expanded={expanded} expand={() => setExpanded(!expanded)}
          run={execCommand} insert={kind => {
            capture();
            if (kind === 'table') {
              const node = saved.current?.startContainer;
              const element = node instanceof Element ? node : node?.parentElement;
              const table = element?.closest('table');
              if (table && editorRef.current?.contains(table)) block.current = table;
            }
            setDialog(kind);
          }} />
        {mode === 'visual' ? (
          <div
            id={id}
            ref={editorRef}
            contentEditable
            onInput={event => handleContentUpdate((event.nativeEvent as InputEvent).inputType === 'insertText')}
            role="textbox"
            aria-multiline="true"
            aria-label={label || 'Nội dung soạn thảo'}
            onContextMenu={onContextMenu}
            onPaste={onPaste}
            onKeyDown={event => {
              if (event.metaKey || event.ctrlKey) event.stopPropagation();
              if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(event.key.toLowerCase())) {
                event.preventDefault();
                execCommand(event.shiftKey || event.key.toLowerCase() === 'y' ? 'redo' : 'undo');
                return;
              }
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                capture();
                openLink();
              }
            }}
            onClick={event => {
              if (event.target instanceof HTMLImageElement) {
                event.preventDefault();
                capture();
                block.current = event.target;
                setDialog('editImage');
              } else if (event.target instanceof Element && event.target.closest('a')) {
                event.preventDefault();
                if (event.detail <= 1) {
                  capture(event.target);
                  openLink();
                }
              }
            }}
            onDrop={event => {
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              capture(null, caretAtPoint(event.currentTarget, event.clientX, event.clientY));
              openImage(event.dataTransfer.files[0]);
            }}
            onDragOver={event => {
              if (event.dataTransfer.types.includes('Files')) event.preventDefault();
            }}
            className="article-editor max-h-[60vh] overflow-y-auto p-4 text-slate-800 text-base leading-7 focus:outline-none max-w-none space-y-3"
            style={expanded ? { height: 'calc(100dvh - 235px)', minHeight: '240px', maxHeight: 'none' } : { minHeight }}
            data-placeholder={placeholder}
            data-testid="rich-editor-visual"
          />
        ) : (
          <textarea
            id={id}
            ref={textareaRef}
            value={value || ''}
            onChange={(e) => {
              const { html } = injectTocIds(e.target.value);
              onChange(html);
            }}
            placeholder="Nhập mã nguồn HTML..."
            className="w-full p-4 bg-slate-50 text-slate-900 font-mono text-xs focus:outline-none resize-y border-none"
            style={expanded ? { height: 'calc(100dvh - 235px)', minHeight: '240px', maxHeight: 'none' } : { minHeight }}
            data-testid="rich-editor-code"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-1 text-xs text-slate-600">
        <span>{words} từ · {Math.ceil(words / 220)} phút đọc · {value.match(/<img\b/gi)?.length ?? 0} ảnh · {value.match(/<a\s/gi)?.length ?? 0} liên kết</span>
        {outline.length > 0 && mode === 'visual' && <select aria-label="Đi tới đề mục" value="" className="max-w-full truncate rounded-md border border-slate-200 p-1 sm:max-w-72"
          onChange={event => {
            const heading = editorRef.current?.querySelectorAll('h2')[Number(event.target.value)];
            if (!heading || !editorRef.current) return;
            const range = document.createRange();
            range.selectNodeContents(heading);
            range.collapse(true);
            restoreRange(editorRef.current, range);
            heading.scrollIntoView({ block: 'center' });
          }}>
          <option disabled value="">Mục lục ({outline.length})</option>
          {outline.map((heading, index) => <option key={heading.id} value={index}>{heading.text}</option>)}
        </select>}
      </div>
      {dialog === 'preview' && <Modal isOpen title="Xem trước nội dung" size="2xl" onClose={closeDialog}>
        <iframe title="Nội dung bài viết" className="h-[65vh] w-full" sandbox=""
          srcDoc={'<meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; img-src https: http:"><style>body{font:16px/1.7 system-ui;color:#1e293b;overflow-wrap:anywhere}img{max-width:100%;height:auto;display:block;margin:auto}figure{margin:1em 0}figcaption{text-align:center;color:#475569}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd5e1;padding:.5em}th{background:#eff6ff}a{pointer-events:none;color:#1d4ed8}</style>' +
            DOMPurify.sanitize(value, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'button'] })} />
      </Modal>}
      {dialog === 'table' && <TableDialog close={closeDialog} save={saveBlock}
        table={block.current as HTMLTableElement | null} />}
      {dialog === 'editImage' && block.current && <EditImageDialog image={block.current as HTMLImageElement}
        close={closeDialog} save={saveBlock} replace={() => openImage()} />}
      {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      {menu && <EditorMenu {...menu} link={link.current} onLink={openLink}
        onImage={() => openImage()} onUnlink={unlink}
        onClose={() => setMenu(null)} />}
      {dialog === 'link' && (
        <LinkDialog link={link.current} selectedText={saved.current?.toString() ?? ''}
          onSave={saveLink} onClose={closeDialog} onUnlink={unlink} />
      )}
      {dialog === 'image' && (
        <MediaPickerModal isOpen forEditor initialFile={file}
          onClose={closeDialog} onSelect={handleSelectMedia} title="Chèn ảnh vào bài viết" />
      )}
    </div>
  );
}

export default RichTextEditor;
