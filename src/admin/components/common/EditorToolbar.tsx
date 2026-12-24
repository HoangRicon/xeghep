import {
  Undo2, Redo2, Bold, Italic, Underline, Strikethrough, Superscript, Subscript,
  Heading2, Heading3, Heading4, Pilcrow, List, ListOrdered, Quote, Minus,
  Link, Image, Table2, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  IndentIncrease, IndentDecrease, Highlighter, RemoveFormatting, Maximize2,
  Minimize2, Baseline, type LucideIcon,
} from 'lucide-react';

type Action = [string, LucideIcon, string, string?, string?];
const groups: Action[][] = [
  [['undo', Undo2, 'Hoàn tác (Ctrl+Z)'], ['redo', Redo2, 'Làm lại (Ctrl+Y)']],
  [['p', Pilcrow, 'Đoạn văn', 'formatBlock', '<p>'], ['h2', Heading2, 'Tiêu đề 2 • Mục lục', 'formatBlock', '<h2>'],
    ['h3', Heading3, 'Tiêu đề 3', 'formatBlock', '<h3>'], ['h4', Heading4, 'Tiêu đề 4', 'formatBlock', '<h4>']],
  [['bold', Bold, 'In đậm (Ctrl+B)'], ['italic', Italic, 'In nghiêng (Ctrl+I)'], ['underline', Underline, 'Gạch chân (Ctrl+U)'],
    ['strikeThrough', Strikethrough, 'Gạch ngang'], ['superscript', Superscript, 'Chỉ số trên'], ['subscript', Subscript, 'Chỉ số dưới']],
  [['ul', List, 'Danh sách gạch đầu dòng', 'insertUnorderedList'], ['ol', ListOrdered, 'Danh sách đánh số', 'insertOrderedList'],
    ['outdent', IndentDecrease, 'Giảm thụt lề'], ['indent', IndentIncrease, 'Tăng thụt lề']],
  [['justifyLeft', AlignLeft, 'Căn trái'], ['justifyCenter', AlignCenter, 'Căn giữa'],
    ['justifyRight', AlignRight, 'Căn phải'], ['justifyFull', AlignJustify, 'Căn đều']],
  [['quote', Quote, 'Trích dẫn', 'formatBlock', '<blockquote>'], ['insertHorizontalRule', Minus, 'Đường phân cách'],
    ['hiliteColor', Highlighter, 'Tô sáng', 'hiliteColor', '#fef08a'], ['removeFormat', RemoveFormatting, 'Xóa định dạng']],
];

interface Props {
  code: boolean;
  expanded: boolean;
  expand: () => void;
  run: (command: string, value?: string) => void;
  insert: (kind: 'image' | 'link' | 'table') => void;
}

export function EditorToolbar({ code, expanded, expand, run, insert }: Props) {
  const toggle = expanded ? 'Thu nhỏ (Esc)' : 'Soạn toàn màn hình';
  const Expand = expanded ? Minimize2 : Maximize2;
  return (
    <div role="group" aria-label="Định dạng nội dung"
      onMouseDown={event => { if (!(event.target instanceof HTMLInputElement)) event.preventDefault(); }}
      className="flex flex-wrap items-center gap-1 rounded-t-2xl p-2 bg-slate-50 border-b border-slate-200 text-slate-700">
      <div className="flex flex-wrap items-center gap-1">
        {([['link', Link, 'Chèn liên kết'], ['image', Image, 'Chèn ảnh'], ['table', Table2, 'Chèn bảng']] as const)
          .map(([kind, Icon, label]) => (
            <button type="button" key={kind} disabled={code && kind !== 'image'} onClick={() => insert(kind)}
              data-testid={`toolbar-${kind}-btn`} title={kind === 'link' ? 'Chèn hoặc sửa liên kết (Ctrl+K)' : label}
              aria-keyshortcuts={kind === 'link' ? 'Control+k Meta+k' : undefined}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-40">
              <Icon size={16} />{label}
            </button>
          ))}
      </div>
      {!code && groups.map(group => (
        <div key={group[0][0]} className="flex items-center border-l border-slate-200 pl-1">
          {group.map(([id, Icon, label, command, value]) => (
            <button type="button" key={id} title={label} aria-label={label} data-testid={`toolbar-${id}-btn`}
              className="rounded-md p-2 hover:bg-slate-200 focus-visible:ring-2" onClick={() => run(command ?? id, value)}>
              <Icon size={16} />
            </button>
          ))}
        </div>
      ))}
      {!code && <label title="Màu chữ" className="relative rounded-md p-2 hover:bg-slate-200 focus-within:ring-2">
        <Baseline size={16} />
        <input type="color" aria-label="Màu chữ" defaultValue="#1d4ed8" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={event => run('foreColor', event.target.value)} />
      </label>}
      <button type="button" title={toggle} aria-label={toggle} aria-pressed={expanded} onClick={expand}
        className="ml-auto rounded-md p-2 hover:bg-slate-200"><Expand size={16} /></button>
    </div>
  );
}
