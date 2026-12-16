import { ArrowLeft, ArrowRight, Download, FileText, Play, MonitorPlay, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AssetImage } from '../../components/ImagePicker';
import { AsyncContent, EmptyState, PageHeader } from '../../components/ui';
import { useAsync } from '../../hooks/useAsync';
import { classImage, resourceUrl } from '../../services/assetUrl';
import { classes } from '../../services/classes';
import { courses } from '../../services/courses';
import { lectures } from '../../services/lectures';
import { LectureZipModal } from '../lecture-admin/LectureZipModal';
import { ContentViewer } from './ContentViewer';
import { compareCourseCodes, resourceTypes } from './resources';

function BackLink({ to, children }) {
  return <Link to={to} className="button"><ArrowLeft size={16} /> {children}</Link>;
}

function Cards({ rows, to, image, subtitle, empty }) {
  if (!rows.length) return <EmptyState>{empty}</EmptyState>;
  return <div className="card-grid">
    {rows.map((row) => <Link key={row.id} className="catalog-card" to={to(row)}>
      <AssetImage value={image(row)} loading="lazy" />
      <div><span className="muted">{subtitle(row)}</span><strong>{row.name}</strong></div>
      <ArrowRight size={17} aria-hidden="true" />
    </Link>)}
  </div>;
}

export function ClassGridPage() {
  const query = useAsync(classes.list);
  return <>
    <PageHeader title="Giáo án" />
    <AsyncContent query={query}>{(rows) => <Cards rows={rows}
      to={(row) => `/giao-an/${row.id}`} image={classImage} subtitle={(row) => row.code}
      empty="Chưa có lớp học." />}</AsyncContent>
  </>;
}

export function MonthGridPage() {
  const { classId } = useParams();
  const query = useAsync(async (signal) => {
    const [classroom, rows] = await Promise.all([classes.get(classId, signal), courses.forClass(classId, signal)]);
    return { classroom, rows: rows.toSorted(compareCourseCodes) };
  }, [classId]);

  return <>
    <PageHeader title={query.data?.classroom.name ?? 'Giáo án theo lớp'}><BackLink to="/giao-an">Danh sách lớp</BackLink></PageHeader>
    <AsyncContent query={query}>{({ rows }) => <Cards rows={rows}
      to={(row) => `/giao-an/${classId}/khoa/${row.id}`} image={(row) => row.image}
      subtitle={(row) => /^\d+$/.test(row.code) ? `Tháng ${Number(row.code)}` : row.code}
      empty="Lớp này chưa có khóa học." />}</AsyncContent>
  </>;
}

const resourceIcons = { PDF: FileText, VIDEO: Play, LESSON: MonitorPlay };

function LectureCard({ lesson, onOpen, onUploadZip }) {
  const resources = lesson.resources ?? [];
  const downloads = [...new Set(resources.filter((item) => item.source === 'OFFLINE').map((item) => resourceUrl(item.url)).filter(Boolean))];

  return <article className="lecture-card">
    <AssetImage value={lesson.avatar} fallback="/media/lessondefault.png" loading="lazy" />
    <div className="lecture-title"><h2>{lesson.title}</h2><span className="muted">Mã bài học {lesson.code}</span></div>
    <div className="lecture-links">
      {resourceTypes.map(([type, label]) => {
        const Icon = resourceIcons[type];
        const url = resourceUrl(resources.find((item) => item.source === 'ONLINE' && item.type === type)?.url);
        return <button key={type} type="button" disabled={!url}
          onClick={() => onOpen({ title: `${lesson.title} · ${label}`, type, url })}><Icon size={16} /> {label}</button>;
      })}
      {downloads.map((url, index) => <a className="button" key={url}
        href={url} download target="_blank" rel="noreferrer"><Download size={16} /> Tải zip về{downloads.length > 1 ? ` ${index + 1}` : ''}</a>)}
      <button type="button" aria-label={`Tải lên giáo án .zip ${lesson.title}`} onClick={() => onUploadZip(lesson)}>
        <Upload size={16} aria-hidden="true" /> Tải lên giáo án .zip
      </button>
    </div>
  </article>;
}

export function LectureListPage() {
  const { classId, courseId } = useParams();
  const [viewer, setViewer] = useState(null);
  const [zipLecture, setZipLecture] = useState(null);
  const query = useAsync(async (signal) => {
    const [course, page] = await Promise.all([
      courses.get(courseId, signal),
      lectures.list({ classId, courseId, isGetResource: true }, signal),
    ]);
    return { course, page };
  }, [classId, courseId]);

  return <>
    <PageHeader title={query.data?.course.name ?? 'Danh sách bài giảng'}>
      <BackLink to={`/giao-an/${classId}`}>Danh sách khóa</BackLink>
    </PageHeader>
    <AsyncContent query={query}>{({ page }) => page.data.length ? <div className="lecture-list">
      {page.data.map((lesson) => <LectureCard key={lesson.id} lesson={lesson} onOpen={setViewer} onUploadZip={setZipLecture} />)}
      {page.total > page.data.length && <p className="muted">Đang hiển thị {page.data.length} / {page.total} bài giảng.</p>}
    </div> : <EmptyState>Khóa học này chưa có bài giảng.</EmptyState>}</AsyncContent>
    {viewer && <ContentViewer content={viewer} onClose={() => setViewer(null)} />}
    {zipLecture && <LectureZipModal lecture={zipLecture} onClose={() => setZipLecture(null)}
      onSaved={() => {
        setZipLecture(null);
        query.reload();
      }} />}
  </>;
}
