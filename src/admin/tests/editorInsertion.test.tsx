import { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RichTextEditor } from '@/admin/components/common/RichTextEditor';
import { apiClient } from '@/admin/lib/api-client';
import { processArticleContent } from '@/lib/seo/toc';

vi.mock('@/admin/lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
  getApiErrorMessage: () => 'Không thể tải ảnh',
}));

const photo = {
  id: 8, filename: 'xe.webp', url: '/media/xe.webp', alt: 'Ảnh xe',
  sizes: { hero: { url: 'http://localhost:3001/media/xe-hero.webp', width: 1280, height: 720 } },
};
const initial = '<p>Đi <strong>Hải Phòng</strong> hôm nay</p><p>Đặt xe</p>';
function Form() {
  const [value, setValue] = useState(initial);
  return <><RichTextEditor value={value} onChange={setValue} /><output>{value}</output></>;
}
const id = (name: string) => screen.getByTestId(name);
const editor = () => id('rich-editor-visual');
function select(node: Node, start: number, end = start) {
  editor().focus();
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}
function selectPlace() {
  select(editor().querySelector('strong')!.firstChild!, 0, 9);
}
const fill = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });

describe('Chèn trực tiếp vào nội dung đang soạn', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { docs: [photo] } });
    render(<Form />);
  });
  afterEach(() => {
    window.getSelection()?.removeAllRanges();
    vi.restoreAllMocks();
  });

  it('giữ vùng chọn khi nhấp chuột phải, đổi URL rồi gỡ liên kết mà vẫn giữ chữ đậm', () => {
    selectPlace();
    fireEvent.contextMenu(editor().querySelector('strong')!);
    fireEvent.click(screen.getByRole('menuitem', { name: /Chèn liên kết/ }));
    window.getSelection()?.removeAllRanges();
    fill(id('link-url-input'), '/lien-he');
    fireEvent.click(id('confirm-link-btn'));
    expect(editor().querySelector('strong a')?.textContent).toBe('Hải Phòng');
    expect(editor().querySelector('a')?.getAttribute('href')).toBe('/lien-he');
    fireEvent.click(editor().querySelector('a')!);
    fill(id('link-url-input'), 'zalo.me/123');
    fireEvent.click(id('confirm-link-btn'));
    expect(editor().querySelectorAll('a')).toHaveLength(1);
    expect(editor().querySelector('a')?.getAttribute('href')).toBe('https://zalo.me/123');
    fireEvent.contextMenu(editor().querySelector('a')!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Gỡ liên kết' }));
    expect(editor().innerHTML).toBe(initial);
  });

  it('Ctrl+K và Cmd+K chặn URL nguy hiểm, hủy giữ lại vùng chọn', () => {
    for (const key of ['ctrlKey', 'metaKey']) {
      selectPlace();
      fireEvent.keyDown(editor(), { key: 'k', [key]: true });
      fill(id('link-url-input'), 'javascript:alert(1)');
      fireEvent.click(id('confirm-link-btn'));
      expect(screen.getByText(/Nhập địa chỉ hợp lệ/)).toBeDefined();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(window.getSelection()?.toString()).toBe('Hải Phòng');
      expect(editor().innerHTML).toBe(initial);
    }
  });

  it('dán URL lên chữ bôi đen giữ nguyên phần văn bản trước và sau', () => {
    selectPlace();
    fireEvent.paste(editor(), { clipboardData: { getData: () => 'https://example.com/dat-xe' } });
    expect(editor().textContent).toBe('Đi Hải Phòng hôm nayĐặt xe');
    expect(editor().querySelector('a')?.textContent).toBe('Hải Phòng');
  });

  it('chèn ảnh đã chọn giữa hai đoạn, không ghi đè mô tả thư viện, giữ chú thích an toàn khi lưu', async () => {
    select(editor(), 1);
    fireEvent.click(id('toolbar-image-btn'));
    fireEvent.click(await screen.findByTestId('picker-item-8'));
    window.getSelection()?.removeAllRanges();
    fill(screen.getByLabelText(/Mô tả ảnh/), 'Xe "7 chỗ"');
    fill(screen.getByLabelText(/Chú thích dưới ảnh/), 'Xe <mới> & sạch');
    fireEvent.click(id('picker-confirm-select-btn'));
    expect(editor().children[1].tagName).toBe('FIGURE');
    expect(photo.alt).toBe('Ảnh xe');
    const { contentHtml } = processArticleContent(screen.getByRole('status').textContent);
    expect(contentHtml).toContain('src="/media/xe-hero.webp"');
    expect(contentHtml).toContain('alt="Xe &quot;7 chỗ&quot;"');
    expect(contentHtml).toContain('width="1280" height="720"');
    expect(contentHtml).toContain('loading="lazy"');
    expect(contentHtml).toContain('<figcaption>Xe &lt;mới&gt; &amp; sạch</figcaption>');
    expect(contentHtml).toContain('</figure><p>Đặt xe</p>');
  });

  it('tìm tuyến đã mở, giữ chữ bôi đen và thuộc tính mở thẻ mới khi lưu', async () => {
    vi.mocked(apiClient.get).mockImplementation(async path => ({ data: { docs: path === '/routes' ? [
      { name: 'Hải Phòng đi Hà Nội', status: 'active', slug: 'hai-phong-ha-noi' },
      { name: 'Hải Phòng nháp', status: 'draft', slug: 'nhap' },
    ] : [] } }));
    selectPlace();
    fireEvent.click(id('toolbar-link-btn'));
    fill(screen.getByLabelText('Tìm liên kết nội bộ'), 'Hải Phòng');
    fireEvent.click(await screen.findByText('Hải Phòng đi Hà Nội'));
    expect(screen.queryByText('Hải Phòng nháp')).toBeNull();
    fireEvent.click(screen.getByLabelText('Mở trong thẻ mới'));
    fireEvent.click(id('confirm-link-btn'));
    const html = processArticleContent(editor().innerHTML).contentHtml;
    expect(html).toContain('href="/tuyen-lien-tinh/hai-phong-ha-noi"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener"');
    expect(html).toContain('>Hải Phòng</a>');
  });

  it('sửa chú thích ảnh, hoàn tác rồi làm lại không làm mất đoạn sau ảnh', async () => {
    select(editor(), 1);
    fireEvent.click(id('toolbar-image-btn'));
    fireEvent.click(await screen.findByTestId('picker-item-8'));
    fireEvent.click(id('picker-confirm-select-btn'));
    fireEvent.click(editor().querySelector('img')!);
    fill(screen.getByLabelText('Chú thích dưới ảnh'), 'Đón khách');
    fireEvent.click(screen.getByText('Cập nhật ảnh'));
    expect(editor().querySelector('figcaption')?.textContent).toBe('Đón khách');
    fireEvent.click(id('toolbar-undo-btn'));
    expect(editor().querySelector('figcaption')).toBeNull();
    fireEvent.keyDown(editor(), { key: 'z', metaKey: true, shiftKey: true });
    expect(editor().querySelector('figcaption')?.textContent).toBe('Đón khách');
    expect(editor().lastElementChild?.textContent).toBe('Đặt xe');
  });

  it('tạo và đổi số hàng trong bảng, giữ nội dung và hàng tiêu đề', () => {
    select(editor(), 1);
    fireEvent.click(id('toolbar-table-btn'));
    fireEvent.click(id('save-table'));
    const cell = editor().querySelector('th')!;
    cell.textContent = 'Giá vé';
    select(cell.firstChild!, 1);
    fireEvent.click(id('toolbar-table-btn'));
    fill(screen.getByLabelText(/Số hàng/), '6');
    fireEvent.click(id('save-table'));
    expect(editor().querySelectorAll('tr')).toHaveLength(6);
    expect(editor().querySelectorAll('th')).toHaveLength(3);
    expect(processArticleContent(editor().innerHTML).contentHtml).toContain('<th>Giá vé</th>');
  });

  it('giữ căn lề tiêu đề khi sinh mục lục và lọc mã nguy hiểm khi xem trực quan', () => {
    fireEvent.click(id('mode-code-btn'));
    fill(id('rich-editor-code'), '<h2 style="text-align:center">Lịch xe</h2><img src="/xe.png" onerror="alert(1)"><script>alert(1)</script>');
    fireEvent.click(id('mode-visual-btn'));
    expect(editor().querySelector('h2')?.style.textAlign).toBe('center');
    expect(editor().querySelector('h2')?.id).toBe('lich-xe');
    expect(editor().querySelector('script,[onerror]')).toBeNull();
  });

  it('chèn ảnh ở con trỏ trong mã HTML thay vì nối cuối bài', async () => {
    fireEvent.click(id('mode-code-btn'));
    const code = id('rich-editor-code') as HTMLTextAreaElement;
    code.setSelectionRange(0, 0);
    fireEvent.click(id('toolbar-image-btn'));
    fireEvent.click(await screen.findByTestId('picker-item-8'));
    fireEvent.click(id('picker-confirm-select-btn'));
    expect(code.value.startsWith('<figure>')).toBe(true);
    expect(code.value.endsWith(initial)).toBe(true);
  });

  it('dán tệp vào bài, tải lên và chèn ngay tại vị trí đã chọn', async () => {
    window.URL.createObjectURL = vi.fn(() => 'blob:test');
    window.URL.revokeObjectURL = vi.fn();
    vi.mocked(apiClient.post).mockResolvedValue({ data: { doc: photo } });
    select(editor(), 1);
    const file = new File(['image'], 'xe.webp', { type: 'image/webp' });
    fireEvent.paste(editor(), { clipboardData: { files: [file] } });
    expect((id('picker-alt-input') as HTMLInputElement).value).toBe('xe');
    fireEvent.click(id('picker-upload-submit-btn'));
    await screen.findByAltText('Ảnh xe');
    expect(editor().children[1].tagName).toBe('FIGURE');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
