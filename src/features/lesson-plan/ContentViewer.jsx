import { ExternalLink } from 'lucide-react';
import { Modal } from '../../components/Modal';

export function ContentViewer({ content, onClose }) {
  const { title, type, url } = content;
  const target = new URL(url, window.location.href);
  const crossOrigin = target.origin !== window.location.origin;
  // Nội dung HTML qua proxy dev không được truy cập bộ nhớ trình duyệt của admin.
  const sandbox = crossOrigin ? 'allow-scripts allow-same-origin allow-forms allow-downloads' : 'allow-scripts allow-forms allow-downloads';

  return <Modal title={title} full onClose={onClose}>
    <div className="viewer">
      <a className="button" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Mở tab mới</a>
      {type === 'VIDEO' ? <video src={url} controls playsInline /> : (
        <iframe src={url} title={title} referrerPolicy="no-referrer" sandbox={type === 'LESSON' ? sandbox : undefined} allowFullScreen />
      )}
    </div>
  </Modal>;
}
