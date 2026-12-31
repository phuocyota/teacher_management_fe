import { useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { historyTime } from '../../components/historyColumns';
import { Pagination } from '../../components/Pagination';
import { AsyncContent, ErrorText, Field } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useMutation } from '../../hooks/useMutation';
import { exportAttemptPdf, schoolClasses, schoolScores } from '../../services/schools';
import { AttemptReviewDialog } from '../attempts/AttemptReviewDialog';

const limit = 20;
const statuses = { DOING: 'Đang làm', SUBMITTED: 'Đã nộp', EXPIRED: 'Hết giờ' };
const scoreFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const formatScore = (score) => score == null ? '—' : scoreFormat.format(score);

const columns = [
  { key: 'studentName', label: 'Học sinh', render: ({ studentName, studentCode }) => <>
    {studentName || '—'}
    {studentCode && <small className="muted block">{studentCode}</small>}
  </> },
  { key: 'className', label: 'Lớp' },
  { key: 'examSetName', label: 'Đề thi', render: ({ examSetName, questionBankName }) => <>
    {examSetName || '—'}
    {questionBankName && questionBankName !== examSetName && <small className="muted block">{questionBankName}</small>}
  </> },
  { key: 'score', label: 'Điểm', render: ({ score }) => formatScore(score) },
  { key: 'status', label: 'Trạng thái', render: ({ status }) => statuses[status] || '—' },
  { key: 'submittedAt', label: 'Thời gian', render: (row) => historyTime(row.submittedAt ?? row.startedAt) },
];

export function SchoolScores({ school }) {
  const [page, setPage] = useState(1);
  const [groupId, setGroupId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const invalidRange = fromDate && toDate && fromDate > toDate;
  const classes = useAsync((signal) => schoolClasses(school.id, signal), [school.id]);
  const scores = useAsync((signal) => schoolScores(school.id, { page, limit, groupId, fromDate, toDate }, signal),
    [school.id, page, groupId, fromDate, toDate], !invalidRange);

  const download = useMutation();
  const [exportingId, setExportingId] = useState(null);
  const [review, setReview] = useState(null);
  const actions = {
    key: 'actions',
    label: 'Thao tác',
    render: (row) => <div className="row-actions">
      <button type="button" className="quiet"
        aria-label={`Xem bài ${row.examSetName || row.questionBankName} của ${row.studentName || row.studentCode}`}
        disabled={row.status === 'DOING'} onClick={() => setReview(row)}>
        Xem bài
      </button>
      <button type="button" className="quiet"
        aria-label={`In PDF bài ${row.examSetName || row.questionBankName} của ${row.studentName || row.studentCode}`}
        disabled={download.busy || row.status === 'DOING'}
        onClick={() => {
          setExportingId(row.attemptId);
          download.run(() => exportAttemptPdf(row), undefined, '');
        }}>
        {download.busy && exportingId === row.attemptId ? 'Đang xuất…' : 'In PDF'}
      </button>
    </div>,
  };

  return <>
    <div className="toolbar student-toolbar">
      <Field label="Lọc theo lớp">
        <select value={groupId} disabled={!classes.data} onChange={(event) => {
          setGroupId(event.target.value);
          setPage(1);
        }}>
          <option value="">{classes.loading ? 'Đang tải lớp…' : 'Tất cả lớp'}</option>
          {classes.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </Field>
      <Field label="Từ ngày">
        <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => {
          setFromDate(event.target.value);
          setPage(1);
        }} />
      </Field>
      <Field label="Đến ngày">
        <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => {
          setToDate(event.target.value);
          setPage(1);
        }} />
      </Field>
    </div>
    <ErrorText>{download.error}</ErrorText>
    {classes.error && <AsyncContent query={classes} />}
    {invalidRange ? <ErrorText>Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</ErrorText>
      : <AsyncContent query={scores}>{({ summary, attempts, size, total }) => <>
        <p>Số lượt làm bài: {summary.totalAttempts.toLocaleString('vi-VN')} · Điểm trung bình: {formatScore(summary.averageScore)} · Điểm cao nhất: {formatScore(summary.highestScore)}</p>
        <DataTable rows={attempts} columns={[...columns, actions]} empty="Không có lượt làm bài." />
        <Pagination page={page} size={size} total={total} onPage={setPage} />
      </>}</AsyncContent>}
    {review && <AttemptReviewDialog attempt={review} onClose={() => setReview(null)} />}
  </>;
}
