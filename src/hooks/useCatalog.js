import { useState } from 'react';
import { classes } from '../services/classes';
import { courses } from '../services/courses';
import { lectures } from '../services/lectures';
import { useAsync } from './useAsync';

export function useCatalog() {
  const [classId, setClassId] = useState('');
  const [courseId, setCourseId] = useState('');
  const classQuery = useAsync(classes.list);
  const courseQuery = useAsync((signal) => courses.forClass(classId, signal), [classId], !!classId);
  const lectureQuery = useAsync((signal) => lectures.all({ classId, courseId }, signal), [classId, courseId], !!courseId);

  return {
    classId, courseId, classQuery, courseQuery, lectureQuery,
    selectClass: (id) => {
      if (classId === id) return;
      setClassId(id);
      setCourseId('');
    },
    selectCourse: setCourseId,
  };
}
