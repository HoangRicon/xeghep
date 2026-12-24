import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthContext, { type AuthContextType } from '@/admin/context/AuthContext';
import { ArticleForm } from '@/admin/features/articles/ArticleForm';

function open(user: number) {
  return render(<MemoryRouter>
    <AuthContext.Provider value={{ user: { id: user } } as AuthContextType}>
      <ArticleForm />
    </AuthContext.Provider>
  </MemoryRouter>);
}

describe('Bản sao bài viết trên máy', () => {
  it('lưu khi rời trang, tách theo tài khoản, chỉ khôi phục khi được chọn', () => {
    localStorage.clear();
    const first = open(1);
    const title = () => screen.getByTestId('article-title-input') as HTMLInputElement;
    fireEvent.change(title(), { target: { value: 'Nội dung chưa lưu' } });
    fireEvent(window, new Event('pagehide'));
    first.unmount();
    const other = open(2);
    expect(screen.queryByText('Khôi phục')).toBeNull();
    other.unmount();
    const next = open(1);
    expect(title().value).toBe('');
    fireEvent.click(screen.getByText('Khôi phục'));
    expect(title().value).toBe('Nội dung chưa lưu');
    next.unmount();
    const last = open(1);
    fireEvent.click(screen.getByText('Bỏ bản sao'));
    last.unmount();
    expect(localStorage.getItem('article-backup:v1:1:new')).toBeNull();
  });
});
