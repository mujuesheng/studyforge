import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Cpu,
  Layers,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Info,
} from 'lucide-react';

type OsMode = 'cpu' | 'page';
type CpuAlgo = 'FCFS' | 'SJF' | 'RR';
type PageAlgo = 'FIFO' | 'LRU' | 'OPT';

interface ProcessDef {
  id: 'P1' | 'P2' | 'P3' | 'P4';
  arrival: number;
  burst: number;
  fill: string;
  stroke: string;
  text: string;
  badgeBg: string;
}

const PROCESSES: ProcessDef[] = [
  {
    id: 'P1',
    arrival: 0,
    burst: 5,
    fill: '#eef2ff',
    stroke: '#4f46e5',
    text: '#312e81',
    badgeBg: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  {
    id: 'P2',
    arrival: 1,
    burst: 3,
    fill: '#ecfdf5',
    stroke: '#10b981',
    text: '#065f46',
    badgeBg: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  {
    id: 'P3',
    arrival: 2,
    burst: 1,
    fill: '#fffbeb',
    stroke: '#f59e0b',
    text: '#92400e',
    badgeBg: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  {
    id: 'P4',
    arrival: 3,
    burst: 2,
    fill: '#f0f9ff',
    stroke: '#0284c7',
    text: '#075985',
    badgeBg: 'bg-sky-100 text-sky-700 border-sky-200',
  },
];

const PROC_MAP = new Map(PROCESSES.map((p) => [p.id, p]));
const TOTAL_TIME = 11;

interface GanttBlock {
  stepIndex: number; // 1-based
  pid: ProcessDef['id'];
  start: number;
  end: number;
  remainingAfter: number;
  readyQueueAfter: string[];
  reason: string;
}

const CPU_SCHEDULES: Record<CpuAlgo, GanttBlock[]> = {
  FCFS: [
    {
      stepIndex: 1,
      pid: 'P1',
      start: 0,
      end: 5,
      remainingAfter: 0,
      readyQueueAfter: ['P2', 'P3', 'P4'],
      reason: 't=0 时仅 P1 到达，非抢占一直运行完 5 个时间单位（期间 P2/P3/P4 陆续入队）。',
    },
    {
      stepIndex: 2,
      pid: 'P2',
      start: 5,
      end: 8,
      remainingAfter: 0,
      readyQueueAfter: ['P3', 'P4'],
      reason: 't=5 时就绪队列为 [P2, P3, P4]，按先来先服务选中最早到达的 P2 运行 3 单位。',
    },
    {
      stepIndex: 3,
      pid: 'P3',
      start: 8,
      end: 9,
      remainingAfter: 0,
      readyQueueAfter: ['P4'],
      reason: 't=8 时就绪队列为 [P3, P4]，选中队首 P3（到达时间 2）运行 1 单位。',
    },
    {
      stepIndex: 4,
      pid: 'P4',
      start: 9,
      end: 11,
      remainingAfter: 0,
      readyQueueAfter: [],
      reason: 't=9 时最后调度 P4 运行 2 单位，至 t=11 全部进程执行完毕！',
    },
  ],
  SJF: [
    {
      stepIndex: 1,
      pid: 'P1',
      start: 0,
      end: 5,
      remainingAfter: 0,
      readyQueueAfter: ['P3(1)', 'P4(2)', 'P2(3)'],
      reason: '易错点！t=0 只有 P1 到达且为“非抢占”SJF，因此 P1 必须先跑满 5 单位，中途不被短作业抢占。',
    },
    {
      stepIndex: 2,
      pid: 'P3',
      start: 5,
      end: 6,
      remainingAfter: 0,
      readyQueueAfter: ['P4(2)', 'P2(3)'],
      reason: 't=5 时 P2(3)、P3(1)、P4(2) 均已到达，比较服务时间最短的是 P3(1)，优先执行！',
    },
    {
      stepIndex: 3,
      pid: 'P4',
      start: 6,
      end: 8,
      remainingAfter: 0,
      readyQueueAfter: ['P2(3)'],
      reason: 't=6 时剩余就绪进程 P2(3) 与 P4(2)，服务时间更短的是 P4(2)，先运行 P4。',
    },
    {
      stepIndex: 4,
      pid: 'P2',
      start: 8,
      end: 11,
      remainingAfter: 0,
      readyQueueAfter: [],
      reason: 't=8 时仅剩长作业 P2(3)，运行至 t=11 结束（可见 SJF 显著降低了平均周转时间）。',
    },
  ],
  RR: [
    {
      stepIndex: 1,
      pid: 'P1',
      start: 0,
      end: 2,
      remainingAfter: 3,
      readyQueueAfter: ['P2(3)', 'P3(1)', 'P1(剩3)'],
      reason: 't=0 调度 P1 运行 q=2（剩余 3）；t=1 时 P2 到达、t=2 时 P3 到达先入队，随后被剥夺的 P1 排到队尾！',
    },
    {
      stepIndex: 2,
      pid: 'P2',
      start: 2,
      end: 4,
      remainingAfter: 1,
      readyQueueAfter: ['P3(1)', 'P1(剩3)', 'P4(2)', 'P2(剩1)'],
      reason: 't=2 取队首 P2 运行 q=2（剩余 1）；t=3 时新到达的 P4 先入队，t=4 时 P2 排到队尾。',
    },
    {
      stepIndex: 3,
      pid: 'P3',
      start: 4,
      end: 5,
      remainingAfter: 0,
      readyQueueAfter: ['P1(剩3)', 'P4(2)', 'P2(剩1)'],
      reason: 't=4 取队首 P3，只需 1 单位（< q=2），运行至 t=5 即提前完成退出系统！',
    },
    {
      stepIndex: 4,
      pid: 'P1',
      start: 5,
      end: 7,
      remainingAfter: 1,
      readyQueueAfter: ['P4(2)', 'P2(剩1)', 'P1(剩1)'],
      reason: 't=5 取队首 P1 再运行 q=2（剩余 1），时间片用完重新排至队尾。',
    },
    {
      stepIndex: 5,
      pid: 'P4',
      start: 7,
      end: 9,
      remainingAfter: 0,
      readyQueueAfter: ['P2(剩1)', 'P1(剩1)'],
      reason: 't=7 取队首 P4 运行 q=2，刚好执行完毕退出系统！',
    },
    {
      stepIndex: 6,
      pid: 'P2',
      start: 9,
      end: 10,
      remainingAfter: 0,
      readyQueueAfter: ['P1(剩1)'],
      reason: 't=9 取队首 P2，运行剩余的 1 单位，t=10 完成！',
    },
    {
      stepIndex: 7,
      pid: 'P1',
      start: 10,
      end: 11,
      remainingAfter: 0,
      readyQueueAfter: [],
      reason: 't=10 取最后队首 P1 运行最后 1 单位，t=11 全部进程结束！',
    },
  ],
};

// ---------------- PAGE REPLACEMENT ENGINE ----------------
const PAGE_SEQUENCE = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2];
const FRAME_COUNT = 3;

interface PageStepResult {
  step: number; // 1..13
  page: number;
  frames: (number | null)[];
  isFault: boolean;
  replacedSlot: number | null; // 0, 1, 2 if fault
  evictedPage: number | null;
  reason: string;
}

function simulatePageReplacement(algo: PageAlgo): PageStepResult[] {
  const frames: (number | null)[] = [null, null, null];
  const loadedAt: number[] = [-1, -1, -1];
  const lastUsedAt: number[] = [-1, -1, -1];
  const results: PageStepResult[] = [];

  for (let i = 0; i < PAGE_SEQUENCE.length; i++) {
    const step = i + 1;
    const page = PAGE_SEQUENCE[i];
    const hitIdx = frames.indexOf(page);

    if (hitIdx !== -1) {
      lastUsedAt[hitIdx] = step;
      results.push({
        step,
        page,
        frames: [...frames],
        isFault: false,
        replacedSlot: null,
        evictedPage: null,
        reason: `页面 ${page} 已在物理块 ${hitIdx + 1} 中，直接【命中】！${
          algo === 'LRU' ? `同时更新页面 ${page} 的最近访问时刻为第 ${step} 步。` : '无需调页与淘汰。'
        }`,
      });
      continue;
    }

    // Page fault: check for empty slot first
    const emptyIdx = frames.indexOf(null);
    if (emptyIdx !== -1) {
      frames[emptyIdx] = page;
      loadedAt[emptyIdx] = step;
      lastUsedAt[emptyIdx] = step;
      results.push({
        step,
        page,
        frames: [...frames],
        isFault: true,
        replacedSlot: emptyIdx,
        evictedPage: null,
        reason: `物理块 ${emptyIdx + 1} 为空，发生【缺页】并将页面 ${page} 直接装入空闲块 ${emptyIdx + 1}（无淘汰）。`,
      });
      continue;
    }

    // Need eviction
    let victimIdx = 0;
    let reason = '';

    if (algo === 'FIFO') {
      victimIdx = 0;
      for (let k = 1; k < FRAME_COUNT; k++) {
        if (loadedAt[k] < loadedAt[victimIdx]) victimIdx = k;
      }
      const victimPage = frames[victimIdx]!;
      const detail = frames
        .map((p, idx) => `页${p}(第${loadedAt[idx]}步入)`)
        .join('、');
      reason = `内存已满发生【缺页】！比较当前驻留页进入时刻：${detail} → 页面 ${victimPage} 最早进入内存，按 FIFO 淘汰页面 ${victimPage}，换入页面 ${page}。`;
    } else if (algo === 'LRU') {
      victimIdx = 0;
      for (let k = 1; k < FRAME_COUNT; k++) {
        if (lastUsedAt[k] < lastUsedAt[victimIdx]) victimIdx = k;
      }
      const victimPage = frames[victimIdx]!;
      const detail = frames
        .map((p, idx) => `页${p}(上次用@第${lastUsedAt[idx]}步)`)
        .join('、');
      reason = `内存已满发生【缺页】！向前看最近访问时刻：${detail} → 页面 ${victimPage} 最久未被使用，按 LRU 淘汰页面 ${victimPage}，换入页面 ${page}。`;
    } else {
      // OPT
      const nextUse: number[] = frames.map((p) => {
        const idx = PAGE_SEQUENCE.slice(i + 1).indexOf(p!);
        return idx === -1 ? Infinity : i + 2 + idx; // 1-based step number
      });
      victimIdx = 0;
      for (let k = 1; k < FRAME_COUNT; k++) {
        if (
          nextUse[k] > nextUse[victimIdx] ||
          (nextUse[k] === nextUse[victimIdx] && loadedAt[k] < loadedAt[victimIdx])
        ) {
          victimIdx = k;
        }
      }
      const victimPage = frames[victimIdx]!;
      const detail = frames
        .map((p, idx) =>
          nextUse[idx] === Infinity
            ? `页${p}(后续永不再用)`
            : `页${p}(下次@第${nextUse[idx]}步)`
        )
        .join('、');
      const tieNote =
        nextUse.filter((v) => v === nextUse[victimIdx]).length > 1
          ? '（并列最远/永不用，按先入先出选最老页）'
          : '';
      reason = `内存已满发生【缺页】！向后预看未来访问：${detail} → 淘汰最远才用到（或永不用）的页面 ${victimPage}${tieNote}，换入页面 ${page}。`;
    }

    const evictedPage = frames[victimIdx]!;
    frames[victimIdx] = page;
    loadedAt[victimIdx] = step;
    lastUsedAt[victimIdx] = step;

    results.push({
      step,
      page,
      frames: [...frames],
      isFault: true,
      replacedSlot: victimIdx,
      evictedPage,
      reason,
    });
  }

  return results;
}

// Gantt SVG coordinate mapping (viewBox 0 0 640 160)
const G_PAD_L = 44;
const G_PAD_R = 24;
const G_PLOT_W = 640 - G_PAD_L - G_PAD_R;
const gToX = (t: number) => G_PAD_L + (t / TOTAL_TIME) * G_PLOT_W;

export const OsInteractiveStudio: React.FC = () => {
  const [mode, setMode] = useState<OsMode>('cpu');

  // CPU mode state
  const [cpuAlgo, setCpuAlgo] = useState<CpuAlgo>('FCFS');
  const [cpuStep, setCpuStep] = useState<number>(1);

  // Page replacement state
  const [pageAlgo, setPageAlgo] = useState<PageAlgo>('FIFO');
  const [pageStep, setPageStep] = useState<number>(1);
  const [pageAutoPlaying, setPageAutoPlaying] = useState<boolean>(false);

  // Reset to Step 1 whenever switching scheduling or page replacement algorithms
  useEffect(() => {
    setCpuStep(1);
  }, [cpuAlgo]);

  useEffect(() => {
    setPageAutoPlaying(false);
    setPageStep(1);
  }, [pageAlgo]);

  const cpuBlocks = CPU_SCHEDULES[cpuAlgo];
  const visibleCpuBlocks = cpuBlocks.slice(0, cpuStep);
  const currentCpuBlock = visibleCpuBlocks[visibleCpuBlocks.length - 1];

  const pageResults = useMemo(() => simulatePageReplacement(pageAlgo), [pageAlgo]);
  const visiblePageResults = pageResults.slice(0, pageStep);
  const currentPageResult = visiblePageResults[visiblePageResults.length - 1];

  // Auto-play effect for Page Replacement
  useEffect(() => {
    if (!pageAutoPlaying || mode !== 'page') return;
    const timer = window.setInterval(() => {
      setPageStep((prev) => {
        if (prev >= PAGE_SEQUENCE.length) {
          setPageAutoPlaying(false);
          return PAGE_SEQUENCE.length;
        }
        return prev + 1;
      });
    }, 1100);
    return () => window.clearInterval(timer);
  }, [pageAutoPlaying, mode]);

  // Live CPU summary table rows
  const cpuSummaryRows = useMemo(() => {
    return PROCESSES.map((proc) => {
      const blocksForProc = visibleCpuBlocks.filter((b) => b.pid === proc.id);
      const executed = blocksForProc.reduce((sum, b) => sum + (b.end - b.start), 0);
      const finished = executed >= proc.burst;
      const finishTime = finished ? blocksForProc[blocksForProc.length - 1].end : null;
      const turnaround = finishTime !== null ? finishTime - proc.arrival : null;
      const weighted = turnaround !== null ? turnaround / proc.burst : null;
      return {
        proc,
        executed,
        finished,
        finishTime,
        turnaround,
        weighted,
      };
    });
  }, [visibleCpuBlocks]);

  const completedRows = cpuSummaryRows.filter((r) => r.finished);
  const avgTurnaround =
    completedRows.length > 0
      ? completedRows.reduce((s, r) => s + (r.turnaround ?? 0), 0) / completedRows.length
      : null;
  const avgWeighted =
    completedRows.length > 0
      ? completedRows.reduce((s, r) => s + (r.weighted ?? 0), 0) / completedRows.length
      : null;

  // Live Page Replacement stats
  const faultCount = visiblePageResults.filter((r) => r.isFault).length;
  const hitCount = visiblePageResults.length - faultCount;
  const faultRate =
    visiblePageResults.length > 0
      ? ((faultCount / visiblePageResults.length) * 100).toFixed(1)
      : '0.0';

  const handleCpuAlgoChange = (algo: CpuAlgo) => {
    setCpuAlgo(algo);
    setCpuStep(1);
  };

  const handlePageAlgoChange = (algo: PageAlgo) => {
    setPageAlgo(algo);
    setPageStep(1);
    setPageAutoPlaying(false);
  };

  const handleTogglePageAuto = () => {
    if (pageAutoPlaying) {
      setPageAutoPlaying(false);
    } else {
      if (pageStep >= PAGE_SEQUENCE.length) setPageStep(1);
      setPageAutoPlaying(true);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-white shadow-sm overflow-hidden">
      {/* Top Studio Header + 2-Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 bg-gradient-to-r from-indigo-50/85 via-white to-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              操作系统 · 两大必考画图与填表交互演练工坊
            </h3>
            <p className="text-xs text-slate-500">
              手把手拆解期末计算大题：CPU 调度甘特图 + 内存页面置换填表
            </p>
          </div>
        </div>

        {/* 2-Mode Switcher */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode('cpu');
              setPageAutoPlaying(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'cpu'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            CPU 调度甘特图
          </button>
          <button
            type="button"
            onClick={() => setMode('page')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'page'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            页面置换填表
          </button>
        </div>
      </div>

      {/* ==================== MODE 1: CPU SCHEDULING GANTT ==================== */}
      {mode === 'cpu' && (
        <div className="p-4 space-y-3.5">
          {/* Problem Statement Strip + Algorithm Pills + Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'FCFS', label: 'FCFS 先来先服务' },
                  { id: 'SJF', label: 'SJF 非抢占短作业优先' },
                  { id: 'RR', label: 'RR 时间片轮转 (q=2)' },
                ] as { id: CpuAlgo; label: string }[]
              ).map((item) => {
                const active = cpuAlgo === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleCpuAlgoChange(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Step Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCpuStep((s) => Math.max(1, s - 1))}
                disabled={cpuStep <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一步
              </button>
              <button
                type="button"
                onClick={() => setCpuStep((s) => Math.min(cpuBlocks.length, s + 1))}
                disabled={cpuStep >= cpuBlocks.length}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                下一步
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCpuStep(cpuBlocks.length)}
                disabled={cpuStep >= cpuBlocks.length}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                全部画出
              </button>
              <button
                type="button"
                onClick={() => setCpuStep(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置
              </button>
            </div>
          </div>

          {/* Input Process Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-600">题干进程：</span>
              {PROCESSES.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium ${p.badgeBg}`}
                >
                  <strong>{p.id}</strong>
                  <span className="opacity-80">
                    (到达 {p.arrival}, 服务 {p.burst})
                  </span>
                </span>
              ))}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              当前调度步：<strong className="text-indigo-600">{cpuStep}</strong> / {cpuBlocks.length}
            </span>
          </div>

          {/* SVG Gantt Chart (viewBox="0 0 640 160") */}
          <div className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2 sm:p-3">
            <svg
              viewBox="0 0 640 160"
              className="w-full h-auto select-none"
              role="img"
              aria-label={`CPU 调度甘特图：${cpuAlgo}`}
            >
              {/* Arrival markers row (t=0,1,2,3) */}
              {PROCESSES.map((p) => {
                const x = gToX(p.arrival);
                return (
                  <g key={`arr-${p.id}`}>
                    <rect
                      x={x - 21}
                      y="8"
                      width="42"
                      height="17"
                      rx="4"
                      fill={p.fill}
                      stroke={p.stroke}
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y="19.5"
                      textAnchor="middle"
                      fontSize="8.8"
                      fontWeight="700"
                      fill={p.text}
                    >
                      {p.id}到达
                    </text>
                    <line
                      x1={x}
                      y1="25"
                      x2={x}
                      y2="46"
                      stroke={p.stroke}
                      strokeWidth="1.2"
                      strokeDasharray="2.5 2"
                    />
                    <polygon points={`${x - 3},42 ${x + 3},42 ${x},47`} fill={p.stroke} />
                  </g>
                );
              })}

              {/* Legend on top right */}
              <text x="616" y="21" textAnchor="end" fontSize="9.5" fontWeight="600" fill="#64748b">
                算法：{cpuAlgo === 'FCFS' ? 'FCFS 先来先服务' : cpuAlgo === 'SJF' ? 'SJF 非抢占短作业优先' : 'RR 时间片轮转 (q=2)'}
              </text>

              {/* Empty Gantt Rail */}
              <rect
                x={G_PAD_L}
                y="49"
                width={G_PLOT_W}
                height="56"
                rx="6"
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="1.2"
              />

              {/* Vertical unit grid lines 0..11 */}
              {Array.from({ length: TOTAL_TIME + 1 }, (_, t) => {
                const x = gToX(t);
                return (
                  <g key={`grid-${t}`}>
                    {t > 0 && t < TOTAL_TIME && (
                      <line
                        x1={x}
                        y1="49"
                        x2={x}
                        y2="105"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                    )}
                    <line x1={x} y1="112" x2={x} y2="119" stroke="#94a3b8" strokeWidth="1.2" />
                    <text
                      x={x}
                      y="133"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={
                        visibleCpuBlocks.some((b) => b.start === t || b.end === t) ? '700' : '400'
                      }
                      fill={
                        visibleCpuBlocks.some((b) => b.start === t || b.end === t)
                          ? '#4f46e5'
                          : '#94a3b8'
                      }
                    >
                      {t}
                    </text>
                  </g>
                );
              })}

              {/* Horizontal Time Axis */}
              <line
                x1={G_PAD_L}
                y1="114"
                x2={640 - G_PAD_R + 6}
                y2="114"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <polygon
                points={`${640 - G_PAD_R + 4},110 ${640 - G_PAD_R + 11},114 ${640 - G_PAD_R + 4},118`}
                fill="#475569"
              />
              <text
                x={640 - G_PAD_R + 8}
                y="151"
                textAnchor="end"
                fontSize="9.5"
                fontWeight="600"
                fill="#475569"
              >
                时间 t
              </text>
              <text
                x={G_PAD_L - 8}
                y="80"
                textAnchor="end"
                fontSize="9.5"
                fontWeight="700"
                fill="#475569"
              >
                CPU
              </text>

              {/* Drawn Gantt Blocks */}
              {visibleCpuBlocks.map((block, idx) => {
                const p = PROC_MAP.get(block.pid)!;
                const x = gToX(block.start) + 1.5;
                const w = gToX(block.end) - gToX(block.start) - 3;
                const isLatest = idx === visibleCpuBlocks.length - 1;
                return (
                  <g key={`blk-${block.stepIndex}`}>
                    <rect
                      x={x}
                      y="52"
                      width={w}
                      height="50"
                      rx="5"
                      fill={p.fill}
                      stroke={p.stroke}
                      strokeWidth={isLatest ? 2.5 : 1.6}
                    />
                    <text
                      x={x + w / 2}
                      y="74"
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="800"
                      fill={p.text}
                    >
                      {block.pid}
                    </text>
                    <text
                      x={x + w / 2}
                      y="92"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill={p.stroke}
                    >
                      {block.start}→{block.end}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Current Step Scheduling Explanation & Ready Queue */}
          {currentCpuBlock && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-indigo-800 mr-1.5">
                    第 {currentCpuBlock.stepIndex} 步（{currentCpuBlock.pid} [{currentCpuBlock.start},{' '}
                    {currentCpuBlock.end}]）：
                  </span>
                  {currentCpuBlock.reason}
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-medium">本步后就绪队列：</span>
                {currentCpuBlock.readyQueueAfter.length === 0 ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold">
                    空（全部完成）
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 font-mono font-semibold">
                    [{currentCpuBlock.readyQueueAfter.join(' → ')}]
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Live-Computed Summary Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[560px] text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 whitespace-nowrap">
                  <th className="py-2 px-3 font-semibold">进程</th>
                  <th className="py-2 px-3 font-semibold text-center">到达时间</th>
                  <th className="py-2 px-3 font-semibold text-center">服务时间</th>
                  <th className="py-2 px-3 font-semibold text-center">完成时间</th>
                  <th className="py-2 px-3 font-semibold text-center">
                    周转时间 T = 完成 - 到达
                  </th>
                  <th className="py-2 px-3 font-semibold text-center">
                    带权周转时间 W = T / 服务
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {cpuSummaryRows.map((row) => {
                  const isActiveRow = currentCpuBlock?.pid === row.proc.id;
                  return (
                    <tr
                      key={row.proc.id}
                      className={isActiveRow ? 'bg-indigo-50/40' : undefined}
                    >
                      <td className="py-2 px-3 font-bold">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] ${row.proc.badgeBg}`}
                        >
                          {row.proc.id}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-700">
                        {row.proc.arrival}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-slate-700">
                        {row.proc.burst}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold">
                        {row.finished ? (
                          <span className="text-slate-900">{row.finishTime}</span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">
                            进行中 ({row.executed}/{row.proc.burst})
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold">
                        {row.turnaround !== null ? (
                          <span className="text-indigo-700">{row.turnaround}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold">
                        {row.weighted !== null ? (
                          <span className="text-emerald-700">{row.weighted.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50/90 border-t border-slate-200 font-semibold text-slate-800">
                  <td colSpan={4} className="py-2.5 px-3 text-right">
                    {completedRows.length === PROCESSES.length
                      ? '全部完成 · 平均指标：'
                      : `已完结 ${completedRows.length}/${PROCESSES.length} 个进程 · 当前平均：`}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-indigo-700">
                    平均 T = {avgTurnaround !== null ? avgTurnaround.toFixed(2) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-emerald-700">
                    平均 W = {avgWeighted !== null ? avgWeighted.toFixed(2) : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ==================== MODE 2: PAGE REPLACEMENT TABLE ==================== */}
      {mode === 'page' && (
        <div className="p-4 space-y-3.5">
          {/* Algorithm Pills + Playback Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'FIFO', label: 'FIFO 先进先出' },
                  { id: 'LRU', label: 'LRU 最近最久未使用' },
                  { id: 'OPT', label: 'OPT 最佳置换' },
                ] as { id: PageAlgo; label: string }[]
              ).map((item) => {
                const active = pageAlgo === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePageAlgoChange(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPageAutoPlaying(false);
                  setPageStep((s) => Math.max(1, s - 1));
                }}
                disabled={pageStep <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一步
              </button>
              <button
                type="button"
                onClick={() => {
                  setPageAutoPlaying(false);
                  setPageStep((s) => Math.min(PAGE_SEQUENCE.length, s + 1));
                }}
                disabled={pageStep >= PAGE_SEQUENCE.length}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                下一步
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePageAuto}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  pageAutoPlaying
                    ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                {pageAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {pageAutoPlaying ? '暂停演示' : '自动演示'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPageAutoPlaying(false);
                  setPageStep(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置
              </button>
            </div>
          </div>

          {/* Live KPI Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-600">
              <span>
                经典考题访问串（3 个物理块）：
                <strong className="font-mono text-slate-900 ml-1">
                  {PAGE_SEQUENCE.join(', ')}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" />
                缺页：{faultCount} 次
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                命中：{hitCount} 次
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold font-mono">
                缺页率：{faultCount}/{visiblePageResults.length} = {faultRate}%
              </span>
            </div>
          </div>

          {/* 13-Column Memory Frame Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[620px] text-xs text-center border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-2 px-2.5 text-left font-semibold text-slate-600 w-24 border-r border-slate-200">
                    步骤 / 访问页
                  </th>
                  {PAGE_SEQUENCE.map((pg, idx) => {
                    const colStep = idx + 1;
                    const isCurrent = colStep === pageStep;
                    const isFilled = colStep <= pageStep;
                    return (
                      <th key={`hdr-${colStep}`} className="p-1 border-r border-slate-100 last:border-r-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPageAutoPlaying(false);
                            setPageStep(colStep);
                          }}
                          title={`跳至第 ${colStep} 步`}
                          className={`w-full py-1 rounded-lg flex flex-col items-center transition cursor-pointer ${
                            isCurrent
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : isFilled
                              ? 'bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100'
                              : 'text-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          <span className="text-[9px] opacity-80">#{colStep}</span>
                          <span className="text-sm font-extrabold font-mono">{pg}</span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[0, 1, 2].map((slotIdx) => (
                  <tr key={`frame-${slotIdx}`}>
                    <td className="py-2.5 px-2.5 text-left font-semibold text-slate-600 bg-slate-50/60 border-r border-slate-200">
                      物理块 {slotIdx + 1}
                    </td>
                    {pageResults.map((res) => {
                      const isFilled = res.step <= pageStep;
                      const isCurrent = res.step === pageStep;
                      const val = res.frames[slotIdx];
                      const wasJustLoaded = isFilled && res.isFault && res.replacedSlot === slotIdx;
                      const isHitCell = isFilled && !res.isFault && val === res.page;
                      return (
                        <td
                          key={`cell-${slotIdx}-${res.step}`}
                          className={`py-2 px-1 font-mono text-sm font-bold border-r border-slate-100 last:border-r-0 transition ${
                            !isFilled
                              ? 'bg-slate-50/30 text-slate-200'
                              : wasJustLoaded
                              ? isCurrent
                                ? 'bg-rose-100 text-rose-800 ring-2 ring-inset ring-rose-400'
                                : 'bg-rose-50/80 text-rose-700'
                              : isHitCell
                              ? isCurrent
                                ? 'bg-emerald-100 text-emerald-800 ring-2 ring-inset ring-emerald-400'
                                : 'bg-emerald-50/70 text-emerald-700'
                              : isCurrent
                              ? 'bg-indigo-50/40 text-slate-800'
                              : 'text-slate-700'
                          }`}
                        >
                          {isFilled ? (val !== null ? val : '—') : '·'}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Status Row: 缺页 vs 命中 */}
                <tr className="bg-slate-50/70 border-t border-slate-200">
                  <td className="py-2 px-2.5 text-left font-semibold text-slate-600 border-r border-slate-200">
                    缺页 / 命中
                  </td>
                  {pageResults.map((res) => {
                    const isFilled = res.step <= pageStep;
                    if (!isFilled) {
                      return (
                        <td key={`st-${res.step}`} className="py-2 px-1 text-slate-300 border-r border-slate-100 last:border-r-0">
                          —
                        </td>
                      );
                    }
                    return (
                      <td
                        key={`st-${res.step}`}
                        className="py-1.5 px-0.5 border-r border-slate-100 last:border-r-0"
                      >
                        {res.isFault ? (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                            缺页
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                            命中
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Current Step Eviction Explanation Card */}
          {currentPageResult && (
            <div
              className={`rounded-xl border p-3.5 ${
                currentPageResult.isFault
                  ? 'border-rose-200 bg-rose-50/60'
                  : 'border-emerald-200 bg-emerald-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${
                      currentPageResult.isFault
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {currentPageResult.isFault ? '缺页置换' : '内存命中'}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-900">
                    第 {currentPageResult.step} 步：请求访问页面 {currentPageResult.page}
                    {currentPageResult.evictedPage !== null && (
                      <span className="ml-2 text-rose-700">
                        （淘汰页 {currentPageResult.evictedPage} → 换入页 {currentPageResult.page}）
                      </span>
                    )}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  点击表头任意列可跳转复盘
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {currentPageResult.reason}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
