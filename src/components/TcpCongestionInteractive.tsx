import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  Zap,
} from 'lucide-react';

interface StepInfo {
  step: number;
  shortLabel: string;
  title: string;
  formulaNote: string;
  tip: string;
  accent: 'slate' | 'indigo' | 'emerald' | 'rose' | 'amber';
}

const STEPS: StepInfo[] = [
  {
    step: 1,
    shortLabel: '坐标轴与阈值',
    title: '第 1 步：画坐标轴与初始慢开始阈值虚线',
    formulaNote: '初始参数：cwnd = 1 MSS，ssthresh = 16 MSS',
    tip: '绘图技巧：横轴标“传输轮次 RTT（0~26）”，纵轴标“拥塞窗口 cwnd（MSS）”，先用水平虚线画出 ssthresh = 16，防止后续慢开始画过界！',
    accent: 'slate',
  },
  {
    step: 2,
    shortLabel: '慢开始翻倍',
    title: '第 2 步：慢开始阶段（RTT 1→5，指数增长）',
    formulaNote: 'cwnd：1 → 2 → 4 → 8 → 16（撞线转入拥塞避免）',
    tip: '得分要点：每过 1 个 RTT 窗口翻倍，曲线呈上凸折线；到达 RTT=5、cwnd=16 时用红点标出拐点，下一轮绝不能翻倍到 32！',
    accent: 'indigo',
  },
  {
    step: 3,
    shortLabel: '拥塞避免 +1',
    title: '第 3 步：拥塞避免阶段（RTT 5→13，线性增长）',
    formulaNote: 'cwnd：16 → 17 → … → 24（每轮仅 +1 MSS）',
    tip: '得分要点：过拐点后斜率变缓为直线（每次 +1），匀速爬升至 RTT=13 的峰值 cwnd = 24。',
    accent: 'emerald',
  },
  {
    step: 4,
    shortLabel: '超时归 1 重来',
    title: '第 4 步：RTT=13 发生超时 Timeout（新 ssthresh = 12）',
    formulaNote: '新 ssthresh = 24/2 = 12，cwnd 骤降为 1 → 2 → 4 → 8 → 12',
    tip: '头号易错点：重新慢开始到 RTT=17（cwnd=8）后，下一轮 RTT=18 必须停在新阈值 12，严禁翻倍越界画到 16！随后线性增至 16。',
    accent: 'rose',
  },
  {
    step: 5,
    shortLabel: '3-ACK 快恢复',
    title: '第 5 步：cwnd=16 收到 3 个冗余 ACK 快恢复（不归 1！）',
    formulaNote: '新 ssthresh = 16/2 = 8，cwnd 直接设为 8 → 9 → 10 → 11',
    tip: '区分必考：3 个冗余 ACK 属于轻度丢包，触发快重传+快恢复，cwnd 直接减半到 8 并立即执行拥塞避免（+1 线性增长），千万别画回 1！',
    accent: 'amber',
  },
];

// Coordinate mapping for viewBox 0 0 620 260
const PAD_LEFT = 54;
const PAD_RIGHT = 24;
const PAD_TOP = 24;
const PAD_BOTTOM = 42;
const PLOT_W = 620 - PAD_LEFT - PAD_RIGHT;
const PLOT_H = 260 - PAD_TOP - PAD_BOTTOM;
const MAX_RTT = 26;
const MAX_CWND = 26;

const toX = (rtt: number) => PAD_LEFT + (rtt / MAX_RTT) * PLOT_W;
const toY = (cwnd: number) => PAD_TOP + PLOT_H - (cwnd / MAX_CWND) * PLOT_H;

const toPath = (pts: [number, number][]) =>
  pts.map(([r, c], idx) => `${idx === 0 ? 'M' : 'L'} ${toX(r).toFixed(1)} ${toY(c).toFixed(1)}`).join(' ');

const SLOW_START_1: [number, number][] = [
  [1, 1],
  [2, 2],
  [3, 4],
  [4, 8],
  [5, 16],
];

const CONGESTION_AVOID_1: [number, number][] = [
  [5, 16],
  [6, 17],
  [7, 18],
  [8, 19],
  [9, 20],
  [10, 21],
  [11, 22],
  [12, 23],
  [13, 24],
];

const TIMEOUT_RECOVERY: [number, number][] = [
  [13, 24],
  [14, 1],
  [15, 2],
  [16, 4],
  [17, 8],
  [18, 12],
];

const LINEAR_AFTER_TIMEOUT: [number, number][] = [
  [18, 12],
  [19, 13],
  [20, 14],
  [21, 15],
  [22, 16],
];

const FAST_RECOVERY: [number, number][] = [
  [22, 16],
  [23, 8],
  [24, 9],
  [25, 10],
  [26, 11],
];

