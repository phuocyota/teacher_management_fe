import { useSearchParams } from 'react-router-dom';
import { AsyncContent, EmptyState, Field, PageHeader, Panel } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { schoolOptions } from '../../services/schools';
import { SchoolScores } from '../schools/SchoolScores';

export function AttemptsPage() {
  const [params, setParams] = useSearchParams();
  const schools = useAsync(schoolOptions);
  const schoolId = params.get('truong');
  const school = schools.data?.find(({ id }) => String(id) === schoolId);

  return <>
    <PageHeader title="Quản lý bài thi" />
    <Panel title="Bài thi theo trường">
      <AsyncContent query={schools}>{(options) => <>
        <div className="toolbar">
          <Field label="Trường">
            <select value={school?.id ?? ''} onChange={({ target }) => setParams(target.value ? { truong: target.value } : {})}>
              <option value="">Chọn trường</option>
              {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </Field>
        </div>
        {school ? <SchoolScores key={school.id} school={school} />
          : <EmptyState>Chọn trường để xem bài thi.</EmptyState>}
      </>}</AsyncContent>
    </Panel>
  </>;
}
