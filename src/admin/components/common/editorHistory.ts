// Thay trực tiếp figure/table không được đưa vào lịch sử của contentEditable.
// Lưu chung thay đổi DOM và thao tác gõ để hoàn tác đúng thứ tự.
type Entry = { html: string; path: number[]; offset: number };
export class EditorHistory {
  private entries: Entry[] = [];
  private index = -1;
  private typedAt = 0;

  reset(editor: HTMLElement) {
    this.entries = [];
    this.index = -1;
    this.record(editor);
  }

  record(editor: HTMLElement, typing = false) {
    const html = editor.innerHTML;
    if (this.entries[this.index]?.html === html) return;
    const selection = window.getSelection();
    let child = selection?.focusNode;
    const path: number[] = [];
    if (child && editor.contains(child)) {
      while (child && child !== editor && child.parentNode) {
        path.unshift(Array.prototype.indexOf.call(child.parentNode.childNodes, child));
        child = child.parentNode;
      }
    }
    const entry = { html, path, offset: selection?.focusOffset ?? 0 };
    const now = Date.now();
    this.entries.splice(this.index + 1);
    if (typing && now - this.typedAt < 650 && this.index > 0) this.entries[this.index] = entry;
    else this.entries.push(entry);
    this.typedAt = typing ? now : 0;
    // Giới hạn bộ nhớ cả với bài dài hoặc HTML dán từ Word.
    while (this.entries.length > 2 && (this.entries.length > 80 ||
      this.entries.reduce((sum, item) => sum + item.html.length, 0) > 4_000_000)) this.entries.shift();
    this.index = this.entries.length - 1;
  }

  move(editor: HTMLElement, step: -1 | 1) {
    const entry = this.entries[this.index + step];
    if (!entry) return false;
    this.index += step;
    this.typedAt = 0;
    editor.innerHTML = entry.html;
    editor.focus({ preventScroll: true });
    let node: Node = editor;
    for (const index of entry.path) node = node.childNodes[index] ?? node;
    const limit = node.nodeType === Node.TEXT_NODE ? node.textContent?.length ?? 0 : node.childNodes.length;
    window.getSelection()?.collapse(node, Math.min(limit, entry.offset));
    return true;
  }
}
