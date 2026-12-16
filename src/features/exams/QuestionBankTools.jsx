import { useRef, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import { ErrorText } from '../../components/ui';
import { useMutation } from '../../hooks/useMutation';
import { exams } from '../../services/exams';

export function QuestionBankTools({ bank, onChanged }) {
  const input = useRef(null);
  const replacePdf = useRef(false);
  const mutation = useMutation();
  const [fileError, setFileError] = useState('');
  const [pending, setPending] = useState('');

  function selectPdf(replace) {
    replacePdf.current = replace;
    input.current.click();
  }

  function importPdf(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || mutation.busy) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setFileError('Chỉ chấp nhận file .pdf.');
      return;
    }
    const replace = replacePdf.current;
    const count = bank.totalQuestions ?? 0;
    const confirmation = replace
      ? `GHI ĐÈ đề “${bank.title}” và xoá toàn bộ ${count} câu, đáp án, ảnh/audio cũ. Không thể hoàn tác. Bạn có muốn tiếp tục?`
      : `Đề “${bank.title}” đang có ${count} câu. File PDF sẽ được THÊM VÀO và giữ nguyên các câu cũ. Bạn có muốn tiếp tục?`;
    if ((replace || count > 0) && !window.confirm(confirmation)) return;

    setFileError('');
    setPending('import');
    mutation.run(() => exams.importPdf(bank.id, file, replace), (result) => {
      onChanged(`Đã import ${result?.questions?.length ?? 0} câu. Đề hiện có ${result?.totalQuestions ?? '?'} câu.`);
    }, null);
  }

  function remove() {
    if (!window.confirm(
      `Xoá TOÀN BỘ câu hỏi, đáp án của đề “${bank.title}”? Đề vẫn được giữ trong bộ đề. Không thể hoàn tác.`,
    )) return;
    setFileError('');
    setPending('remove');
    mutation.run(() => exams.removeResource(bank.id), () => onChanged('Đã xoá tài nguyên đề thi.'), null);
  }

  return <div className="toolbar exam-tools">
    <input ref={input} type="file" aria-label="File đề PDF" accept=".pdf,application/pdf" hidden onChange={importPdf} />
    <button type="button" className="primary" disabled={mutation.busy} onClick={() => selectPdf(false)}>
      <FileUp size={16} aria-hidden="true" /> {mutation.busy && pending === 'import' ? 'Đang import…' : 'Tải đề PDF (thêm câu)'}
    </button>
    <button type="button" disabled={mutation.busy} onClick={() => selectPdf(true)}>
      <FileUp size={16} aria-hidden="true" /> Tải đề PDF (ghi đè)
    </button>
    <button type="button" className="danger-quiet" disabled={mutation.busy} onClick={remove}>
      <Trash2 size={16} aria-hidden="true" /> {mutation.busy && pending === 'remove' ? 'Đang xoá…' : 'Xoá tài nguyên'}
    </button>
    <ErrorText>{fileError || mutation.error}</ErrorText>
  </div>;
}
