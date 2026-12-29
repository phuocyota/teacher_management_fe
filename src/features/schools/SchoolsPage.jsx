import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable, rowActions } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, Field, PageHeader, Panel, SearchInput, Spinner, Tabs } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { schools, zones, zoneOptions } from '../../services/schools';
import { SchoolForm, ZoneOptions } from './SchoolForm';
import { HomeroomTeachersDialog } from './HomeroomTeachersDialog';
import { SchoolClassesDialog } from './SchoolClassesDialog';
import { SchoolStudentsDialog } from './SchoolStudentsDialog';
import { SchoolScoresDialog } from './SchoolScoresDialog';

const resources = {
  'khu-vuc': { title: 'Khu vực', label: 'khu vực', api: zones },
  truong: { title: 'Trường', label: 'trường', api: schools },
};

const tabs = Object.entries(resources).map(([key, { title }]) => [key, title]);
const directoryColumns = [{ key: 'code', label: 'Mã' }, { key: 'name', label: 'Tên' }];
const schoolColumns = [
  { key: 'zoneName', label: 'Khu vực', render: (row) => row.zoneName || 'Chưa có khu vực' },
  { key: 'address', label: 'Địa chỉ', render: (row) => row.address || 'Chưa có địa chỉ' },
];
const size = 10;

function Directory({ resource }) {
  const isSchool = resource.api === schools;
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [dialog, setDialog] = useState(null);
  const search = useDebounce(keyword.trim(), 300);
  const searching = search !== keyword.trim();
  const rows = useAsync((signal) => resource.api.list({ page, size, search, zoneId }, signal),
    [resource, page, search, zoneId], !searching);
  const zoneQuery = useAsync(zoneOptions, [], isSchool);
  const canEdit = !isSchool || !!zoneQuery.data;
  const lastPage = rows.data ? Math.max(1, Math.ceil(rows.data.total / rows.data.size)) : page;

  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);

  const close = () => setDialog(null);
  const saved = () => {
    rows.reload();
    close();
  };
  const actions = rowActions([
    ...(isSchool ? [
      ['Lớp & môn', (record) => setDialog({ type: 'classes', record })],
      ['Chủ nhiệm', (record) => setDialog({ type: 'homeroom', record })],
      ['Học sinh', (record) => setDialog({ type: 'students', record })],
      ['Điểm thi', (record) => setDialog({ type: 'scores', record })],
    ] : []),
    ['Sửa', (record) => setDialog({ type: 'form', record }), false, !canEdit],
    ['Xóa', (record) => setDialog({ type: 'remove', record }), true],
  ]);

  return <>
    <Panel title={resource.title} actions={<button type="button" className="primary" disabled={!canEdit}
      onClick={() => setDialog({ type: 'form' })}><Plus size={16} aria-hidden="true" /> Tạo {resource.label}</button>}>
      <div className="toolbar">
        <SearchInput value={keyword} label={`Tìm ${resource.label} theo mã hoặc tên`} onChange={(value) => {
          setKeyword(value);
          setPage(1);
        }} />
        {isSchool && <Field label="Lọc theo khu vực">
          <select value={zoneId} disabled={!zoneQuery.data} onChange={(event) => {
            setZoneId(event.target.value);
            setPage(1);
          }}>
            <option value="">{zoneQuery.loading ? 'Đang tải khu vực…' : 'Tất cả khu vực'}</option>
            <ZoneOptions zones={zoneQuery.data ?? []} />
          </select>
        </Field>}
      </div>
      {zoneQuery.error && <AsyncContent query={zoneQuery} />}
      {searching || page > lastPage ? <Spinner /> : <AsyncContent query={rows}>{(result) => <>
        <DataTable rows={result.data} columns={[...directoryColumns, ...(isSchool ? schoolColumns : []), actions]}
          empty={`Không tìm thấy ${resource.label}.`} />
        <Pagination page={page} size={result.size} total={result.total} onPage={setPage} />
      </>}</AsyncContent>}
    </Panel>
    {dialog?.type === 'form' && <SchoolForm record={dialog.record} resource={resource} isSchool={isSchool}
      zones={zoneQuery.data ?? []} onClose={close} onSaved={saved} />}
    {dialog?.type === 'remove' && <ConfirmDialog title={`Xóa ${resource.label}`}
      description={<>Bạn có muốn xóa {resource.label} <strong>{dialog.record.name}</strong>?
        {!isSchool && ' Các trường thuộc khu vực này sẽ chuyển sang trạng thái chưa có khu vực.'}</>}
      action={() => resource.api.remove(dialog.record.id)} onClose={close} onSuccess={saved} />}
    {dialog?.type === 'classes' && <SchoolClassesDialog school={dialog.record} onClose={close} />}
    {dialog?.type === 'homeroom' && <HomeroomTeachersDialog school={dialog.record} onClose={close} />}
    {dialog?.type === 'students' && <SchoolStudentsDialog school={dialog.record} onClose={close} />}
    {dialog?.type === 'scores' && <SchoolScoresDialog school={dialog.record} onClose={close} />}
  </>;
}

export function SchoolsPage() {
  return <>
    <PageHeader title="Trường học" />
    <Tabs options={tabs} label="Danh mục trường học">{(tab) => <Directory resource={resources[tab]} />}</Tabs>
  </>;
}
