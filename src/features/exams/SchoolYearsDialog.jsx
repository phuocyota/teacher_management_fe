import { Modal } from '../../components/Modal';
import { AsyncContent, EmptyState, ErrorText, Field } from '../../components/ui';
import { useMutation } from '../../hooks/useMutation';
import { schoolYears } from '../../services/exams';

export function schoolYearLabel({ name, isCurrent }) {
  return isCurrent ? `${name} (hiện tại)` : name;
}

export function SchoolYearsDialog({ years, counts, examsReady, onDeleted, onClose }) {
  const mutation = useMutation();

  function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    mutation.run(() => schoolYears.create({
      code: values.get('code').trim(),
      name: values.get('name').trim(),
    }), () => {
      form.reset();
      years.reload();
    }, 'Đã thêm niên khóa.');
  }

  function remove(year) {
    const count = counts.get(year.id) ?? 0;
    if (!window.confirm(`Xóa niên khóa ${year.name}? ${count} bộ đề sẽ chuyển sang trạng thái chưa gán niên khóa.`)) return;
    mutation.run(() => schoolYears.remove(year.id), () => onDeleted(year.id), 'Đã xóa niên khóa.');
  }

  return <Modal title="Niên khóa" size="small" onClose={onClose} busy={mutation.busy}>
    <AsyncContent query={years}>{(rows) => rows.length ? <ul className="school-classes">
      {rows.map((year) => <li key={year.id} className="school-class-heading">
        <div><h3>{schoolYearLabel(year)}</h3><span className="muted">{year.code}</span></div>
        <button type="button" className="danger-quiet" aria-label={`Xóa niên khóa ${year.name}`}
          disabled={mutation.busy || !examsReady} onClick={() => remove(year)}>Xóa</button>
      </li>)}
    </ul> : <EmptyState>Chưa có niên khóa.</EmptyState>}</AsyncContent>
    <form className="school-subject-form" onSubmit={create}>
      <fieldset className="form-section" disabled={mutation.busy}>
        <legend>Thêm niên khóa</legend>
        <div className="form-grid">
          <Field label="Mã"><input name="code" required maxLength={20} placeholder="2026-2027" /></Field>
          <Field label="Tên"><input name="name" required maxLength={255} /></Field>
        </div>
        <div className="form-actions">
          <button type="submit" className="primary" disabled={mutation.busy}>
            {mutation.busy ? 'Đang xử lý…' : 'Thêm niên khóa'}
          </button>
        </div>
      </fieldset>
      <ErrorText>{mutation.error}</ErrorText>
    </form>
  </Modal>;
}
