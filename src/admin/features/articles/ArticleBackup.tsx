import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import AuthContext from '@/admin/context/AuthContext';
import { Button } from '@/admin/components/ui/Button';
import type { FormState } from './ArticleForm';

interface Copy { form: FormState; time: number }
interface Props {
  id: string;
  form: FormState;
  restore: (form: FormState) => void;
  clearRef: React.MutableRefObject<() => void>;
}

export function ArticleBackup({ id, ...props }: Props) {
  const user = useContext(AuthContext)?.user;
  if (!user) return null;
  const storageKey = `article-backup:v1:${user.id}:${id}`;
  return <LocalCopy key={storageKey} storageKey={storageKey} {...props} />;
}

function LocalCopy({ storageKey, form, restore, clearRef }: Omit<Props, 'id'> & { storageKey: string }) {
  const original = useRef(form);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Copy | null>(() => {
    try {
      const copy = JSON.parse(localStorage.getItem(storageKey) || 'null') as Copy | null;
      if (copy && Number.isFinite(copy.time) && copy.form?.seo && typeof copy.form.title === 'string' &&
        typeof copy.form.content === 'string' && JSON.stringify(copy.form) !== JSON.stringify(form)) return copy;
    } catch { /* Safari có thể chặn bộ nhớ trên máy. */ }
    return null;
  });
  const latest = useRef<Copy | null>(null);
  const saved = useRef(false);

  const flush = useCallback(() => {
      if (!latest.current || saved.current) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify(latest.current));
        latest.current = null;
        setMessage('Đã sao lưu trên máy này. Bài chưa được cập nhật trên máy chủ.');
      } catch {
        setMessage('Không thể sao lưu trên máy này. Hãy bấm Lưu bản nháp.');
      }
  }, [storageKey]);

  useEffect(() => {
    clearRef.current = () => {
      saved.current = true;
      latest.current = null;
      try { localStorage.removeItem(storageKey); } catch { /* Bài đã được lưu lên máy chủ. */ }
    };
    const hidden = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      flush();
    };
  }, [storageKey, clearRef, flush]);

  useEffect(() => {
    if (pending || form === original.current) return;
    latest.current = { form, time: Date.now() };
    setMessage('Đang sao lưu trên máy này…');
    const timer = setTimeout(flush, 700);
    return () => clearTimeout(timer);
  }, [form, pending, flush]);

  if (!pending) return message ? <p role="status" className="text-xs text-slate-600">{message}</p> : null;
  return <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
    <div className="min-w-0 flex-1">
      <p className="font-semibold break-words">{pending.form.title || 'Bài chưa có tiêu đề'}</p>
      <p>Bản trên máy lúc {new Date(pending.time).toLocaleString('vi-VN')}. Khôi phục sẽ thay nội dung đang soạn.</p>
    </div>
    <Button size="sm" variant="outline" onClick={() => {
      try { localStorage.removeItem(storageKey); } catch { setMessage('Không thể xóa bản sao trên máy.'); }
      setPending(null);
    }}>Bỏ bản sao</Button>
    <Button size="sm" onClick={() => { restore(pending.form); setPending(null); }}>Khôi phục</Button>
  </div>;
}