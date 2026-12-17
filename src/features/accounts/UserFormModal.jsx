import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { FormActions, Modal } from '../../components/Modal';
import { AsyncContent, EmptyState, ErrorText, Field, matches, SearchInput } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { useMutation } from '../../hooks/useMutation';
import { groups } from '../../services/groups';
import { userGroups } from '../../services/userGroups';
import { users } from '../../services/users';
import { groupKeys, toggleId } from './userDirectory';

const permissions = [
  ['canCreateTeacherCode', 'Tạo mã giáo viên'],
  ['canCreateAdminCode', 'Tạo mã quản lý'],
  ['canAddLesson', 'Thêm bài giảng'],
  ['canUpdateLesson', 'Cập nhật bài giảng'],
  ['canManageLesson', 'Quản lý bài giảng'],
  ['canManageAccount', 'Quản lý tài khoản'],
  ['isLinkedAccount', 'Tài khoản liên kết'],
];

const details = [
  ['phoneNumber', 'Số điện thoại', 'tel'],
  ['birthday', 'Ngày sinh', 'date'],
  ['citizenId', 'Căn cước', 'text'],
  ['address', 'Địa chỉ', 'text'],
];

const requiredText = (value) => !!value.trim() || 'Vui lòng nhập thông tin này.';
const dateValue = (value) => value?.slice(0, 10) ?? '';

function localDate(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function oneYear() {
  const start = new Date();
  const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate());
  if (end.getMonth() !== start.getMonth()) end.setDate(0);
  return [localDate(start), localDate(end)];
}

