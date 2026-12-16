import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AsyncContent, EmptyState, ErrorText, Field, PageHeader, Panel, SearchInput, Spinner } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useMutation } from '../../hooks/useMutation';
import { errorMessage } from '../../services/api';
import { exams, schoolYears } from '../../services/exams';
import { SchoolYearsDialog, schoolYearLabel } from './SchoolYearsDialog';

const normalize = (value) => (value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
const countExams = (subjects) => subjects.reduce((total, subject) => total + subject.examSets.length, 0);

function ExamRows({ rows, unclassified = false, yearOptions, assignments, pending, canAssign, onAssign }) {
  return <ul className="exam-rows">{rows.map((exam) => {
    const title = exam.title || exam.name || '(Chưa đặt tên)';
    return <li key={exam.id}>
      <div className="admin-chips">
        <span>{title}</span>
        {unclassified && <>
          {(exam.classIds?.length > 0 || exam.classId) && <span className="admin-chip warning">Có lớp nhưng lớp thiếu khối/môn</span>}
          <ExamStatus status={exam.status} />
        </>}
      </div>
      <div className="exam-row-actions">
        <select aria-label={`Niên khóa của ${title}`}
          value={pending.has(exam.id) ? pending.get(exam.id) : assignments.get(exam.id) ?? ''}
          disabled={!canAssign || pending.has(exam.id)} onChange={(event) => onAssign(exam.id, event.target.value)}>
          <option value="">Chưa gán niên khóa</option>
          {yearOptions}
        </select>
        <Link className="button quiet" to={`/de-thi/${encodeURIComponent(exam.id)}`} aria-label={`Xem ${title}`}>
          <Eye size={15} aria-hidden="true" /> Xem
        </Link>
      </div>
    </li>;
  })}</ul>;
}

export function ExamStatus({ status }) {
  const published = status === 'published';
  return <span className={published ? 'admin-chip' : 'admin-chip neutral'}>{published ? 'Đã xuất bản' : 'Nháp'}</span>;
}

export function ExamListPage() {
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [showYears, setShowYears] = useState(false);
  const [saved, setSaved] = useState(() => new Map());
  const [pending, setPending] = useState(() => new Map());
  const grades = useAsync(exams.grades);
  const allExams = useAsync(exams.all);
  const years = useAsync(schoolYears.all);
  const download = useMutation();
  const keyword = normalize(search.trim());
  const contains = (value) => normalize(value).includes(keyword);
  const filtering = Boolean(keyword || yearFilter);
  const examRows = allExams.data ?? [];
  const assignments = new Map(examRows.map((exam) => [exam.id, exam.schoolYearId]));
  saved.forEach((yearId, id) => assignments.set(id, yearId));
  const matchesYear = (id) => !yearFilter || (assignments.get(id) || 'none') === yearFilter;
  const gradeRows = grades.data ?? [];
  const filtered = gradeRows.map(({ grade, subjects = [] }) => ({
    grade,
    subjects: subjects.map((subject) => ({
      ...subject,
      examSets: (subject.examSets ?? []).filter((exam) =>
        matchesYear(exam.id) && (contains(subject.name) || contains(exam.title ?? exam.name))),
    })).filter((subject) => !filtering || subject.examSets.length),
  })).filter(({ subjects }) => !filtering || subjects.length);
  const classifiedIds = new Set(gradeRows.flatMap(({ subjects }) =>
    (subjects ?? []).flatMap(({ examSets }) => (examSets ?? []).map(({ id }) => id))));
  const unclassified = examRows.filter((exam) =>
    !classifiedIds.has(exam.id) && matchesYear(exam.id) && contains(exam.name ?? exam.title))
    .sort((first, second) => (first.name ?? '').localeCompare(second.name ?? '', 'vi'));
  const ready = grades.data && allExams.data;
  const yearOptions = years.data?.map((year) => <option key={year.id} value={year.id}>{schoolYearLabel(year)}</option>);
  const counts = new Map();
  if (showYears) {
    for (const yearId of assignments.values()) {
      if (yearId) counts.set(yearId, (counts.get(yearId) ?? 0) + 1);
    }
  }

  async function assign(id, yearId) {
    if (pending.has(id)) return;
    setPending((current) => new Map(current).set(id, yearId));
    try {
      await exams.updateSchoolYear(id, yearId || null);
      setSaved((current) => new Map(current).set(id, yearId));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending((current) => {
        const next = new Map(current);
        next.delete(id);
        return next;
      });
    }
  }

  function onYearDeleted(id) {
    if (yearFilter === id) setYearFilter('');
    setSaved(new Map());
    years.reload();
    allExams.reload();
  }

  const rowProps = { yearOptions, assignments, pending, canAssign: Boolean(years.data && allExams.data), onAssign: assign };

  return <>
    <PageHeader title="Đề thi" />
    <Panel title="Tất cả đề thi" actions={<div className="toolbar-actions">
      <button type="button" disabled={pending.size > 0} onClick={() => setShowYears(true)}>Niên khóa</button>
      <button type="button" disabled={download.busy} title={keyword ? 'File Excel chỉ lọc theo niên khóa.' : undefined}
        onClick={() => download.run(() => exams.exportExcel(yearFilter), undefined, '')}>
        <Download size={16} aria-hidden="true" /> {download.busy ? 'Đang xuất…' : 'Xuất Excel'}
      </button>
    </div>}>
      <div className="toolbar exam-list-toolbar">
        <SearchInput value={search} onChange={setSearch} label="Tìm theo tên đề hoặc môn" />
        <Field label="Niên khóa">
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} disabled={!years.data}>
            <option value="">Tất cả</option>
            {yearOptions}
            <option value="none">Chưa gán niên khóa</option>
          </select>
        </Field>
        {keyword && <p className="muted export-note">File Excel chỉ lọc theo niên khóa.</p>}
      </div>
      {download.error && <div className="exam-export-error"><ErrorText>{download.error}</ErrorText></div>}
      {years.error && <AsyncContent query={years} />}
      <div className="exam-directory">
        <details className="exam-group unclassified" open={filtering}>
          <summary>Chưa phân loại <span className="muted">{ready ? `${unclassified.length} đề không nằm trong khối/môn nào`
            : allExams.error || grades.error ? 'Lỗi tải' : 'Đang tải…'}</span></summary>
          <AsyncContent query={allExams}>{() => {
            if (!grades.data) return null;
            return unclassified.length ? <ExamRows rows={unclassified} unclassified {...rowProps} />
              : <EmptyState>Không có đề chưa phân loại.</EmptyState>;
          }}</AsyncContent>
        </details>
        <AsyncContent query={grades}>{() => yearFilter && allExams.loading ? <Spinner /> : <>
          <p className="muted">{filtered.length} khối · {filtered.reduce((total, item) => total + countExams(item.subjects), 0)} đề</p>
          {!filtered.length && <EmptyState>Không tìm thấy đề thi.</EmptyState>}
          {filtered.map(({ grade, subjects }) => <details key={grade.id} className="exam-group" open={filtering}>
            <summary>{grade.name} <span className="muted">{subjects.length} môn · {countExams(subjects)} đề</span></summary>
            {!subjects.length && <EmptyState>Chưa có môn.</EmptyState>}
            {subjects.map((subject) => <section key={subject.id} className="exam-subject">
              <h3>{subject.name} <span className="muted">({subject.examSets.length} đề)</span></h3>
              {subject.examSets.length ? <ExamRows rows={subject.examSets} {...rowProps} /> : <p className="muted">Chưa có đề.</p>}
            </section>)}
          </details>)}
        </>}</AsyncContent>
      </div>
    </Panel>
    {showYears && <SchoolYearsDialog years={years} counts={counts} examsReady={Boolean(allExams.data)}
      onDeleted={onYearDeleted} onClose={() => setShowYears(false)} />}
  </>;
}
