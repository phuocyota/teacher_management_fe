import { assetUrl, DEFAULT_IMAGE } from '../services/assetUrl';
import { uploadImage } from '../services/upload';
import { ErrorText, Field } from './ui';
import { useMutation } from '../hooks/useMutation';

export function AssetImage({ value, fallback = DEFAULT_IMAGE, alt = '', ...props }) {
  return <img {...props} alt={alt} src={value ? assetUrl(value) : fallback}
    onError={(event) => {
      if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback;
    }} />;
}

export function ImagePicker({ value, onChange, onBusy, disabled = false }) {
  const upload = useMutation();

  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onBusy(true);
    try {
      await upload.run(() => {
        if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Vui lòng chọn ảnh JPG hoặc PNG.');
        return uploadImage(file);
      }, onChange, 'Đã tải ảnh lên.');
    } finally {
      onBusy(false);
    }
  }

  return <div className="image-picker wide">
    <AssetImage value={value} alt="Ảnh đại diện" />
    <div>
      <Field label="Ảnh đại diện">
        <input type="file" accept=".jpg,.jpeg,.png" disabled={disabled || upload.busy} onChange={choose} />
      </Field>
      {value && <button type="button" className="quiet" disabled={disabled || upload.busy} onClick={() => onChange('')}>Bỏ ảnh</button>}
      {upload.busy && <p role="status">Đang tải ảnh…</p>}
      <ErrorText>{upload.error}</ErrorText>
    </div>
  </div>;
}
