import { useEffect, useRef, useState } from 'react';
import { FormActions, Modal } from '../../components/Modal';
import { ErrorText, Field } from '../../components/ui';
import { useMutation } from '../../hooks/useMutation';
import { lectures } from '../../services/lectures';
import { uploadLargeFile } from '../../services/upload';
import { resourceTypes } from '../lesson-plan/resources';

const statusText = {
  init: 'Đang khởi tạo phiên tải lên…',
  chunks: 'Đang tải tệp ZIP lên…',
  complete: 'Máy chủ đang ghép tệp ZIP…',
  update: 'Đang cập nhật bài giảng…',
  cancelling: 'Đang huỷ tải lên…',
};
const sizeFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function LectureZipModal({ lecture, onClose, onSaved }) {
  const { run, busy, error } = useMutation();
  const [file, setFile] = useState(null);
  const [uploadedPath, setUploadedPath] = useState('');
  const [progress, setProgress] = useState({ phase: 'init', percent: 0 });
  const controllerRef = useRef(null);
  const sizeMb = (file?.size ?? 0) / (1024 * 1024);

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    if (!busy) return;
    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [busy]);

  async function uploadZip() {
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      return await uploadLargeFile(file, {
        signal: controller.signal,
        onProgress: (next) => {
          if (next.phase === 'complete') controllerRef.current = null;
          setProgress(next);
        },
      });
    } catch (failure) {
      if (controller.signal.aborted) throw new Error('Đã huỷ tải tệp ZIP lên.');
      throw failure;
    } finally {
      controllerRef.current = null;
    }
  }

  function submit(event) {
    event.preventDefault();
    run(async () => {
      const path = uploadedPath || await uploadZip();
      // Giữ đường dẫn để có thể cập nhật lại bài giảng sau khi ZIP đã tải lên.
      setUploadedPath(path);
      setProgress({ phase: 'update', percent: 100 });
      const { code, title, note, orderColumn, avatar, courseId, resources } = await lectures.get(lecture.id);
      const preserved = (resources ?? []).filter(({ source }) => source !== 'OFFLINE')
        .map(({ type, source, url }) => ({ type, source, url }));
      const offline = resourceTypes.map(([type]) => ({ type, source: 'OFFLINE', url: path }));
      return lectures.update(lecture.id, {
        code, title, note, orderColumn, avatar, courseId, resources: [...preserved, ...offline],
      });
    }, onSaved, 'Đã tải ZIP và cập nhật bài giảng.');
  }

  function cancelUpload() {
    if (!controllerRef.current) return;
    controllerRef.current.abort();
    setProgress((current) => ({ ...current, phase: 'cancelling' }));
  }

  return <Modal title="Tải lên giáo án / bài giảng (.zip)" busy={busy} onClose={onClose}>
    <form onSubmit={submit}>
      <div className="grid gap-3 wrap-anywhere">
        <p className="font-semibold">{lecture.title}</p>
        <p className="muted">Một file ZIP gồm giáo án PDF, video và bài E-Learning của bài học.</p>
        <Field label="Tệp ZIP">
          <input type="file" accept=".zip" disabled={busy || Boolean(uploadedPath)}
            onChange={(event) => setFile(event.target.files[0] ?? null)} />
        </Field>
        {file && <p>{file.name} ({sizeMb > 0 && sizeMb < 0.01 ? '< 0,01' : sizeFormat.format(sizeMb)} MB)</p>}
        <p className="muted">Tất cả liên kết offline hiện tại của bài giảng sẽ được thay thế. Các liên kết online được giữ nguyên.</p>
        {busy && <div>
          <progress className="w-full" aria-label="Tiến độ tải ZIP" max={100} value={progress.percent} />
          <p role="status">{statusText[progress.phase]} {progress.percent}%</p>
        </div>}
      </div>
      <ErrorText>{error && (uploadedPath ? `Tệp ZIP đã được tải lên, nhưng bài giảng chưa được cập nhật. ${error}` : error)}</ErrorText>
      {busy ? (progress.phase === 'init' || progress.phase === 'chunks') && <div className="form-actions">
        <button type="button" onClick={cancelUpload}>Huỷ tải lên</button>
      </div> : <FormActions onClose={onClose} disabled={!file}
        label={uploadedPath ? 'Cập nhật lại bài giảng' : 'Tải lên'} />}
    </form>
  </Modal>;
}
