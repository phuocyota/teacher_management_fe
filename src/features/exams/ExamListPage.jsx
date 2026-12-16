import { useState } from 'react';
import { Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AsyncContent, EmptyState, PageHeader, Panel, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { exams } from '../../services/exams';

const normalize = (value) => (value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
const countExams = (subjects) => subjects.reduce((total, subject) => total + subject.examSets.length, 0);

function ExamRows({ rows, unclassified = false }) {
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
      <Link className="button quiet" to={`/de-thi/${encodeURIComponent(exam.id)}`} aria-label={`Xem ${title}`}>
        <Eye size={15} aria-hidden="true" /> Xem
      </Link>
    </li>;
  })}</ul>;
}

export function ExamStatus({ status }) {
  const published = status === 'published';
  return <span className={published ? 'admin-chip' : 'admin-chip neutral'}>{published ? 'Đã xuất bản' : 'Nháp'}</span>;
}

export function ExamListPage() {
  const [search, setSearch] = useState('');
  const grades = useAsync(exams.grades);
  const allExams = useAsync(exams.all);
  const keyword = normalize(search.trim());
  const contains = (value) => normalize(value).includes(keyword);
  const gradeRows = grades.data ?? [];
  const filtered = gradeRows.map(({ grade, subjects = [] }) => ({
    grade,
    subjects: subjects.map((subject) => ({
      ...subject,
      examSets: (subject.examSets ?? []).filter((exam) => contains(subject.name) || contains(exam.title ?? exam.name)),
    })).filter((subject) => !keyword || subject.examSets.length),
  })).filter(({ subjects }) => !keyword || subjects.length);
  const classifiedIds = new Set(gradeRows.flatMap(({ subjects }) =>
    (subjects ?? []).flatMap(({ examSets }) => (examSets ?? []).map(({ id }) => id))));
  const unclassified = (allExams.data ?? []).filter((exam) =>
    !classifiedIds.has(exam.id) && contains(exam.name ?? exam.title))
    .sort((first, second) => (first.name ?? '').localeCompare(second.name ?? '', 'vi'));
  const ready = grades.data && allExams.data;

  return <>
    <PageHeader title="Đề thi" />
    <Panel title="Tất cả đề thi">
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} label="Tìm theo tên đề hoặc môn" />
      </div>
      <div className="exam-directory">
        <details className="exam-group unclassified" open={!!keyword}>
          <summary>Chưa phân loại <span className="muted">{ready ? `${unclassified.length} đề không nằm trong khối/môn nào`
            : allExams.error || grades.error ? 'Lỗi tải' : 'Đang tải…'}</span></summary>
          <AsyncContent query={allExams}>{() => {
            if (!grades.data) return null;
            return unclassified.length ? <ExamRows rows={unclassified} unclassified />
              : <EmptyState>Không có đề chưa phân loại.</EmptyState>;
          }}</AsyncContent>
        </details>
        <AsyncContent query={grades}>{() => <>
          <p className="muted">{filtered.length} khối · {filtered.reduce((total, item) => total + countExams(item.subjects), 0)} đề</p>
          {!filtered.length && <EmptyState>Không tìm thấy đề thi.</EmptyState>}
          {filtered.map(({ grade, subjects }) => <details key={grade.id} className="exam-group" open={!!keyword}>
            <summary>{grade.name} <span className="muted">{subjects.length} môn · {countExams(subjects)} đề</span></summary>
            {!subjects.length && <EmptyState>Chưa có môn.</EmptyState>}
            {subjects.map((subject) => <section key={subject.id} className="exam-subject">
              <h3>{subject.name} <span className="muted">({subject.examSets.length} đề)</span></h3>
              {subject.examSets.length ? <ExamRows rows={subject.examSets} /> : <p className="muted">Chưa có đề.</p>}
            </section>)}
          </details>)}
        </>}</AsyncContent>
      </div>
    </Panel>
  </>;
}
