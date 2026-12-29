import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FileCode2,
  FolderPlus,
  HardDrive,
  Library,
  Search,
  X,
} from 'lucide-react';
import { CourseManifestItem } from '../types/study';

export interface CourseSwitcherDropdownProps {
  courses: CourseManifestItem[];
  currentCourse: CourseManifestItem;
  countByCourse: Record<string, number>;
  onSelectCourse: (courseId: string) => void;
  onOpenImportModal: (initialTab?: 'import' | 'protocol' | 'manage') => void;
}

export const CourseSwitcherDropdown: React.FC<CourseSwitcherDropdownProps> = ({
  courses,
  currentCourse,
  countByCourse,
  onSelectCourse,
  onOpenImportModal,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const { builtIn, local } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (c: CourseManifestItem) => {
      if (!q) return true;
      return `${c.name} ${c.shortName || ''} ${c.id} ${c.searchPlaceholder || ''}`
        .toLowerCase()
        .includes(q);
    };
    return {
      builtIn: courses.filter((c) => !c.isLocal && match(c)),
      local: courses.filter((c) => !!c.isLocal && match(c)),
    };
  }, [courses, query]);

  const totalLocalCount = useMemo(() => courses.filter((c) => c.isLocal).length, [courses]);
  const activeCount = countByCourse[currentCourse.id] ?? currentCourse.questionCount ?? 0;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer max-w-[210px] sm:max-w-[280px] ${
          open
            ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
            : 'bg-stone-100/90 text-stone-900 border-stone-200/80 hover:bg-stone-100 hover:border-stone-300'
        }`}
        title={`切换学科（当前：${currentCourse.name}）`}
      >
        <span className="truncate font-semibold">
          {currentCourse.shortName || currentCourse.name}
        </span>
        {currentCourse.isLocal && (
          <span
            className={`px-1.5 py-0.2 rounded text-[10px] font-medium shrink-0 ${
              open ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-100 text-amber-800'
            }`}
          >
            本地
          </span>
        )}
        <span
          className={`hidden sm:inline text-[11px] tabular-nums shrink-0 ${
            open ? 'text-stone-300' : 'text-stone-400'
          }`}
        >
          {activeCount}题
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${
            open ? 'rotate-180 text-stone-300' : 'text-stone-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="fixed left-3 right-3 top-[58px] w-auto sm:absolute sm:left-0 sm:right-auto sm:top-auto sm:mt-2 sm:w-[440px] bg-white rounded-xl border border-stone-200/95 shadow-[0_16px_44px_rgba(28,25,23,0.14)] overflow-hidden z-50"
        >
          {/* Search Bar */}
          <div className="p-2.5 border-b border-stone-100 bg-[#FAF9F6]">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`搜索全部 ${courses.length} 门课程（支持名称或关键词）…`}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-stone-200 rounded-lg text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-stone-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  aria-label="清空搜索"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Course Lists */}
          <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3">
            {/* Local Imported Courses Section */}
            <div>
              <div className="flex items-center justify-between px-1 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                  <HardDrive className="w-3 h-3 text-amber-600" />
                  <span>本地导入课程（{totalLocalCount}）</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenImportModal(totalLocalCount > 0 ? 'manage' : 'import');
                  }}
                  className="text-[11px] font-medium text-stone-600 hover:text-stone-900 underline underline-offset-2 cursor-pointer"
                >
                  {totalLocalCount > 0 ? '管理 / 导出' : '去导入'}
                </button>
              </div>

              {local.length > 0 ? (
                <div className={`grid gap-1.5 ${local.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {local.map((c) => {
                    const active = c.id === currentCourse.id;
                    const qCount = countByCourse[c.id] ?? c.questionCount ?? 0;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCourse(c.id);
                          setOpen(false);
                        }}
                        className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                          active
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-amber-50/40 text-stone-800 border-amber-200/70 hover:bg-amber-50 hover:border-amber-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate flex items-center gap-1">
                            <span className="truncate">{c.shortName || c.name}</span>
                          </div>
                          <div
                            className={`text-[10.5px] tabular-nums mt-0.5 ${
                              active ? 'text-stone-300' : 'text-stone-500'
                            }`}
                          >
                            {qCount} 题 · 本地
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />}
                      </button>
                    );
                  })}
                </div>
              ) : totalLocalCount === 0 ? (
                <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50/60 px-3 py-2 text-[11px] text-stone-500 leading-relaxed">
                  暂无本地课程。用你本地的任意 AI 按协议转换资料与习题，即可一键上传导入并自动分类。
                </div>
              ) : (
                <div className="px-2 py-1 text-[11px] text-stone-400">未匹配到本地课程</div>
              )}
            </div>

            {/* Built-in Courses Section */}
            <div>
              <div className="flex items-center justify-between px-1 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                  <Library className="w-3 h-3 text-stone-500" />
                  <span>内置学科（{builtIn.length}）</span>
                </span>
              </div>
              {builtIn.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {builtIn.map((c) => {
                    const active = c.id === currentCourse.id;
                    const qCount = countByCourse[c.id] ?? c.questionCount ?? 0;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCourse(c.id);
                          setOpen(false);
                        }}
                        className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                          active
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-800 border-stone-200/80 hover:bg-stone-50 hover:border-stone-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">
                            {c.shortName || c.name}
                          </div>
                          <div
                            className={`text-[10.5px] tabular-nums mt-0.5 ${
                              active ? 'text-stone-300' : 'text-stone-400'
                            }`}
                          >
                            {qCount} 题
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-2 py-2 text-xs text-stone-400 text-center">
                  未找到匹配的内置课程
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="p-2.5 border-t border-stone-100 bg-[#FAF9F6] flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenImportModal('import');
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>一键导入课程包</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenImportModal('protocol');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 text-xs font-medium hover:bg-stone-50 hover:text-stone-900 transition cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 text-stone-500" />
              <span>AI 转换协议</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
