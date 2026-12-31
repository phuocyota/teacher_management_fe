import { useState } from 'react';
import { DataTable, selectionColumn } from '../../components/DataTable';
import { ConfirmDialog } from '../../components/Modal';
import { AsyncContent, EmptyState, Field, matches, PageHeader, Panel, SearchInput, Tabs } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useCatalog } from '../../hooks/useCatalog';
import { useDebounce } from '../../hooks/useDebounce';
import { classes } from '../../services/classes';
import { courses } from '../../services/courses';
import { groups } from '../../services/groups';
import { lectures } from '../../services/lectures';
import { subjectOptions } from '../../services/schools';
import { DirectoryFilters, DirectoryTable, groupColumns, groupKeys, identityColumns, toggleId, useUserDirectory } from '../accounts/userDirectory';

const modes = [[true, 'Theo môn và tháng'], [false, 'Theo lớp và khóa']];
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

function CourseLectures({ lectureSelection, setLectureIds }) {
  const catalog = useCatalog();
  const [search, setSearch] = useState('');
  const keyword = useDebounce(search, 300);

  return <>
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
  </>;
}

function MonthlyLectures({ classIds, setClassIds, lectureSelection, setLectureIds }) {
  const [subjectId, setSubjectId] = useState('');
  const [month, setMonth] = useState('');
  const subjects = useAsync(subjectOptions);
  const catalog = useAsync((signal) => Promise.all([classes.list(signal), courses.all(signal)]), [], !!subjectId);
  const query = useAsync(async (signal) => {
    const [classrooms, allCourses] = catalog.data;
    const byClass = new Map();
    for (const course of allCourses) {
      const match = /^Tháng\s+(\d{1,2})$/i.exec(course.name.trim());
      if (match && Number(match[1]) === Number(month)) byClass.set(String(course.classId), course.id);
    }
    const matching = classrooms.filter((row) => String(row.subjectId) === subjectId && byClass.has(String(row.id)));
    return Promise.all(matching.map(async (row) => {
      const items = await lectures.all({ courseId: byClass.get(String(row.id)) }, signal);
      return { ...row, items: items.map((item) => ({ ...item, className: row.name })) };
    }));
  }, [catalog.data, subjectId, month], !!catalog.data && !!month);

  function resetSelection() {
    setClassIds([]);
    setLectureIds([]);
  }

  function toggleClass(row) {
    const ids = row.items.map((item) => item.id);
    setClassIds(toggleId(classIds, row.id));
    setLectureIds((current) => classIds.includes(row.id)
      ? current.filter((id) => !ids.includes(id)) : [...current, ...ids]);
  }

  return <>
    <div className="toolbar">
      <AsyncContent query={subjects}>{(rows) => <Field label="Môn">
        <select value={subjectId} onChange={(event) => {
          setSubjectId(event.target.value);
          resetSelection();
        }}>
          <option value="">Chọn môn</option>
          {rows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </Field>}</AsyncContent>
      <Field label="Tháng">
        <select value={month} onChange={(event) => {
          setMonth(event.target.value);
          resetSelection();
        }}>
          <option value="">Chọn tháng</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>Tháng {i + 1}</option>)}
        </select>
      </Field>
    </div>
    {!subjectId || !month ? <EmptyState>Chọn môn và tháng để xem các lớp.</EmptyState> : (
      <AsyncContent query={catalog.data ? query : catalog}>{(rows) => {
        if (!rows.length) return <EmptyState>Không có lớp nào có khóa học cho môn và tháng đã chọn.</EmptyState>;
        const all = classIds.length === rows.length;
        const selected = rows.filter((row) => classIds.includes(row.id));
        return <>
          <fieldset className="form-section">
            <legend>Lớp học</legend>
            <button type="button" className="quiet" onClick={() => {
              if (all) return resetSelection();
              setClassIds(rows.map((row) => row.id));
              setLectureIds(rows.flatMap((row) => row.items.map((item) => item.id)));
            }}>{all ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</button>
            <div className="check-grid">
              {rows.map((row) => <label key={row.id}>
                <input type="checkbox" checked={classIds.includes(row.id)} onChange={() => toggleClass(row)} />
                {row.name} ({row.items.length} bài)
              </label>)}
            </div>
          </fieldset>
          {!!selected.length && <DataTable rows={selected.flatMap((row) => row.items)}
            columns={[lectureSelection, { key: 'className', label: 'Lớp' },
              { key: 'code', label: 'Mã bài' }, { key: 'title', label: 'Tên bài giảng' }]} />}
        </>;
      }}</AsyncContent>
    )}
  </>;
}

function AssignmentForm({ toGroup }) {
  const [monthly, setMonthly] = useState(toGroup);
  const [classIds, setClassIds] = useState([]);
  const [targetIds, setTargetIds] = useState([]);
  const [lectureIds, setLectureIds] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const selection = selectionColumn(targetIds, (id) => setTargetIds((ids) => toggleId(ids, id)));
  const lectureSelection = selectionColumn(lectureIds, (id) => setLectureIds((ids) => toggleId(ids, id)));
  const targetLabel = toGroup ? 'nhóm' : 'tài khoản';

  return <>
    <div className="panels halves">
      {toGroup ? <GroupTargets selection={selection} /> : <UserTargets selection={selection} />}
      <Panel title="Chọn bài giảng">
        {toGroup && <div className="toolbar" role="group" aria-label="Cách chọn bài giảng">
          {modes.map(([value, label]) => (
            <button key={label} type="button" aria-pressed={monthly === value}
              className={monthly === value ? 'primary' : ''} onClick={() => {
                if (monthly === value) return;
                setMonthly(value);
                setClassIds([]);
                setLectureIds([]);
              }}>{label}</button>
          ))}
        </div>}
        {monthly ? <MonthlyLectures classIds={classIds} setClassIds={setClassIds}
          lectureSelection={lectureSelection} setLectureIds={setLectureIds} />
          : <CourseLectures lectureSelection={lectureSelection} setLectureIds={setLectureIds} />}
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
        setClassIds([]);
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
