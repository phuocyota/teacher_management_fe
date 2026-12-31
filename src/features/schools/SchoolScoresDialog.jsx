import { Modal } from '../../components/Modal';
import { SchoolScores } from './SchoolScores';

export function SchoolScoresDialog({ school, onClose }) {
  return <Modal title={`Điểm thi của ${school.name}`} size="large" onClose={onClose}>
    <SchoolScores school={school} />
  </Modal>;
}
