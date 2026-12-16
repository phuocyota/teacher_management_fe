import { useState } from 'react';
import { DataTable, rowActions } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, EmptyState, matches, PageHeader, Panel, SearchInput } from '../../components/ui';
import { useCatalog } from '../../hooks/useCatalog';
import { useDebounce } from '../../hooks/useDebounce';
import { classes } from '../../services/classes';
import { courses } from '../../services/courses';
import { lectures } from '../../services/lectures';
import { CatalogFormModal } from './CatalogFormModal';
import { LectureZipModal } from './LectureZipModal';

const codeColumn = { key: 'code', label: 'Mã' };
const nameColumn = { key: 'name', label: 'Tên' };

const definitions = {
  class: { label: 'lớp học', service: classes, columns: [codeColumn, nameColumn], search: ['code', 'name'] },
  course: { label: 'khóa học', service: courses, columns: [codeColumn, nameColumn], search: ['code', 'name'] },
  lecture: {
    label: 'bài giảng', service: lectures,
    columns: [codeColumn, { key: 'orderColumn', label: 'STT', render: (row) => row.orderColumn ?? '—' }, { key: 'title', label: 'Tên bài học' }],
    search: ['code', 'title'],
  },
};

function CatalogPanel({ kind, query, selectedId, onSelect, blocked, onEdit, onDelete, onUploadZip }) {
  const definition = definitions[kind];
  const [keyword, setKeyword] = useState('');
  const search = useDebounce(keyword, 300);
  return <Panel title={definition.label[0].toUpperCase() + definition.label.slice(1)} actions={<div className="toolbar-actions">
    <button type="button" disabled={blocked} onClick={query.reload}>Làm mới</button>
    <button type="button" className="primary" disabled={blocked} onClick={() => onEdit(kind)}>Thêm</button>
  </div>}>
    <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label={`Tìm ${definition.label}`} /></div>
    {blocked ? <EmptyState>{blocked}</EmptyState> : <AsyncContent query={query}>{(rows) => (
      <DataTable rows={rows.filter((row) => matches(row, search, definition.search))}
        selectedId={selectedId} onSelect={onSelect && ((row) => onSelect(row.id))}
        columns={[...definition.columns, rowActions([
          ['Sửa', (row) => onEdit(kind, row.id)],
          ...(onUploadZip ? [['Tải lên ZIP', onUploadZip]] : []),
          ['Xóa', (row) => onDelete(kind, row), true],
        ])]} />
    )}</AsyncContent>}
  </Panel>;
}

export function LectureAdminPage() {
  const catalog = useCatalog();
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const [zipLecture, setZipLecture] = useState(null);
  const queries = { class: catalog.classQuery, course: catalog.courseQuery, lecture: catalog.lectureQuery };

  function editItem(kind, id) {
    setEdit({ kind, id, classId: catalog.classId, courseId: catalog.courseId });
  }

  function deleteItem(kind, row) {
    setRemove({ kind, row });
  }

  return <>
    <PageHeader title="Bài giảng" />
    <div className="panels thirds">
      <CatalogPanel kind="class" query={queries.class} selectedId={catalog.classId}
        onSelect={catalog.selectClass} onEdit={editItem} onDelete={deleteItem} />
      <CatalogPanel kind="course" query={queries.course} selectedId={catalog.courseId}
        blocked={!catalog.classId && 'Chọn lớp học để xem khóa.'}
        onSelect={catalog.selectCourse} onEdit={editItem} onDelete={deleteItem} />
      <CatalogPanel kind="lecture" query={queries.lecture}
        blocked={!catalog.courseId && 'Chọn khóa học để xem bài giảng.'} onEdit={editItem} onDelete={deleteItem}
        onUploadZip={setZipLecture} />
    </div>
    {zipLecture && <LectureZipModal lecture={zipLecture} onClose={() => setZipLecture(null)}
      onSaved={() => {
        setZipLecture(null);
        queries.lecture.reload();
      }} />}
    {edit && <CatalogFormModal {...edit} definition={definitions[edit.kind]} onClose={() => setEdit(null)}
      onSaved={() => {
        queries[edit.kind].reload();
        setEdit(null);
      }} />}
    {remove && <ConfirmDialog description={`Xóa ${definitions[remove.kind].label} “${remove.row.title || remove.row.name}”?`}
      action={() => definitions[remove.kind].service.remove(remove.row.id)} onClose={() => setRemove(null)}
      onSuccess={() => {
        if (remove.kind === 'class' && catalog.classId === remove.row.id) catalog.selectClass('');
        if (remove.kind === 'course' && catalog.courseId === remove.row.id) catalog.selectCourse('');
        queries[remove.kind].reload();
        setRemove(null);
      }} />}
  </>;
}
