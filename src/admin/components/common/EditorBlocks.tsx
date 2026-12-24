import { useState } from 'react';
import { Button } from '@/admin/components/ui/Button';
import { Input } from '@/admin/components/ui/Input';
import { Modal } from '@/admin/components/ui/Modal';

interface BlockProps {
  close: () => void;
  save: (node: HTMLElement | null) => void;
}

export function TableDialog({ close, save, table }: BlockProps & { table: HTMLTableElement | null }) {
  const [rows, setRows] = useState(String(table?.rows.length ?? 4));
  const [cols, setCols] = useState(String(table?.rows[0]?.cells.length ?? 3));
  const [header, setHeader] = useState(!table || !!table.rows[0]?.querySelector('th'));
  const complex = table && (table.querySelector('[rowspan],[colspan],tfoot,table') ||
    Array.from(table.rows).some(row => row.cells.length !== table.rows[0].cells.length));
  const shrink = table && (+rows < table.rows.length || +cols < (table.rows[0]?.cells.length ?? 0));
  const [confirmed, setConfirmed] = useState(false);
  const title = table ? 'Sửa bảng' : 'Chèn bảng';
  return <Modal isOpen title={title} onClose={close}>
    {complex ? <p>Bảng có ô gộp hoặc cấu trúc phức tạp. Hãy chỉnh kích thước trong chế độ Mã HTML để giữ nguyên bố cục.</p> :
      <form className="space-y-4" onSubmit={event => {
        event.preventDefault();
        event.stopPropagation();
        if (shrink && !confirmed) return;
        const next = table ? table.cloneNode(true) as HTMLTableElement : document.createElement('table');
        while (next.rows.length > +rows) next.deleteRow(-1);
        const body = next.tBodies[0] || next.createTBody();
        while (next.rows.length < +rows) body.insertRow();
        Array.from(next.rows).forEach((row, index) => {
          while (row.cells.length > +cols) row.deleteCell(-1);
          while (row.cells.length < +cols) row.insertCell().append(document.createElement('br'));
          if (index !== 0) return;
          const tag = header ? 'th' : 'td';
          for (const cell of Array.from(row.cells)) {
            if (cell.localName === tag) continue;
            const nextCell = document.createElement(tag);
            for (const attr of Array.from(cell.attributes)) nextCell.setAttribute(attr.name, attr.value);
            nextCell.append(...cell.childNodes);
            cell.replaceWith(nextCell);
          }
          if (header) next.createTHead().append(row);
          else if (row.parentElement === next.tHead) { body.prepend(row); next.deleteTHead(); }
        });
        save(next);
      }}>
        <div className="grid grid-cols-2 gap-3">
          <Input id="table-rows" type="number" label="Số hàng" required min={1} max={Math.max(100, table?.rows.length ?? 0)}
            value={rows} onChange={event => { setRows(event.target.value); setConfirmed(false); }} />
          <Input id="table-columns" type="number" label="Số cột" required min={1} max={Math.max(20, table?.rows[0]?.cells.length ?? 0)}
            value={cols} onChange={event => { setCols(event.target.value); setConfirmed(false); }} />
        </div>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={header} onChange={event => setHeader(event.target.checked)} />Dùng hàng đầu làm tiêu đề</label>
        {shrink && <label className="flex gap-2 text-sm text-red-700"><input type="checkbox" required checked={confirmed}
          onChange={event => setConfirmed(event.target.checked)} />Đồng ý xóa các ô thừa ở cuối bảng và nội dung trong đó</label>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>Hủy</Button>
          <Button type="submit" data-testid="save-table">{table ? 'Cập nhật bảng' : title}</Button>
        </div>
      </form>}
  </Modal>;
}

export function EditImageDialog({ image, close, save, replace }: BlockProps & { image: HTMLImageElement; replace: () => void }) {
  const figure = image.closest('figure');
  const [alt, setAlt] = useState(image.alt);
  const [caption, setCaption] = useState(figure?.querySelector('figcaption')?.textContent ?? '');
  const [width, setWidth] = useState(image.style.width);
  return <Modal isOpen title="Sửa ảnh trong bài" onClose={close}>
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      event.stopPropagation();
      const block = (figure?.cloneNode(true) as HTMLElement | undefined) ?? document.createElement('figure');
      if (!figure) block.append(image.cloneNode(true));
      const photo = block.querySelector('img')!;
      photo.alt = alt.trim();
      if (width !== image.style.width) photo.style.width = width;
      const current = block.querySelector('figcaption');
      if (caption !== (current?.textContent ?? '')) {
        if (caption.trim()) {
          const node = current ?? document.createElement('figcaption');
          node.textContent = caption.trim();
          if (!current) block.append(node);
        } else current?.remove();
      }
      save(block);
    }}>
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.src} alt="" width={96} height={64} className="h-16 w-24 rounded-lg object-contain bg-slate-50" />
        <Button variant="outline" onClick={replace}>Thay ảnh</Button>
      </div>
      <Input id="edit-image-alt" label="Mô tả ảnh (Alt)" value={alt} onChange={event => setAlt(event.target.value)} />
      <Input id="edit-image-caption" label="Chú thích dưới ảnh" value={caption} onChange={event => setCaption(event.target.value)} />
      <label className="block text-sm font-medium">Độ rộng hiển thị
        <select className="mt-1 block w-full rounded-lg border border-slate-300 p-2" value={width} onChange={event => setWidth(event.target.value)}>
          <option value="">Theo ảnh gốc</option>
          {Array.from(new Set(['25%', '50%', '75%', '100%', image.style.width])).filter(Boolean).map(size =>
            <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" className="mr-auto text-red-700" onClick={() => save(null)}>Xóa ảnh</Button>
        <Button variant="secondary" onClick={close}>Hủy</Button>
        <Button type="submit">Cập nhật ảnh</Button>
      </div>
    </form>
  </Modal>;
}
