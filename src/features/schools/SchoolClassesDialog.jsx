import { useState } from 'react';
import { FormActions, Modal } from '../../components/Modal';
import { AsyncContent, EmptyState, ErrorText } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useMutation } from '../../hooks/useMutation';
import { schoolClasses, subjectOptions, updateClassSubjects } from '../../services/schools';

export function SchoolClassesDialog({ school, onClose }) {
  const classes = useAsync((signal) => schoolClasses(school.id, signal), [school.id]);
  const [saved, setSaved] = useState(() => new Map());
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState([]);
  const [loadSubjects, setLoadSubjects] = useState(false);
  const [showError, setShowError] = useState(false);
  const subjects = useAsync(subjectOptions, [], loadSubjects);
  const mutation = useMutation();
  const changed = editing && (editing.subjects.length !== selected.length ||
    editing.subjects.some(({ id }) => !selected.includes(id)));

  function close() {
    if (mutation.busy) return;
    if (changed && !window.confirm('Bạn có muốn đóng và bỏ các thay đổi chưa lưu?')) return;
    onClose();
  }

  function edit(row) {
    setEditing(row);
    setSelected(row.subjects.map(({ id }) => id));
    setLoadSubjects(true);
    setShowError(false);
  }

  function save(event) {
    event.preventDefault();
    if (mutation.busy || !subjects.data) return;
    if (!changed) {
      setEditing(null);
      return;
    }
    if (!selected.length && !window.confirm(
      'Gỡ tất cả môn sẽ khiến học sinh của lớp thấy tất cả môn ngay sau khi lưu. Bạn có muốn tiếp tục?',
    )) return;
    setShowError(true);
    mutation.run(() => updateClassSubjects(editing.id, selected), (updated) => {
      setSaved((current) => new Map(current).set(updated.id, updated));
      setEditing(null);
    }, 'Cập nhật môn học của lớp thành công.');
  }

  return <Modal title={`Lớp và môn của ${school.name}`} onClose={close} busy={mutation.busy}>
    <AsyncContent query={classes}>{(rows) => rows.length === 0
      ? <EmptyState>Trường này chưa có lớp.</EmptyState>
      : <>
        <p className="muted">{rows.length} lớp</p>
        <ul className="school-classes">{rows.map((item) => {
          const row = saved.get(item.id) ?? item;
          return <li key={row.id}>
            <div className="school-class-heading">
              <div>
                <h3>{row.name}</h3>
                {row.subjects.length ? <ul className="admin-chips">
                  {row.subjects.map((subject) => <li className="admin-chip" key={subject.id}>{subject.name}</li>)}
                </ul> : <p className="admin-chip warning">Chưa gắn môn – học sinh thấy tất cả môn</p>}
              </div>
              <button type="button" aria-label={`Sửa môn lớp ${row.name}`} disabled={!!editing}
                onClick={() => edit(row)}>Sửa môn</button>
            </div>
            {editing?.id === row.id && <form className="school-subject-form" onSubmit={save}>
              <AsyncContent query={subjects}>{(options) => <fieldset className="form-section" disabled={mutation.busy}>
                <legend>Môn học của lớp {row.name}</legend>
                {options.length === 0 && <p className="muted">Chưa có môn học.</p>}
                <div className="check-grid">{options.map((subject) => <label key={subject.id}>
                  <input type="checkbox" checked={selected.includes(subject.id)} onChange={(event) => {
                    const { checked } = event.target;
                    setSelected((current) => checked ? [...current, subject.id] : current.filter((id) => id !== subject.id));
                  }} />
                  {subject.name} ({subject.code})
                </label>)}</div>
              </fieldset>}</AsyncContent>
              {!selected.length && <p className="admin-chip warning">Học sinh của lớp này sẽ thấy tất cả môn khi danh sách môn để trống.</p>}
              <ErrorText>{showError && mutation.error}</ErrorText>
              <FormActions busy={mutation.busy} disabled={!subjects.data} onClose={() => setEditing(null)} label="Lưu" />
            </form>}
          </li>;
        })}</ul>
      </>}
    </AsyncContent>
  </Modal>;
}
