import { useState } from 'react';
import { DataTable, selectionColumn } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, EmptyState, Field, matches, PageHeader, Panel, SearchInput, Tabs } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useCatalog } from '../../hooks/useCatalog';
import { useDebounce } from '../../hooks/useDebounce';
import { groups } from '../../services/groups';
import { lectures } from '../../services/lectures';
import { DirectoryFilters, DirectoryTable, groupColumns, groupKeys, identityColumns, toggleId, useUserDirectory } from '../accounts/userDirectory';

const tabs = [['tai-khoan', 'Tài khoản'], ['nhom', 'Nhóm']];

function UserTargets({ selection }) {
  const directory = useUserDirectory({ delay: 300 });
  const visibleGroups = useAsync(groups.list);
  return <Panel title="Chọn tài khoản" actions={<button type="button" onClick={() => {
    directory.query.reload();
    visibleGroups.reload();
  }}>Làm mới</button>}>
    <AsyncContent query={visibleGroups}>{(rows) => <DirectoryFilters directory={directory} groups={rows} />}</AsyncContent>
    <DirectoryTable directory={directory} columns={[selection, ...identityColumns]} />
  </Panel>;
}

function GroupTargets({ selection }) {
  const query = useAsync(groups.list);
  const [keyword, setKeyword] = useState('');
  const search = useDebounce(keyword, 300);

  return <Panel title="Chọn nhóm" actions={<button type="button" onClick={query.reload}>Làm mới</button>}>
    <div className="toolbar"><SearchInput value={keyword} onChange={setKeyword} label="Tìm mã hoặc tên nhóm" /></div>
    <AsyncContent query={query}>{(rows) => <DataTable
      rows={rows.filter((row) => matches(row, search, groupKeys))} columns={[selection, ...groupColumns]} />}</AsyncContent>
  </Panel>;
}

function AssignmentForm({ toGroup }) {
  const catalog = useCatalog();
  const [targetIds, setTargetIds] = useState([]);
  const [lectureIds, setLectureIds] = useState([]);
  const [search, setSearch] = useState('');
  const [confirm, setConfirm] = useState(false);
  const keyword = useDebounce(search, 300);
  const selection = selectionColumn(targetIds, (id) => setTargetIds((ids) => toggleId(ids, id)));
  const lectureSelection = selectionColumn(lectureIds, (id) => setLectureIds((ids) => toggleId(ids, id)));
  const targetLabel = toGroup ? 'nhóm' : 'tài khoản';

  return <>
    <div className="panels halves">
      {toGroup ? <GroupTargets selection={selection} /> : <UserTargets selection={selection} />}
      <Panel title="Chọn bài giảng">
        <div className="toolbar">
          <AsyncContent query={catalog.classQuery}>{(rows) => <Field label="Lớp học">
            <select value={catalog.classId} onChange={(event) => {
              catalog.selectClass(event.target.value);
              setLectureIds([]);
            }}>
              <option value="">Chọn lớp</option>
              {rows.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}
            </select>
          </Field>}</AsyncContent>
          <AsyncContent query={catalog.courseQuery}>{(rows) => <Field label="Khóa học">
            <select value={catalog.courseId} disabled={!catalog.classId} onChange={(event) => {
              catalog.selectCourse(event.target.value);
              setLectureIds([]);
            }}>
              <option value="">Chọn khóa</option>
              {rows?.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}
            </select>
          </Field>}</AsyncContent>
          <SearchInput value={search} onChange={setSearch} label="Tìm bài giảng trong khóa" />
        </div>
        {!catalog.courseId ? <EmptyState>Chọn lớp và khóa để xem bài giảng.</EmptyState> : (
          <AsyncContent query={catalog.lectureQuery}>{(rows) => <DataTable
            rows={rows.filter((row) => matches(row, keyword, ['code', 'title']))}
            columns={[lectureSelection, { key: 'code', label: 'Mã bài' }, { key: 'title', label: 'Tên bài giảng' }]} />}</AsyncContent>
        )}
      </Panel>
    </div>
    <div className="apply-bar">
      <span>Đã chọn <strong>{targetIds.length}</strong> {targetLabel} và <strong>{lectureIds.length}</strong> bài giảng</span>
      <button type="button" className="primary" disabled={!targetIds.length || !lectureIds.length}
        onClick={() => setConfirm(true)}>Áp dụng</button>
    </div>
    {confirm && <ConfirmDialog title="Xác nhận giao bài" danger={false} label="Áp dụng"
      description={`Giao ${lectureIds.length} bài giảng cho ${targetIds.length} ${targetLabel}?`}
      action={() => (toGroup ? lectures.assignGroups : lectures.assignUsers)(targetIds, lectureIds)}
      onClose={() => setConfirm(false)} onSuccess={() => {
        setConfirm(false);
        setTargetIds([]);
        setLectureIds([]);
      }} />}
  </>;
}

export function AssignLecturesPage() {
  return <>
    <PageHeader title="Giao bài" />
    <Tabs options={tabs} label="Đối tượng giao bài">{(tab) => <AssignmentForm toGroup={tab === 'nhom'} />}</Tabs>
  </>;
}