function UserForm({ record, assigned, choices, mutation, save, onClose }) {
  const [groupKeyword, setGroupKeyword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { register, control, setValue, getValues, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      userName: record?.userName ?? '',
      password: '',
      fullName: record?.fullName ?? '',
      email: record?.email ?? '',
      userType: record?.userType ?? 'TEACHER',
      isDisabled: record?.isDisabled ?? (record?.status === 'INACTIVE'),
      gender: record?.gender ?? '',
      activatedDate: dateValue(record?.activatedDate),
      expiredDate: dateValue(record?.expiredDate),
      oneYear: false,
      groupIds: assigned.map((row) => row.id),
      note: record?.note ?? '',
      ...Object.fromEntries(details.map(([key, , type]) => [key, type === 'date' ? dateValue(record?.[key]) : record?.[key] ?? ''])),
      ...Object.fromEntries(permissions.map(([key]) => [key, record?.userType === 'TEACHER' ? false : !!record?.[key]])),
    },
  });
  const teacher = useWatch({ control, name: 'userType' }) === 'TEACHER';
  const fixedDates = useWatch({ control, name: 'oneYear' });
  const type = register('userType');
  const duration = register('oneYear');
  const options = [...new Map([...choices, ...assigned].map((row) => [row.id, row])).values()];
  const visibleGroups = options.filter((row) => matches(row, groupKeyword, groupKeys));

  function validatePassword(value) {
    if (!record) return !!value.trim() || 'Vui lòng nhập mật khẩu.';
    if (!value) return true;
    const length = Array.from(value).length;
    return (length >= 6 && length <= 72) || 'Mật khẩu mới phải có từ 6 đến 72 ký tự.';
  }

  function submit(values) {
    const body = {
      fullName: values.fullName.trim(),
      userType: values.userType,
      status: record && values.isDisabled ? 'INACTIVE' : 'ACTIVE',
      isDisabled: values.isDisabled,
      groupIds: values.groupIds,
      phoneNumber: values.phoneNumber.trim(),
      citizenId: values.citizenId.trim(),
      address: values.address.trim(),
      note: values.note.trim(),
      birthday: values.birthday || null,
      activatedDate: values.activatedDate || null,
      expiredDate: values.expiredDate || null,
      ...Object.fromEntries(permissions.map(([key]) => [key, values.userType !== 'TEACHER' && !!values[key]])),
    };
    if (values.gender) body.gender = values.gender;
    if (!record) {
      body.userName = values.userName.trim();
      body.password = values.password;
      if (values.email.trim()) body.email = values.email.trim();
    }
    return save(body, record ? values.password : '');
  }

  return <form onSubmit={handleSubmit(submit)}>
    <fieldset className="form-grid" disabled={mutation.busy}>
      {record && <Field label="Mã tài khoản" wide><input value={record.id} readOnly /></Field>}
      <Field label="Tài khoản" error={errors.userName?.message}><input readOnly={!!record} autoComplete="off"
        {...register('userName', { validate: requiredText })} /></Field>
      <div className={record ? 'password' : undefined}>
        <Field label={record ? 'Mật khẩu mới' : 'Mật khẩu'} error={errors.password?.message}>
          <input type={showPassword ? 'text' : 'password'} autoComplete="new-password"
            placeholder={record ? 'Để trống nếu không đổi' : undefined}
            {...register('password', { validate: validatePassword })} />
        </Field>
        {record && <button type="button" className="icon-button"
          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
      </div>
      <Field label="Họ và tên" error={errors.fullName?.message}><input {...register('fullName', { validate: requiredText })} /></Field>
      <Field label="Email"><input type="email" readOnly={!!record} {...register('email')} /></Field>
      {details.map(([key, label, inputType]) => <Field key={key} label={label}>
        <input type={inputType} {...register(key)} /></Field>)}
      <Field label="Giới tính"><select {...register('gender')}>
        <option value="">Không chọn</option><option value="MALE">Nam</option><option value="FEMALE">Nữ</option>
      </select></Field>
      <Field label="Loại tài khoản"><select {...type} onChange={(event) => {
        type.onChange(event);
        if (event.target.value === 'TEACHER') permissions.forEach(([key]) => setValue(key, false));
      }}>
        <option value="ADMIN">Quản lý</option><option value="TEACHER">Giáo viên</option>
        {record && !['ADMIN', 'TEACHER'].includes(record.userType)
          && <option value={record.userType}>{record.userType === 'ADMIN_LONG_AN' ? 'Quản trị Long An' : record.userType}</option>}
      </select></Field>
      <div className="check-grid wide">
        <label><input type="checkbox" {...register('isDisabled')} /> Ngưng dùng</label>
        <label><input type="checkbox" {...duration} onChange={(event) => {
          duration.onChange(event);
          if (event.target.checked) {
            const [start, end] = oneYear();
            setValue('activatedDate', start);
            setValue('expiredDate', end, { shouldValidate: true });
          }
        }} /> Thời hạn 1 năm</label>
      </div>
      <Field label="Ngày kích hoạt"><input type="date" readOnly={fixedDates} {...register('activatedDate')} /></Field>
      <Field label="Ngày hết hạn" error={errors.expiredDate?.message}>
        <input type="date" readOnly={fixedDates} {...register('expiredDate', {
          validate: (value) => !value || value >= getValues('activatedDate') || 'Ngày hết hạn phải từ ngày kích hoạt.',
        })} />
      </Field>
      <Controller control={control} name="groupIds" rules={{ validate: (ids) => !!ids.length || 'Chọn ít nhất một nhóm.' }}
        render={({ field, fieldState }) => <fieldset className="wide form-section">
          <legend>Nhóm</legend>
          {options.length ? <>
            <div className="mb-2" onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}>
              <SearchInput value={groupKeyword} onChange={setGroupKeyword} label="Tìm mã hoặc tên nhóm" />
            </div>
            {visibleGroups.length ? <div className="check-grid">
              {visibleGroups.map((row) => <label key={row.id}><input type="checkbox" checked={field.value.includes(row.id)}
                onChange={() => field.onChange(toggleId(field.value, row.id))} /> {row.code} · {row.name}</label>)}
            </div> : <EmptyState>Không tìm thấy nhóm phù hợp.</EmptyState>}
          </> : <EmptyState>Chưa có nhóm. Hãy tạo nhóm ở tab Nhóm.</EmptyState>}
          <ErrorText>{fieldState.error?.message}</ErrorText>
        </fieldset>} />
      <fieldset className="wide form-section" disabled={teacher}>
        <legend>Quyền</legend>
        <div className="check-grid">{permissions.map(([key, label]) => <label key={key}>
          <input type="checkbox" {...register(key)} /> {label}
        </label>)}</div>
      </fieldset>
      <Field label="Ghi chú" wide><textarea rows={2} {...register('note')} /></Field>
    </fieldset>
    <ErrorText>{mutation.error}</ErrorText>
    <FormActions busy={mutation.busy} onClose={onClose} label={record ? 'Lưu thay đổi' : 'Tạo tài khoản'} />
  </form>;
}

export function UserFormModal({ id, onClose, onSaved }) {
  const data = useAsync(async (signal) => {
    const [choices, record, assigned] = await Promise.all([
      groups.list(signal),
      id ? users.get(id, signal) : null,
      id ? userGroups.forUser(id, signal) : [],
    ]);
    return { choices, record, assigned };
  }, [id]);
  const mutation = useMutation();

  return <Modal title={id ? 'Sửa tài khoản' : 'Thêm tài khoản'} onClose={onClose} busy={mutation.busy}>
    <AsyncContent query={data}>{(result) => <UserForm {...result} mutation={mutation} onClose={onClose}
      save={(body, newPassword) => mutation.run(async () => {
        if (!id) return users.create(body);
        const updated = await users.update(id, body);
        if (newPassword) await users.resetPassword(id, newPassword);
        return updated;
      }, onSaved)} />}</AsyncContent>
  </Modal>;
}
