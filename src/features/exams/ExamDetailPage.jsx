import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AsyncContent, EmptyState, PageHeader, Panel, Tabs } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { exams } from '../../services/exams';
import { ExamStatus } from './ExamListPage';
import { QuestionBankTools } from './QuestionBankTools';
import { QuestionList } from './QuestionList';
import { byOrderNo } from './questionContent';

function BankQuestions({ id }) {
  const query = useAsync((signal) => exams.questions(id, signal), [id]);
  return <AsyncContent query={query}>{(data) => {
    const sections = [...(data?.sections ?? [])].sort(byOrderNo);
    const questions = data?.questions ?? [];
    const loose = sections.length ? questions.filter((question) => !question.sectionId) : questions;
    if (!sections.length && !questions.length) return <EmptyState>Đề này chưa có câu hỏi.</EmptyState>;
    return <div className="exam-questions">
      {sections.map((section) => <section key={section.id} className="question-section">
        <h3>{section.title}</h3>
        {section.instruction && <p className="muted question-text">{section.instruction}</p>}
        {section.questions?.length ? <QuestionList questions={section.questions} />
          : <EmptyState>Phần này chưa có câu hỏi.</EmptyState>}
      </section>)}
      {loose.length > 0 && <QuestionList questions={loose} />}
    </div>;
  }}</AsyncContent>;
}

function ExamDetail({ id }) {
  const query = useAsync((signal) => exams.detail(id, signal), [id]);
  const [message, setMessage] = useState(null);

  return <>
    <PageHeader title={query.data?.name || 'Chi tiết bộ đề'}>
      <Link className="button" to="/de-thi"><ArrowLeft size={16} aria-hidden="true" /> Quay lại đề thi</Link>
    </PageHeader>
    <AsyncContent query={query}>{(examSet) => {
      if (!examSet) return <EmptyState>Không tìm thấy bộ đề.</EmptyState>;
      const banks = examSet.questionBanks ?? [];
      return <div className="exam-detail">
        <Panel title="Thông tin bộ đề">
          <div className="exam-info">
            {examSet.description && <p className="question-text">{examSet.description}</p>}
            <div className="admin-chips">
              <ExamStatus status={examSet.status} />
              {examSet.classes?.length ? examSet.classes.map((item) => <span key={item.id} className="admin-chip">{item.name}</span>)
                : <span className="admin-chip warning">Chưa gắn lớp</span>}
            </div>
          </div>
        </Panel>
        {banks.length ? <Tabs label="Danh sách đề" options={banks.map((bank) => [
          bank.id, bank.totalQuestions == null ? bank.title : `${bank.title} (${bank.totalQuestions} câu)`,
        ])}>{(bankId) => {
          const bank = banks.find((item) => item.id === bankId);
          return <Panel title={bank.title}>
            <QuestionBankTools bank={bank} onChanged={(text) => {
              setMessage({ bankId, text });
              query.reload();
            }} />
            {message?.bankId === bankId && <p className="exam-feedback" role="status">{message.text}</p>}
            <BankQuestions id={bankId} />
          </Panel>;
        }}</Tabs> : <EmptyState>Bộ đề này chưa có đề con.</EmptyState>}
      </div>;
    }}</AsyncContent>
  </>;
}

export function ExamDetailPage() {
  const { examSetId } = useParams();
  return <ExamDetail key={examSetId} id={examSetId} />;
}
