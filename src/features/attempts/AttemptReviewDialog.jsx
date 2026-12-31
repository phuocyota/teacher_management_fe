import { Modal } from '../../components/Modal';
import { AsyncContent } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { attemptReview } from '../../services/schools';
import { Content } from '../exams/QuestionList';
import { byOrderNo, getQuestionAnswerOptions, questionContentParts } from '../exams/questionContent';

const results = { correct: 'Đúng', wrong: 'Sai', neutral: 'Chưa trả lời', warning: 'Chưa chấm' };

function resultOf(question) {
  const selected = question.selectedAnswerIds?.length || question.answers?.some((answer) => answer.isSelected);
  if (!question.studentAnswerId || (!selected && !question.textValue?.trim())) return 'neutral';
  if (question.isCorrect == null) return 'warning';
  return question.isCorrect ? 'correct' : 'wrong';
}

function Parts({ item }) {
  return questionContentParts(item).map((part) =>
    <Content key={part.id} type={part.contentType} value={part.content} />);
}

function ReviewQuestion({ question, index, result }) {
  const textInput = question.type === 'TEXT_INPUT';
  const answers = getQuestionAnswerOptions(question);
  return <li className="question-card">
    <div className="question-heading">
      <strong>Câu {index + 1}</strong>
      <span className={`admin-chip ${result}`}>{results[result]}</span>
      <span className="muted">{question.pointsEarned ?? '—'}/{question.points} điểm</span>
    </div>
    <div className="question-parts">
      <Parts item={question} />
      {['TEXT_INPUT', 'MATCHING', 'ORDERING'].includes(question.type) &&
        <p className="question-text">Học sinh trả lời: {question.textValue?.trim() || '—'}</p>}
    </div>
    {answers.length > 0 && <ol className="question-answers">{answers.map((answer, i) => {
      const selected = !textInput && result !== 'neutral' && (answer.isSelected || question.selectedAnswerIds?.includes(answer.id));
      const correct = textInput || answer.isCorrect;
      return <li key={answer.id} className={correct ? 'correct' : selected ? 'wrong' : undefined}>
        {!textInput && <strong>{answer.meta?.importOptionLabel || String.fromCharCode(65 + i)}.</strong>}
        <div className="question-parts">
          <Parts item={answer} />
          {(selected || correct) && <div className="admin-chips">
            {selected && <strong>Học sinh chọn</strong>}
            {correct && <strong className="text-[var(--accent)]">Đáp án đúng</strong>}
          </div>}
        </div>
      </li>;
    })}</ol>}
  </li>;
}

function Review({ exam, score, questions }) {
  const items = [...questions].sort(byOrderNo).map((question) => ({ question, result: resultOf(question) }));
  const counts = { correct: 0, wrong: 0, neutral: 0, warning: 0 };
  for (const { result } of items) counts[result]++;
  return <div className="question-section">
    <strong>{exam} · Điểm: {score?.toLocaleString('vi-VN') ?? '—'}</strong>
    <p>Đúng {counts.correct} · Sai {counts.wrong} · Chưa trả lời {counts.neutral}
      {counts.warning > 0 && ` · Chưa chấm ${counts.warning}`}</p>
    <ol className="question-list">{items.map(({ question, result }, index) =>
      <ReviewQuestion key={question.id} question={question} result={result} index={index} />)}</ol>
  </div>;
}

export function AttemptReviewDialog({ attempt, onClose }) {
  const review = useAsync((signal) => attemptReview(attempt.attemptId, signal), [attempt.attemptId]);
  return <Modal size="large" title={`Bài làm của ${attempt.studentName || attempt.studentCode}`} onClose={onClose}>
    <AsyncContent query={review}>{({ questions, score }) =>
      <Review exam={attempt.examSetName || attempt.questionBankName} questions={questions} score={score} />}</AsyncContent>
  </Modal>;
}
