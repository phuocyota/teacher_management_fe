import { Field, ErrorText } from '../../components/ui';
import { Modal, FormActions } from '../../components/Modal';
import { useMutation } from '../../hooks/useMutation';

export function ZoneOptions({ zones }) {
  return zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name} ({zone.code})</option>);
}

export function SchoolForm({ record, resource, isSchool, zones, onClose, onSaved }) {
  const mutation = useMutation();
  const { api, label } = resource;
  const title = `${record ? 'Sửa' : 'Tạo'} ${label}`;
  const missingZone = record?.zoneId && !zones.some((zone) => zone.id === record.zoneId);

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = { code: form.get('code').trim(), name: form.get('name').trim() };
    if (isSchool) {
      const zoneId = form.get('zoneId') || null;
      const address = form.get('address').trim();
      if (zoneId !== (record?.zoneId ?? null)) values.zoneId = zoneId;
      if (address !== (record?.address ?? '')) values.address = address;
    }

    mutation.run(() => {
      if (!values.code || !values.name) throw new Error(`Vui lòng nhập mã và tên ${label}.`);
      return record ? api.update(record.id, values) : api.create(values);
    }, onSaved);
  }

  return <Modal title={title} busy={mutation.busy} onClose={onClose}>
    <form onSubmit={submit} noValidate>
      <fieldset className="form-grid" disabled={mutation.busy}>
        <Field label={`Mã ${label}`}><input name="code" defaultValue={record?.code} required maxLength={isSchool ? undefined : 50} /></Field>
        <Field label={`Tên ${label}`}><input name="name" defaultValue={record?.name} required maxLength={isSchool ? undefined : 255} /></Field>
        {isSchool && <>
          <Field label="Khu vực" wide>
            <select name="zoneId" defaultValue={record?.zoneId ?? ''}>
              <option value="">Chưa có khu vực</option>
              {missingZone && <option value={record.zoneId}>{record.zoneName || 'Khu vực hiện tại'}</option>}
              <ZoneOptions zones={zones} />
            </select>
          </Field>
          <Field label="Địa chỉ" wide><input name="address" defaultValue={record?.address} /></Field>
        </>}
      </fieldset>
      <ErrorText>{mutation.error}</ErrorText>
      <FormActions busy={mutation.busy} onClose={onClose} label={record ? 'Lưu thay đổi' : title} />
    </form>
  </Modal>;
}