const Y_TICKS = [0, 4, 8, 12, 16, 20, 24];
const X_TICKS = [0, 1, 5, 10, 13, 16, 18, 22, 26];

export const TcpCongestionInteractive: React.FC = () => {
  const [step, setStep] = useState<number>(1);
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= 5) {
          setAutoPlaying(false);
          return 5;
        }
        return prev + 1;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [autoPlaying]);

  const currentInfo = STEPS[step - 1];

  const handleToggleAuto = () => {
    if (autoPlaying) {
      setAutoPlaying(false);
    } else {
      if (step >= 5) setStep(1);
      setAutoPlaying(true);
    }
  };

  const handleReset = () => {
    setAutoPlaying(false);
    setStep(1);
  };

  const accentBadgeClass: Record<StepInfo['accent'], string> = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              交互式分步绘图演示：TCP 拥塞控制曲线（cwnd vs RTT）
            </h4>
            <p className="text-xs text-slate-500">
              5 步手把手拆解期末 12 分必考画图大题，拒绝拐点越界与快恢复误归 1
            </p>
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAutoPlaying(false);
              setStep((s) => Math.max(1, s - 1));
            }}
            disabled={step <= 1}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            上一步
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoPlaying(false);
              setStep((s) => Math.min(5, s + 1));
            }}
            disabled={step >= 5}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap shrink-0"
          >
            下一步
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleAuto}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
              autoPlaying
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            {autoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlaying ? '暂停演示' : '自动演示'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="重置至第 1 步"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置
          </button>
        </div>
      </div>

      {/* Step selector pills */}
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-slate-50/70 border-b border-slate-100">
        {STEPS.map((s) => {
          const active = s.step === step;
          const passed = s.step < step;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => {
                setAutoPlaying(false);
                setStep(s.step);
              }}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer border ${
                active
                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                  : passed
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                  active
                    ? 'bg-white text-indigo-700'
                    : passed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {s.step}
              </span>
              <span className={active ? 'text-white' : undefined}>{s.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Responsive SVG Canvas */}
      <div className="p-3 sm:p-4 bg-white">
        <div className="w-full rounded-xl border border-slate-100 bg-slate-50/50 p-2">
          <svg
            viewBox="0 0 620 274"
            className="w-full h-auto select-none"
            role="img"
            aria-label="TCP拥塞控制曲线 cwnd 随 RTT 变化交互图"
          >
            <defs>
              <marker
                id="axisArrow"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
              </marker>
            </defs>

            {/* Stage background highlights */}
            {step >= 2 && (
              <rect
                x={toX(1)}
                y={PAD_TOP}
                width={toX(5) - toX(1)}
                height={PLOT_H}
                fill="#eef2ff"
                opacity="0.65"
              />
            )}
            {step >= 3 && (
              <rect
                x={toX(5)}
                y={PAD_TOP}
                width={toX(13) - toX(5)}
                height={PLOT_H}
                fill="#ecfdf5"
                opacity="0.65"
              />
            )}
            {step >= 4 && (
              <rect
                x={toX(13)}
                y={PAD_TOP}
                width={toX(22) - toX(13)}
                height={PLOT_H}
                fill="#fff1f2"
                opacity="0.45"
              />
            )}
            {step >= 5 && (
              <rect
                x={toX(22)}
                y={PAD_TOP}
                width={toX(26) - toX(22)}
                height={PLOT_H}
                fill="#fffbeb"
                opacity="0.7"
              />
            )}

            {/* Horizontal grid lines */}
            {Y_TICKS.map((val) => {
              const y = toY(val);
              return (
                <g key={`y-${val}`}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={620 - PAD_RIGHT}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth={val === 0 ? 0 : 1}
                    strokeDasharray={val === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Vertical RTT ticks */}
            {X_TICKS.map((rtt) => {
              const x = toX(rtt);
              return (
                <g key={`x-${rtt}`}>
                  <line
                    x1={x}
                    y1={toY(0)}
                    x2={x}
                    y2={toY(0) + 5}
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={toY(0) + 17}
                    textAnchor="middle"
                    fontSize="10"
                    fill={
                      (step >= 2 && rtt === 5) ||
                      (step >= 4 && (rtt === 13 || rtt === 18)) ||
                      (step >= 5 && rtt === 22)
                        ? '#4f46e5'
                        : '#64748b'
                    }
                    fontWeight={
                      rtt === 5 || rtt === 13 || rtt === 18 || rtt === 22 ? '700' : '400'
                    }
                  >
                    {rtt}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={PAD_LEFT}
              y1={toY(0)}
              x2={620 - PAD_RIGHT + 8}
              y2={toY(0)}
              stroke="#475569"
              strokeWidth="1.6"
              markerEnd="url(#axisArrow)"
            />
            <line
              x1={PAD_LEFT}
              y1={toY(0)}
              x2={PAD_LEFT}
              y2={PAD_TOP - 10}
              stroke="#475569"
              strokeWidth="1.6"
              markerEnd="url(#axisArrow)"
            />

            {/* Axis Titles */}
            <text
              x={PAD_LEFT - 6}
              y={13}
              textAnchor="start"
              fontSize="10.5"
              fontWeight="600"
              fill="#334155"
            >
              cwnd (MSS)
            </text>
            <text
              x={620 - PAD_RIGHT}
              y={264}
              textAnchor="end"
              fontSize="10.5"
              fontWeight="600"
              fill="#334155"
            >
              传输轮次 RTT
            </text>

            {/* Step 1: Initial ssthresh = 16 dashed line */}
            <g>
              <line
                x1={PAD_LEFT}
                y1={toY(16)}
                x2={step >= 4 ? toX(13) : 620 - PAD_RIGHT}
                y2={toY(16)}
                stroke="#f59e0b"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              <rect
                x={PAD_LEFT + 6}
                y={toY(16) - 18}
                width="106"
                height="15"
                rx="4"
                fill="#fffbeb"
                stroke="#fcd34d"
              />
              <text
                x={PAD_LEFT + 11}
                y={toY(16) - 7.5}
                fontSize="9.5"
                fontWeight="600"
                fill="#b45309"
              >
                初始 ssthresh = 16
              </text>
            </g>

            {/* Step 2: Slow Start (RTT 1->5) */}
            {step >= 2 && (
              <g>
                <path
                  d={toPath(SLOW_START_1)}
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {SLOW_START_1.map(([r, c]) => (
                  <circle
                    key={`ss1-${r}`}
                    cx={toX(r)}
                    cy={toY(c)}
                    r={r === 5 ? 5 : 3.2}
                    fill={r === 5 ? '#f43f5e' : '#4f46e5'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                ))}
                {/* Inflection callout at (5, 16) */}
                <text
                  x={toX(3)}
                  y={toY(10.5)}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#4338ca"
                  textAnchor="middle"
                >
                  慢开始
                </text>
                <text
                  x={toX(3)}
                  y={toY(8.3)}
                  fontSize="8.5"
                  fill="#6366f1"
                  textAnchor="middle"
                >
                  (×2 翻倍)
                </text>
                <rect
                  x={toX(5) + 8}
                  y={toY(16) + 6}
                  width="68"
                  height="16"
                  rx="4"
                  fill="#fff1f2"
                  stroke="#fda4af"
                />
                <text
                  x={toX(5) + 42}
                  y={toY(16) + 17}
                  fontSize="9"
                  fontWeight="700"
                  fill="#be123c"
                  textAnchor="middle"
                >
                  拐点 (5, 16)
                </text>
              </g>
            )}

            {/* Step 3: Congestion Avoidance (RTT 5->13) */}
            {step >= 3 && (
              <g>
                <path
                  d={toPath(CONGESTION_AVOID_1)}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle
                  cx={toX(13)}
                  cy={toY(24)}
                  r="4.5"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text
                  x={toX(9)}
                  y={toY(22.4)}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#047857"
                  textAnchor="middle"
                >
                  拥塞避免 (+1/RTT)
                </text>
                <text
                  x={toX(13)}
                  y={toY(24) - 8}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#0f172a"
                  textAnchor="middle"
                >
                  (13, 24)
                </text>
              </g>
            )}

            {/* Step 4: Timeout at RTT=13 -> ssthresh=12, cwnd=1 -> 12 -> 16 */}
            {step >= 4 && (
              <g>
                {/* New ssthresh = 12 dashed line */}
                <line
                  x1={toX(13)}
                  y1={toY(12)}
                  x2={step >= 5 ? toX(22) : 620 - PAD_RIGHT}
                  y2={toY(12)}
                  stroke="#f43f5e"
                  strokeWidth="1.5"
                  strokeDasharray="5 3"
                />
                <rect
                  x={toX(14.0)}
                  y={toY(12) - 18}
                  width="82"
                  height="15"
                  rx="4"
                  fill="#fff1f2"
                  stroke="#fda4af"
                />
                <text
                  x={toX(14.0) + 41}
                  y={toY(12) - 7.5}
                  fontSize="8.8"
                  fontWeight="700"
                  fill="#be123c"
                  textAnchor="middle"
                >
                  新 ssthresh = 12
                </text>

                {/* Sudden drop dashed guide */}
                <line
                  x1={toX(13)}
                  y1={toY(24)}
                  x2={toX(14)}
                  y2={toY(1)}
                  stroke="#f43f5e"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                {/* Timeout badge */}
                <rect
                  x={toX(13) + 6}
                  y={toY(24) - 2}
                  width="68"
                  height="16"
                  rx="4"
                  fill="#f43f5e"
                />
                <text
                  x={toX(13) + 40}
                  y={toY(24) + 9}
                  fontSize="9"
                  fontWeight="700"
                  fill="#ffffff"
                  textAnchor="middle"
                >
                  超时 Timeout
                </text>

                {/* Re-slow-start 1->2->4->8->12 */}
                <path
                  d={toPath(TIMEOUT_RECOVERY.slice(1))}
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {TIMEOUT_RECOVERY.slice(1).map(([r, c]) => (
                  <circle
                    key={`ss2-${r}`}
                    cx={toX(r)}
                    cy={toY(c)}
                    r={r === 18 || r === 14 ? 4.5 : 3}
                    fill={r === 18 ? '#f43f5e' : r === 14 ? '#f43f5e' : '#4f46e5'}
                    stroke="#ffffff"
                    strokeWidth="1.4"
                  />
                ))}

                {/* No overshoot callout at (18, 12) */}
                <rect
                  x={toX(18) - 38}
                  y={toY(12) + 8}
                  width="86"
                  height="16"
                  rx="4"
                  fill="#fff1f2"
                  stroke="#fda4af"
                />
                <text
                  x={toX(18) + 5}
                  y={toY(12) + 19}
                  fontSize="8.8"
                  fontWeight="700"
                  fill="#be123c"
                  textAnchor="middle"
                >
                  (18, 12) 不越界!
                </text>

                {/* Linear climb 12 -> 16 */}
                <path
                  d={toPath(LINEAR_AFTER_TIMEOUT)}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.5"
                />
                <circle
                  cx={toX(22)}
                  cy={toY(16)}
                  r="4.2"
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text
                  x={toX(22)}
                  y={toY(16) - 8}
                  fontSize="9"
                  fontWeight="700"
                  fill="#b45309"
                  textAnchor="middle"
                >
                  (22, 16)
                </text>
              </g>
            )}

            {/* Step 5: 3-DupACK Fast Recovery -> ssthresh=8, cwnd=8 -> 11 */}
            {step >= 5 && (
              <g>
                {/* New ssthresh = 8 dashed line */}
                <line
                  x1={toX(22)}
                  y1={toY(8)}
                  x2={620 - PAD_RIGHT}
                  y2={toY(8)}
                  stroke="#f59e0b"
                  strokeWidth="1.6"
                  strokeDasharray="5 3"
                />
                <text
                  x={toX(24.3)}
                  y={toY(8) + 13}
                  fontSize="8.8"
                  fontWeight="700"
                  fill="#b45309"
                  textAnchor="middle"
                >
                  新 ssthresh=8
                </text>

                {/* Fast recovery drop 16 -> 8 */}
                <line
                  x1={toX(22)}
                  y1={toY(16)}
                  x2={toX(23)}
                  y2={toY(8)}
                  stroke="#f59e0b"
                  strokeWidth="2.2"
                  strokeDasharray="4 3"
                />
                <rect
                  x={toX(22) - 42}
                  y={toY(16) - 34}
                  width="82"
                  height="16"
                  rx="4"
                  fill="#f59e0b"
                />
                <text
                  x={toX(22) - 1}
                  y={toY(16) - 23}
                  fontSize="8.8"
                  fontWeight="700"
                  fill="#ffffff"
                  textAnchor="middle"
                >
                  3个冗余ACK
                </text>

                {/* Linear growth from 8 */}
                <path
                  d={toPath(FAST_RECOVERY.slice(1))}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                {FAST_RECOVERY.slice(1).map(([r, c]) => (
                  <circle
                    key={`fr-${r}`}
                    cx={toX(r)}
                    cy={toY(c)}
                    r={r === 23 ? 4.8 : 3.2}
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                ))}
                <text
                  x={toX(24.5)}
                  y={toY(12.2)}
                  fontSize="9"
                  fontWeight="700"
                  fill="#b45309"
                  textAnchor="middle"
                >
                  快恢复(不归1)
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Instructional Caption Card */}
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${accentBadgeClass[currentInfo.accent]}`}
              >
                {currentInfo.step === 4 ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : currentInfo.step === 5 ? (
                  <Zap className="w-3.5 h-3.5" />
                ) : null}
                STEP {currentInfo.step} / 5
              </span>
              <span className="text-sm font-semibold text-slate-900">{currentInfo.title}</span>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-indigo-700">
              {currentInfo.formulaNote}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{currentInfo.tip}</p>
        </div>
      </div>
    </div>
  );
};
