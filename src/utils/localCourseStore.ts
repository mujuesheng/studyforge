import JSZip from 'jszip';
import {
  CourseGuideBundle,
  ExamQuestion,
  LocalCourseRecord,
  VideoTopicItem,
} from '../types/study';

const DB_NAME = 'study_hub_local_courses_v1';
const DB_VERSION = 1;
const STORE_NAME = 'courses';

function openLocalCourseDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB 本地存储'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开本地课程数据库失败'));
  });
}

export async function listLocalCourses(): Promise<LocalCourseRecord[]> {
  try {
    const db = await openLocalCourseDb();
    return await new Promise<LocalCourseRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as LocalCourseRecord[]) : [];
        rows.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        resolve(rows);
      };
      req.onerror = () => reject(req.error || new Error('读取本地课程失败'));
    });
  } catch {
    return [];
  }
}

export async function getLocalCourse(id: string): Promise<LocalCourseRecord | null> {
  const db = await openLocalCourseDb();
  return await new Promise<LocalCourseRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as LocalCourseRecord) || null);
    req.onerror = () => reject(req.error || new Error('读取本地课程详情失败'));
  });
}

export async function saveLocalCourse(record: LocalCourseRecord): Promise<void> {
  const db = await openLocalCourseDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('保存本地课程失败'));
  });
}

export async function deleteLocalCourse(id: string): Promise<void> {
  revokeCourseBlobUrls(id);
  const db = await openLocalCourseDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('删除本地课程失败'));
  });
}

// Track active blob URLs per local courseId so re-imports and deletes never leak memory
const ACTIVE_BLOB_URLS = new Map<string, string[]>();

export function revokeCourseBlobUrls(courseId: string): void {
  const urls = ACTIVE_BLOB_URLS.get(courseId);
  if (urls && urls.length > 0) {
    urls.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore
      }
    });
  }
  ACTIVE_BLOB_URLS.delete(courseId);
}

function buildImageUrlLookup(
  courseId: string,
  images: Record<string, Blob>
): Map<string, string> {
  revokeCourseBlobUrls(courseId);
  const lookup = new Map<string, string>();
  const created: string[] = [];

  Object.entries(images || {}).forEach(([rawKey, blob]) => {
    if (!(blob instanceof Blob)) return;
    const blobUrl = URL.createObjectURL(blob);
    created.push(blobUrl);

    const norm = rawKey.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    const base = norm.split('/').pop() || norm;
    const candidates = [
      rawKey,
      norm,
      `/${norm}`,
      `./${norm}`,
      `images/${base}`,
      `/images/${base}`,
      base,
      `/quiz-images/${courseId}/${base}`,
      `quiz-images/${courseId}/${base}`,
    ];
    candidates.forEach((c) => {
      lookup.set(c, blobUrl);
      lookup.set(c.toLowerCase(), blobUrl);
    });
  });

  ACTIVE_BLOB_URLS.set(courseId, created);
  return lookup;
}

function resolveImgSrc(src: string | undefined, lookup: Map<string, string>): string {
  if (!src) return '';
  if (/^(?:https?:|data:|blob:)/i.test(src)) return src;
  const trimmed = src.trim().replace(/\\/g, '/');
  const norm = trimmed.replace(/^\.\//, '').replace(/^\/+/, '');
  const base = norm.split('/').pop() || norm;
  return (
    lookup.get(trimmed) ||
    lookup.get(norm) ||
    lookup.get(`/${norm}`) ||
    lookup.get(base) ||
    lookup.get(norm.toLowerCase()) ||
    lookup.get(base.toLowerCase()) ||
    src
  );
}

export interface ResolvedLocalCourseRuntime {
  guideBundle: CourseGuideBundle;
  questions: ExamQuestion[];
  videos: VideoTopicItem[];
}

export function resolveLocalCourseRuntime(
  record: LocalCourseRecord
): ResolvedLocalCourseRuntime {
  const lookup = buildImageUrlLookup(record.id, record.images || {});

  const guideBundle: CourseGuideBundle = {
    courseId: record.id,
    courseName: record.manifest.name,
    docs: (record.guideBundle?.docs || []).map((doc) => ({
      ...doc,
      chapters: (doc.chapters || []).map((ch) => ({
        ...ch,
        sections: (ch.sections || []).map((sec) => ({
          ...sec,
          blocks: (sec.blocks || []).map((blk) =>
            blk.type === 'img' && blk.src
              ? { ...blk, src: resolveImgSrc(blk.src, lookup) }
              : blk
          ),
        })),
      })),
    })),
  };

  const questions: ExamQuestion[] = (record.questions || []).map((q) => ({
    ...q,
    courseId: record.id,
    stemImages: q.stemImages?.map((img) => ({
      ...img,
      src: resolveImgSrc(img.src, lookup),
    })),
    answerImages: q.answerImages?.map((img) => ({
      ...img,
      src: resolveImgSrc(img.src, lookup),
    })),
  }));

  const videos: VideoTopicItem[] = [...(record.videos || [])];

  return { guideBundle, questions, videos };
}

/**
 * Export a locally stored course back into a portable, standard `.zip` Course Package v1
 * that classmates can import in 3 seconds on any browser.
 */
export async function exportLocalCourseAsZip(record: LocalCourseRecord): Promise<Blob> {
  const zip = new JSZip();

  const manifestObj = {
    protocol: 'study-course-package/v1',
    id: record.manifest.id,
    name: record.manifest.name,
    shortName: record.manifest.shortName || record.manifest.name,
    searchPlaceholder: record.manifest.searchPlaceholder || '',
    defaultGuideCount: record.guideBundle?.docs?.length || 0,
    questionCount: record.questions?.length || 0,
    bigTopicCategories: record.manifest.bigTopicCategories || [],
    defaultGroupMode: record.manifest.defaultGroupMode || 'chapter',
  };

  zip.file('manifest.json', JSON.stringify(manifestObj, null, 2));
  zip.file(
    'course.json',
    JSON.stringify(
      {
        courseId: record.id,
        courseName: record.manifest.name,
        docs: record.guideBundle?.docs || [],
      },
      null,
      2
    )
  );
  zip.file(
    'quizzes.json',
    JSON.stringify(
      {
        courseId: record.id,
        questionCount: record.questions?.length || 0,
        questions: record.questions || [],
      },
      null,
      2
    )
  );
  if (record.videos && record.videos.length > 0) {
    zip.file(
      'videos.json',
      JSON.stringify(
        {
          courseId: record.id,
          itemCount: record.videos.length,
          items: record.videos,
        },
        null,
        2
      )
    );
  }

  const imgEntries = Object.entries(record.images || {});
  if (imgEntries.length > 0) {
    const imgFolder = zip.folder('images');
    imgEntries.forEach(([key, blob]) => {
      const base = key.replace(/\\/g, '/').split('/').pop() || key;
      if (imgFolder && blob instanceof Blob) {
        imgFolder.file(base, blob);
      }
    });
  }

  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
