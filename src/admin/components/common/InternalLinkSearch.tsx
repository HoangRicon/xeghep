import { useEffect, useState } from 'react';
import { apiClient } from '@/admin/lib/api-client';
import { Input } from '@/admin/components/ui/Input';
import { slugify } from '@/admin/lib/utils';

type Option = { label: string; href: string };
const pages = [
  { label: 'Trang chủ', href: '/' }, { label: 'Giới thiệu', href: '/gioi-thieu' },
  { label: 'Liên hệ', href: '/lien-he' }, { label: 'Tin tức', href: '/tin-tuc' },
  { label: 'Tuyến liên tỉnh', href: '/tuyen-lien-tinh' },
];

async function lookup(kind: 'articles' | 'routes', query: string, signal: AbortSignal) {
  const article = kind === 'articles';
  const field = article ? 'title' : 'name';
  const status = article ? 'published' : 'active';
  const { data } = await apiClient.get<{ docs: Record<string, string>[] }>('/' + kind, {
    signal, params: { limit: 6, depth: 0, ['where[' + field + '][like]']: query,
      'where[status][equals]': status, ['select[' + field + ']']: true, 'select[slug]': true, 'select[status]': true },
  });
  return data.docs.filter(doc => doc.status === status && doc[field] && /^[a-z0-9-]+$/.test(doc.slug))
    .map(doc => ({ label: doc[field], href: (article ? '/tin-tuc/' : '/tuyen-lien-tinh/') + doc.slug }));
}

export function InternalLinkSearch({ choose }: { choose: (item: Option) => void }) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Option[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) { setItems([]); setMessage(''); return; }
    const controller = new AbortController();
    setItems([]);
    setMessage('Đang tìm…');
    const timer = setTimeout(async () => {
      const results = await Promise.allSettled([lookup('articles', text, controller.signal), lookup('routes', text, controller.signal)]);
      if (controller.signal.aborted) return;
      const found = pages.filter(page => slugify(page.label).includes(slugify(text)))
        .concat(results.flatMap(result => result.status === 'fulfilled' ? result.value : []));
      setItems(found);
      setMessage(results.some(result => result.status === 'rejected') ? 'Chưa tải được đủ kết quả. Anh có thể dán đường dẫn ở trên.'
        : found.length ? '' : 'Không tìm thấy kết quả phù hợp.');
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  return <div>
    <Input label="Tìm liên kết nội bộ" id="internal-link-search" value={query} autoComplete="off"
      placeholder="Nhập tên bài viết, tuyến xe hoặc trang…" onChange={event => setQuery(event.target.value)}
      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
    {message && <p role="status" className="mt-1 text-xs text-slate-600">{message}</p>}
    {items.length > 0 && <div className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-slate-200">
      {items.map(item => <button key={item.href} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-blue-50"
        onClick={() => { choose(item); setQuery(''); }}>
        {item.label}<span className="block truncate text-xs text-slate-500">{item.href}</span>
      </button>)}
    </div>}
  </div>;
}
