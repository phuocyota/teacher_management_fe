import { useState } from 'react';
import { CheckCircle2, Pencil } from 'lucide-react';
import { ErrorText, Field } from '../../components/ui';
import { useMutation } from '../../hooks/useMutation';
import { resourceUrl } from '../../services/assetUrl';
import { exams } from '../../services/exams';
import { buildAnswerParts, byOrderNo, getQuestionAnswerOptions, questionContentParts } from './questionContent';

export function Content({ type, value }) {
  if (!value) return null;
  if (type === 'IMAGE' || type === 'AUDIO') {
    const url = resourceUrl(value);
    if (!url) return null;
    return type === 'IMAGE'
      ? <img className="question-image" src={url} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />
      : <audio controls preload="none" src={url} />;
  }
  return <p className="question-text">{value}</p>;
}

const levels = [['EASY', 'Dễ'], ['HARD', 'Khó']];
const questionTypes = {
  SINGLE_CHOICE: 'Chọn một đáp án',
  MULTIPLE_CHOICE: 'Chọn nhiều đáp án',
  TEXT_INPUT: 'Nhập câu trả lời',
  MATCHING: 'Ghép cặp',
  ORDERING: 'Sắp xếp',
};

function QuestionItem({ question, index }) {
  const [difficulty, setDifficulty] = useState(question.difficulty ?? 'EASY');
  const difficultySave = useMutation();
  const textSave = useMutation();
  const [saved, setSaved] = useState(() => new Map());
  const [drafts, setDrafts] = useState(null);
  const [showTextError, setShowTextError] = useState(false);
  const answersById = new Map([question.answers ?? []].flat().filter(Boolean).map((answer) => [answer.id, answer]));
  const answers = getQuestionAnswerOptions(question).map((answer) => ({ answer, parts: buildAnswerParts(answer, answersById) }));
  const questionParts = questionContentParts(question);
  const partKey = (kind, part) => `${kind}-${part.id}`;
  const textParts = new Map();

  for (const [kind, parts, patch] of [
    ['question', questionParts, exams.updateQuestionText],
    ['answer', answers.flatMap(({ parts }) => parts), exams.updateAnswerText],
  ]) {
    for (const part of parts) {
      if (part.id && part.contentType !== 'IMAGE' && part.contentType !== 'AUDIO') {
        textParts.set(partKey(kind, part), { part, patch });
      }
    }
  }

  const savedValue = (key, part) => saved.get(key) ?? part.content ?? '';
  const busy = difficultySave.busy || textSave.busy;

  function changeDifficulty(value) {
    if (busy || value === difficulty) return;
    difficultySave.run(async () => {
      setDifficulty(value);
      try {
        await exams.updateDifficulty(question.id, value);
      } catch (error) {
        setDifficulty(difficulty);
        throw error;
      }
    }, undefined, null);
  }

  function startEditing() {
    setShowTextError(false);
    setDrafts(new Map(Array.from(textParts, ([key, { part }]) => [key, savedValue(key, part)])));
  }

  function saveText(event) {
    event.preventDefault();
    if (busy) return;
    const changes = Array.from(textParts).filter(([key, { part }]) => drafts.get(key) !== savedValue(key, part));
    if (!changes.length) {
      setDrafts(null);
      return;
    }
    setShowTextError(true);
    textSave.run(async () => {
      if (changes.some(([key]) => !drafts.get(key).trim())) {
        throw new Error('Nội dung không được để trống hoặc chỉ chứa khoảng trắng.');
      }
      for (const [key, { part, patch }] of changes) {
        const content = drafts.get(key);
        await patch(part.id, content);
        // Giữ từng phần đã lưu để Huỷ hoặc thử lại sau khi gặp lỗi.
        setSaved((current) => new Map(current).set(key, content));
      }
    }, () => setDrafts(null), null);
  }

  function renderPart(part, kind, label) {
    const key = partKey(kind, part);
    if (!drafts?.has(key)) return <Content key={key} type={part.contentType} value={savedValue(key, part)} />;
    return <Field key={key} label={label}>
      <textarea rows={3} value={drafts.get(key)} disabled={textSave.busy} onChange={(event) => {
        const { value } = event.target;
        setDrafts((current) => new Map(current).set(key, value));
      }} />
    </Field>;
  }

  return <li className="question-card">
    <form onSubmit={saveText}>
      <div className="question-heading">
        <strong>Câu {index + 1}</strong>
        {question.type && <span className="admin-chip neutral">{questionTypes[question.type] ?? question.type}</span>}
        {question.point != null && <span className="muted">{question.point} điểm</span>}
        <div className="row-actions" role="group" aria-label={`Độ khó câu ${index + 1}`} aria-busy={difficultySave.busy}>
          {levels.map(([value, label]) => <button type="button" key={value} aria-pressed={difficulty === value}
            className={difficulty === value ? 'primary' : undefined} disabled={busy} onClick={() => changeDifficulty(value)}>
            {label}
          </button>)}
        </div>
        {textParts.size > 0 && !drafts && <button type="button" className="quiet" onClick={startEditing}>
          <Pencil size={15} aria-hidden="true" /> Sửa chữ
        </button>}
      </div>
      <ErrorText>{difficultySave.error}</ErrorText>
      <div className="question-parts">{questionParts.map((part, partIndex) =>
        renderPart(part, 'question', `Câu ${index + 1} · Phần ${partIndex + 1}`))}</div>
      {answers.length > 0 && <ol className="question-answers">{answers.map(({ answer, parts }, answerIndex) => {
        const letter = String.fromCharCode(65 + answerIndex);
        return <li key={answer.id} className={answer.isCorrect ? 'correct' : undefined}>
          <strong>{letter}.</strong>
          <div className="question-parts">{parts.map((part, partIndex) =>
            renderPart(part, 'answer', `Câu ${index + 1} · Đáp án ${letter} · Phần ${partIndex + 1}`))}</div>
          {answer.isCorrect && <CheckCircle2 size={18} role="img" aria-label="Đáp án đúng" />}
        </li>;
      })}</ol>}
      {drafts && <>
        <ErrorText>{showTextError && textSave.error}</ErrorText>
        <div className="form-actions">
          <button type="button" disabled={textSave.busy} onClick={() => setDrafts(null)}>Huỷ</button>
          <button type="submit" className="primary" disabled={busy}>{textSave.busy ? 'Đang lưu…' : 'Lưu'}</button>
        </div>
      </>}
    </form>
  </li>;
}

export function QuestionList({ questions }) {
  return <ol className="question-list">
    {[...questions].sort(byOrderNo).map((question, index) => <QuestionItem key={question.id} question={question} index={index} />)}
  </ol>;
}
