import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useMutation } from '../hooks/useMutation';
import { ErrorText } from './ui';

export function Modal({ title, onClose, busy = false, full = false, size, children }) {
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} aria-labelledby={id} className={`dialog ${full ? 'full' : size ?? ''}`}
    onCancel={(event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!busy) onClose();
    }}>
    <header className="dialog-heading">
      <h2 id={id}>{title}</h2>
      <button className="icon-button" type="button" aria-label="Đóng" onClick={onClose} disabled={busy}><X size={19} /></button>
    </header>
    <div className="dialog-body">{children}</div>
  </dialog>;
}

export function FormActions({ busy, onClose, label = 'Lưu thay đổi', disabled = false }) {
  return <div className="form-actions">
    <button type="button" disabled={busy} onClick={onClose}>Hủy</button>
    <button type="submit" className="primary" disabled={busy || disabled}>{busy ? 'Đang xử lý…' : label}</button>
  </div>;
}

export function ConfirmDialog({ title = 'Xác nhận', description, action, onClose, onSuccess, label = 'Xóa', danger = true }) {
  const mutation = useMutation();
  return <Modal title={title} onClose={onClose} busy={mutation.busy}>
    <p>{description}</p>
    <ErrorText>{mutation.error}</ErrorText>
    <div className="form-actions">
      <button type="button" disabled={mutation.busy} onClick={onClose}>Hủy</button>
      <button type="button" className={danger ? 'danger' : 'primary'} disabled={mutation.busy}
        onClick={() => mutation.run(action, onSuccess, danger ? 'Đã xóa.' : 'Đã áp dụng.')}>
        {mutation.busy ? 'Đang xử lý…' : label}
      </button>
    </div>
  </Modal>;
}
