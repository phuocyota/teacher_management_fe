import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ImagePicker } from '../../components/ImagePicker';
import { FormActions, Modal } from '../../components/Modal';
import { AsyncContent, ErrorText, Field } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useMutation } from '../../hooks/useMutation';
import { resourceUrl } from '../../services/assetUrl';
import { buildResources, readResourceFields, resourceFields, resourceSources } from '../lesson-plan/resources';

const imageKeys = { class: 'currentImage', course: 'image', lecture: 'avatar' };
const mustFill = (value) => Boolean(value?.trim()) || 'Vui lòng nhập thông tin này.';
const integer = (value) => /^-?\d+$/.test(value?.trim()) && Number.isSafeInteger(Number(value));

function CatalogForm({ kind, record, classId, courseId, save, mutation, uploading, setUploading, onClose }) {
  const imageKey = imageKeys[kind];
  const nameKey = kind === 'lecture' ? 'title' : 'name';
  const orderKey = kind === 'lecture' ? 'orderColumn' : 'orderNumber';
  const { register, control, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      code: record?.code ?? '',
      [nameKey]: record?.[nameKey] ?? '',
      [orderKey]: String(record?.[orderKey] ?? 0),
      [imageKey]: record?.[imageKey] ?? '',
      displayType: record?.displayType ?? 'BASIC',
      note: record?.note ?? '',
      ...readResourceFields(record?.resources ?? []),
    },
  });

  function submit(values) {
    const body = { code: values.code.trim(), [nameKey]: values[nameKey].trim(), [imageKey]: values[imageKey], note: values.note.trim() };
    if (kind === 'class') Object.assign(body, { orderNumber: Number(values.orderNumber), displayType: values.displayType });
    if (kind === 'course') Object.assign(body, { classId });
    if (kind === 'lecture') Object.assign(body, {
      courseId,
      orderColumn: Number(values.orderColumn),
      resources: buildResources(values, record?.resources),
    });
    if (record && kind !== 'lecture') delete body.code;
    return save(body);
  }

  const locked = mutation.busy || uploading;
  return <form onSubmit={handleSubmit(submit)}>
    <fieldset className="form-grid" disabled={locked}>
      <Field label="Mã" error={errors.code?.message}>
        <input readOnly={!!record && kind !== 'lecture'} {...register('code', { validate: mustFill })} />
      </Field>
      <Field label={kind === 'lecture' ? 'Tên bài học' : 'Tên'} error={errors[nameKey]?.message}>
        <input {...register(nameKey, { validate: mustFill })} />
      </Field>
      {kind !== 'course' && <Field label="Số thứ tự" error={errors[orderKey]?.message}>
        <input inputMode="numeric" {...register(orderKey, {
          validate: (value) => (kind === 'lecture' && !value.trim()) || integer(value) || 'Số thứ tự phải là số nguyên.',
        })} />
      </Field>}
      {kind === 'class' && <Field label="Loại hiển thị">
        <select {...register('displayType')}><option value="BASIC">Cơ bản</option><option value="ADVANCED">Nâng cao</option></select>
      </Field>}
      <Controller control={control} name={imageKey} render={({ field }) => (
        <ImagePicker value={field.value} onChange={field.onChange} onBusy={setUploading} disabled={mutation.busy} />
      )} />
      <Field label="Ghi chú" wide><textarea rows={2} {...register('note')} /></Field>
      {kind === 'lecture' && resourceSources.map(([source, label]) => <fieldset key={source} className="resource-fields">
        <legend>{label}</legend>
        {resourceFields.filter((field) => field.source === source).map(({ name, label: fieldLabel }) => (
          <Field key={name} label={fieldLabel} error={errors[name]?.message}>
            <input {...register(name, {
              validate: (value) => !value.trim() || !!resourceUrl(value) || 'Đường dẫn tài nguyên không hợp lệ.',
            })} />
          </Field>
        ))}
      </fieldset>)}
    </fieldset>
    <ErrorText>{mutation.error}</ErrorText>
    <FormActions busy={locked} onClose={onClose} label={record ? 'Lưu thay đổi' : 'Tạo mới'} />
  </form>;
}

export function CatalogFormModal({ kind, id, classId, courseId, definition, onClose, onSaved }) {
  const details = useAsync((signal) => definition.service.get(id, signal), [id, kind], !!id);
  const mutation = useMutation();
  const [uploading, setUploading] = useState(false);
  return <Modal title={`${id ? 'Sửa' : 'Thêm'} ${definition.label}`}
    busy={mutation.busy || uploading} onClose={onClose}>
    <AsyncContent query={details}>{(record) => <CatalogForm kind={kind} record={record}
      classId={classId} courseId={courseId} mutation={mutation} uploading={uploading} setUploading={setUploading} onClose={onClose}
      save={(body) => mutation.run(
        () => id ? definition.service.update(id, body) : definition.service.create(body), onSaved,
      )} />}</AsyncContent>
  </Modal>;
}
