import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, PlayCircle, Search, Video, X } from 'lucide-react';
import { VideoTopicItem } from '../types/study';
import { renderInlineRichText } from '../utils/readableText';

export type { VideoTopicItem };

export interface VideoHubPanelProps {
  courseId: string;
  courseName: string;
  items: VideoTopicItem[];
  loading?: boolean;
  selectedChapter?: string;
}

export const VideoHubPanel: React.FC<VideoHubPanelProps> = ({
  courseId,
  courseName,
  items: allItems,
  loading = false,
  selectedChapter,
}) => {
  const [search, setSearch] = useState<string>('');
  useEffect(() => {
    setSearch('');
  }, [courseId]);

  const items = useMemo(() => {
    const byChapter =
      selectedChapter && selectedChapter !== '全部'
        ? allItems.filter((it) => it.chapter === selectedChapter)
        : allItems;
    const q = search.trim().toLowerCase();
    if (!q) return byChapter;
    return byChapter.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.chapter.toLowerCase().includes(q) ||
        it.tip.toLowerCase().includes(q) ||
        it.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [allItems, selectedChapter, search]);

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <Video className="w-4 h-4 text-indigo-600" />
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              《{courseName}》单考点专精视频库（共 {allItems.length} 个细分计算 / 画图考点）
            </h2>
            <p className="text-[11.5px] text-stone-500">
              按考点精准检索 B 站 / 抖音讲解视频
            </p>
          </div>
        </div>
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜考点关键词…"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-500 focus:bg-white transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-stone-200/90 p-8 text-center text-xs text-stone-500">
          正在加载《{courseName}》单考点视频库…
        </div>
      ) : allItems.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200/90 p-8 text-center text-xs text-stone-500">
          《{courseName}》暂未配置单考点视频索引。
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-stone-200/90 p-8 text-center text-xs text-stone-500">
          未匹配到包含「{search}」的视频专题，请清空搜索词查看全部 {allItems.length} 组视频。
        </div>
      ) : (
        <div className={`grid gap-3 ${items.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {items.map((item) => (
            <div
              key={item.chapter + item.tag + item.title}
              className="min-w-0 bg-white rounded-xl border border-stone-200/90 p-4 hover:border-stone-400 transition flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-stone-900 text-white text-[10.5px] font-medium">
                    {item.tag}
                  </span>
                  <span className="text-[11px] text-stone-500 font-medium">
                    {item.chapter}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-stone-900 leading-snug">
                  {renderInlineRichText(item.title)}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {item.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-[#FAF9F6] border border-stone-200/70 text-stone-600 text-[11px]"
                    >
                      {renderInlineRichText(kw)}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-stone-600 leading-relaxed border-l-2 border-stone-200 pl-2.5">
                  {renderInlineRichText(item.tip)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                <a
                  href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(item.bilibiliQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  B 站讲解
                  <ExternalLink className="w-3 h-3 text-stone-400" />
                </a>
                <a
                  href={`https://www.douyin.com/search/${encodeURIComponent(item.douyinQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-medium transition"
                >
                  抖音速懂
                  <ExternalLink className="w-3 h-3 text-stone-400" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
