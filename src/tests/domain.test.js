import { describe, expect, it, vi } from 'vitest';
import { buildResources, compareCourseCodes, readResourceFields } from '../features/lesson-plan/resources';
import { normalizePage, readAllPages } from '../services/pagination';

describe('phân trang', () => {
  it('phân biệt items/limit của users và data/size của nội dung', () => {
    const rows = [{ id: 1 }];
    expect(normalizePage({ items: rows, total: '51', page: '3', limit: '20' }, { rowsKey: 'items' }))
      .toEqual({ items: rows, total: 51, page: 3, size: 20 });
    expect(normalizePage({ data: rows, total: 1200, size: 1000 }, { page: 2, size: 1000 }))
      .toEqual({ data: rows, total: 1200, page: 2, size: 1000 });
    expect(normalizePage({ data: null, total: null, size: 0 })).toEqual({ data: [], total: 0, page: 1, size: 20 });
  });

  it('lấy hết các trang theo kích thước server trả về', async () => {
    const load = vi.fn(async (page) => ({ data: [page], size: 100, total: 201 }));
    await expect(readAllPages(load, 'data')).resolves.toEqual([1, 2, 3]);
    expect(load.mock.calls).toEqual([[1], [2], [3]]);
  });
});

describe('tài nguyên bài giảng', () => {
  it('giữ tài nguyên ngoài form, xóa link đã bỏ và tạo link khác rỗng', () => {
    const existing = [
      { type: 'PDF', source: 'ONLINE', url: 'old.pdf' },
      { type: 'VIDEO', source: 'OFFLINE', url: 'keep.zip' },
      { id: 'x', type: 'SCORM', source: 'EXTERNAL', url: 'other' },
    ];
    const values = { ...readResourceFields(existing), ONLINE_PDF: ' ', ONLINE_LESSON: ' new/story.html ' };
    expect(buildResources(values, existing)).toEqual([
      { type: 'SCORM', source: 'EXTERNAL', url: 'other' },
      { type: 'LESSON', source: 'ONLINE', url: 'new/story.html' },
      { type: 'VIDEO', source: 'OFFLINE', url: 'keep.zip' },
    ]);
    expect(buildResources({})).toEqual([]);
  });

  it('sắp mã tháng theo số và nhóm mã chữ theo thứ tự từ điển', () => {
    const rows = ['A', '10', '2', 'B'].map((code) => ({ code }));
    expect(rows.toSorted(compareCourseCodes).map(({ code }) => code)).toEqual(['2', '10', 'A', 'B']);
  });
});
