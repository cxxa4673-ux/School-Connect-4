import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { fetchClassroom } from '../../services/teacherClassroomService';
import type { AttendanceRecord } from '../../lib/institutionPortalData';

/**
 * The campus register, read once and shared by the screens that need it.
 *
 * The office does not keep a second register: `/api/teacher/classroom` already
 * returns what the faculty recorded, and an `institution_admin` is served the
 * whole campus from it (see `src/server/teacherClassroom.ts`). This hook only
 * renames snake_case to the shape the pure helpers in
 * `src/lib/institutionPortalData.ts` expect.
 *
 * A missing migration is not an error the office can act on — the console
 * simply shows "no register yet" until `teacher_attendance` exists, which is
 * the same screen a school with no attendance would see.
 */
export interface CampusClassroom {
  records: AttendanceRecord[];
  loading: boolean;
  /** Set only for failures the office could do something about. */
  error: string | null;
  reload: () => void;
}

export function useCampusClassroom(): CampusClassroom {
  const { currentUser } = useApp();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchClassroom(currentUser as unknown as Record<string, unknown>)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          // A database that has not run the classroom migration answers with a
          // code, not a crash. Treat it as "no register yet".
          setRecords([]);
          setError(result.code === 'MIGRATION_MISSING' ? null : result.message || null);
          return;
        }
        const rows = (result.data?.attendance || []) as Array<{
          batch_id?: string;
          batchId?: string;
          student_id?: string;
          studentId?: string;
          class_date?: string;
          classDate?: string;
          status?: string;
        }>;
        setRecords(
          rows
            .map((row) => ({
              batchId: String(row.batch_id || row.batchId || ''),
              studentId: String(row.student_id || row.studentId || ''),
              classDate: String(row.class_date || row.classDate || '').slice(0, 10),
              status: (row.status === 'present' || row.status === 'late' || row.status === 'absent'
                ? row.status
                : 'absent') as AttendanceRecord['status'],
            }))
            .filter((row) => row.batchId && row.studentId && row.classDate),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setRecords([]);
          setError('The register could not be loaded. Check the connection and try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { records, loading, error, reload };
}
