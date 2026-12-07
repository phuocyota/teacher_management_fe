import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, size, total, onPage, onSize }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="pagination">
    <span>{total.toLocaleString('vi-VN')} kết quả</span>
    {onSize && <select aria-label="Số dòng mỗi trang" value={size}
      onChange={(event) => onSize(Number(event.target.value))}>
      {[20, 50, 100].map((limit) => <option key={limit} value={limit}>{limit} dòng</option>)}
    </select>}
    <button type="button" aria-label="Trang trước" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button>
    <span>Trang {page}/{pages}</span>
    <button type="button" aria-label="Trang sau" disabled={page >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button>
  </div>;
}
