import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crop,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Grid,
  Layers,
  MapPin,
  Play,
  Presentation,
  RotateCcw,
  Target,
  Trash2,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { AnswerDisplayMode, AnswerExplanationPanel } from './AnswerExplanationPanel';
import { StemFiguresStrip } from './StemFiguresStrip';
import {
  MobileFloatingMenuButton,
  MobileLeftDrawer,
  MobileSlimTriggerBar,
} from './MobileLeftDrawer';
import { BigTopicCategoryRule, ExamQuestion, GuideJumpTarget, QuestionType, SlideJumpTarget } from '../types/study';
import {
  evaluateQuestionStatus,
  getAdaptiveOptionGridClass,
  getNormalizedChapter,
  gradeFillBlankAnswer,
  ImmersiveExamSession,
  isMultiAnswerMatch,
  isOptionMatch,
  isWrongBookEntryActive,
  parseMultiAnswerLetters,
  QUIZ_PROGRESS_STORAGE_KEY,
  QUIZ_VIEW_STORAGE_KEY,
  SelfGradeStatus,
  sortChapterLabels,
  stripOptionLetterPrefix,
  WrongBookMap,
} from '../utils/quizStorage';
import { renderInlineRichText, renderReadableBlocks, stripMarkdownForSnippet } from '../utils/readableText';

export interface QuizJumpOrigin {
  courseId: string;
  courseName: string;
  questionId: string;
  questionLabel: string;
  indexLabel: string;
}

export interface CleanQuizStudioProps {
  courseId: string;
  courseName: string;
  bigTopicCategories?: BigTopicCategoryRule[];
  defaultGroupMode?: 'chapter' | 'paper' | 'source';
  isLocalCourse?: boolean;
  onOpenFigureCrop?: (questionId: string) => void;
  examBank: ExamQuestion[];
  wrongBook: WrongBookMap;
  answerMode: AnswerDisplayMode;
  onChangeAnswerMode: (mode: AnswerDisplayMode) => void;
  pausedSession: ImmersiveExamSession | null;
  onRecordWrong: (questionId: string) => void;
  onAddManualWrong: (questionId: string) => void;
  onMarkMasteredAfterWrong: (questionId: string) => void;
  onDismissWrong: (questionId: string) => void;
  onOpenCustomExam: () => void;
  onResumePausedExam: () => void;
  onJumpToPpt: (target: SlideJumpTarget, origin?: QuizJumpOrigin) => void;
  onJumpToGuide: (target: GuideJumpTarget, origin?: QuizJumpOrigin) => void;
  onNotify: (msg: string) => void;
}

const TriCount: React.FC<{ pass: number; fail: number; total: number; onDark?: boolean }> = ({
  pass,
  fail,
  total,
  onDark = false,
}) => (
  <span
    className={`font-mono text-[10.5px] font-medium tabular-nums shrink-0 inline-flex items-center ${
      onDark ? 'bg-white/12 px-1.5 py-0.5 rounded' : ''
    }`}
    title={`通过 ${pass} / 错误 ${fail} / 总计 ${total}`}
  >
    <span className={onDark ? 'text-emerald-300' : 'text-emerald-700'}>{pass}</span>
    <span className={onDark ? 'text-stone-500 mx-[1.5px]' : 'text-stone-300 mx-[1.5px]'}>/</span>
    <span className={onDark ? 'text-rose-300' : 'text-rose-600'}>{fail}</span>
    <span className={onDark ? 'text-stone-500 mx-[1.5px]' : 'text-stone-300 mx-[1.5px]'}>/</span>
    <span className={onDark ? 'text-stone-300' : 'text-stone-400'}>{total}</span>
  </span>
);

interface SavedQuizProgress {
  userAnswers: Record<string, string>;
  multiDrafts: Record<string, string[]>;
  revealedIds: Record<string, boolean>;
  draftAnswers: Record<string, string>;
  selfGrades: Record<string, SelfGradeStatus>;
  aiGrades: Record<string, string>;
}

const DEFAULT_EXPANDED_GROUPS: Record<string, boolean> = {
  往年真题专栏: true,
  老师作业原题: true,
  官方考纲母题: true,
  智慧树习题: true,
  考点模拟练习: false,
  经典教材母题: false,
};

const OS_BIG_TOPIC_ORDER = [
  '专项1 · PV 同步互斥与并发',
  '专项2 · 死锁与银行家算法',
  '专项3 · 进程状态与 CPU 调度',
  '专项4 · 内存分页与多级页表',
  '专项5 · 页面置换与缺页率',
  '专项6 · 文件系统（混合索引/成组/dup）',
  '专项7 · 磁盘寻址与 I/O 缓冲',
] as const;

type OsBigTopicName = (typeof OS_BIG_TOPIC_ORDER)[number];

function getOsBigTopic(q: ExamQuestion): OsBigTopicName {
  const id = q.id;
  const ch = q.chapter || '';
  const combined = `${ch} ${q.knowledgePoint || ''}`;

  // 1. Exact explicit chapter tags for our 28 practice variants
  if (ch.includes('大题专项 · PV')) return '专项1 · PV 同步互斥与并发';
  if (ch.includes('大题专项 · 死锁')) return '专项2 · 死锁与银行家算法';
  if (ch.includes('大题专项 · CPU 调度')) return '专项3 · 进程状态与 CPU 调度';
  if (ch.includes('大题专项 · 内存分页')) return '专项4 · 内存分页与多级页表';
  if (ch.includes('大题专项 · 页面置换')) return '专项5 · 页面置换与缺页率';
  if (ch.includes('大题专项 · 文件系统')) return '专项6 · 文件系统（混合索引/成组/dup）';
  if (ch.includes('大题专项 · 磁盘') || ch.includes('大题专项 · I/O')) return '专项7 · 磁盘寻址与 I/O 缓冲';

  // 2. Exact ID overrides for multi-topic / special big questions
  if (id === 'os-big-7') return '专项6 · 文件系统（混合索引/成组/dup）';
  if (id === 'os-big-5') return '专项4 · 内存分页与多级页表';
  if (id === 'os-big-6') return '专项5 · 页面置换与缺页率';
  if (id === 'os-hw-01' || id === 'os-big-1') return '专项3 · 进程状态与 CPU 调度';

  // 3. Domain-priority matching (disk before file/schedule; TLB/EAT before page-fault)
  if (/磁盘|大容量存储器|寻道|柱面|磁道|扇区|三维坐标|单缓冲|双缓冲|I\/O\s*缓冲/.test(combined)) {
    return '专项7 · 磁盘寻址与 I/O 缓冲';
  }
  if (/PV|进程同步|同步互斥|理发师|独木桥|单行桥|和尚|面包店|自行车|博物馆|货架|前驱图|哲学家/.test(combined)) {
    return '专项1 · PV 同步互斥与并发';
  }
  if (/死锁|银行家|RAG/.test(combined)) {
    return '专项2 · 死锁与银行家算法';
  }
  if (/调度|甘特图|HRRN|SRTF|SJF|时间片|外设\s*D1/.test(combined)) {
    return '专项3 · 进程状态与 CPU 调度';
  }
  if (/TLB|EAT|快表|多级页表|段式|段页式|动态分区|位示图分配/.test(combined)) {
    return '专项4 · 内存分页与多级页表';
  }
  if (/置换|缺页|Belady|Clock|OPT|FIFO|LRU|按行.*按列|顺序访问.*1~1000/.test(combined)) {
    return '专项5 · 页面置换与缺页率';
  }
  if (/文件|FILE_x|混合索引|FAT|i-node|隐式链接|FCB|成组链接|dup|lseek/.test(combined)) {
    return '专项6 · 文件系统（混合索引/成组/dup）';
  }
  return '专项4 · 内存分页与多级页表';
}

const CN_BIG_TOPIC_ORDER = [
  '★★ 类01 · 时延与分组流水线',
  '★ 类02 · 奈氏与香农公式',
  '★ 类03 · CDMA 码片与编码',
  '类04 · CRC 模2异或除法',
  '★ 类05 · PPP 零比特与透明传输',
  '★★ 类06 · CSMA/CD 与最短帧长',
  '★★ 类07 · 交换机自学习与 VLAN 广播域',
  '★★ 类08 · IPv4 分片与校验和',
  '★★ 类09 · VLSM 子网与 CIDR 聚合',
  '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  '★ 类12 · NAT/NAPT 与多播 MAC',
  '★ 类13 · ARQ 窗口与 UDP 伪首部',
  '★ 类14 · TCP 握手挥手与 RTO',
  '★ 类15 · TCP 滑动窗口三指针',
  '★★ 类16 · TCP 拥塞控制演进',
  '★ 类17 · HTTP RTT 与 DNS 迭代',
  '★ 类18 · WLAN 802.11 四地址',
] as const;

type CnBigTopicName = (typeof CN_BIG_TOPIC_ORDER)[number];

const CN_BIG_ID_MAP: Record<string, CnBigTopicName> = {
  'cn-hw-1_10': '★★ 类01 · 时延与分组流水线',
  'cn-hw-1_28': '★★ 类01 · 时延与分组流水线',
  'cn-hw-1_34': '★★ 类01 · 时延与分组流水线',
  'cn-scope-01': '★★ 类01 · 时延与分组流水线',
  'cn-scope-02': '★★ 类01 · 时延与分组流水线',
  'cn-scope-03': '★★ 类01 · 时延与分组流水线',
  'cn-prac-01': '★★ 类01 · 时延与分组流水线',
  'cn-prac-04': '★★ 类01 · 时延与分组流水线',
  'cn-hw-2_7': '★ 类02 · 奈氏与香农公式',
  'cn-hw-2_8': '★ 类02 · 奈氏与香农公式',
  'cn-hw-2_9': '★ 类02 · 奈氏与香农公式',
  'cn-scope-05': '★ 类02 · 奈氏与香农公式',
  'cn-prac-02': '★ 类02 · 奈氏与香农公式',
  'cn-hw-2_16': '★ 类03 · CDMA 码片与编码',
  'cn-scope-04': '★ 类03 · CDMA 码片与编码',
  'cn-scope-06': '★ 类03 · CDMA 码片与编码',
  'cn-scope-07': '★ 类03 · CDMA 码片与编码',
  'cn-prac-03': '★ 类03 · CDMA 码片与编码',
  'cn-hw-3_7': '类04 · CRC 模2异或除法',
  'cn-scope-08': '类04 · CRC 模2异或除法',
  'cn-prac-05': '类04 · CRC 模2异或除法',
  'cn-hw-3_10': '★ 类05 · PPP 零比特与透明传输',
  'cn-scope-09': '★ 类05 · PPP 零比特与透明传输',
  'cn-prac-08': '★ 类05 · PPP 零比特与透明传输',
  'cn-hw-3_20': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-scope-10': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-scope-11': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-prac-06': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-hw-3_33': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-scope-12': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-scope-13': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-prac-07': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-prac-29': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-hw-4_15': '★★ 类08 · IPv4 分片与校验和',
  'cn-scope-14': '★★ 类08 · IPv4 分片与校验和',
  'cn-prac-09': '★★ 类08 · IPv4 分片与校验和',
  'cn-prac-12': '★★ 类08 · IPv4 分片与校验和',
  'cn-hw-4_25': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-hw-4_31': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-hw-4_37': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-hw-4_65': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-scope-15': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-prac-10': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-prac-11': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-hw-4_48': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-scope-16': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-scope-17': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-prac-14': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-prac-17': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-prac-30': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-scope-18': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-prac-15': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-prac-16': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-scope-19': '★ 类12 · NAT/NAPT 与多播 MAC',
  'cn-prac-13': '★ 类12 · NAT/NAPT 与多播 MAC',
  'cn-hw-5_21': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-scope-20': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-scope-21': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-prac-20': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-hw-5_22': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-prac-18': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-prac-19': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-hw-5_61': '★ 类15 · TCP 滑动窗口三指针',
  'cn-scope-22': '★ 类15 · TCP 滑动窗口三指针',
  'cn-prac-21': '★ 类15 · TCP 滑动窗口三指针',
  'cn-hw-5_35': '★★ 类16 · TCP 拥塞控制演进',
  'cn-hw-5_36': '★★ 类16 · TCP 拥塞控制演进',
  'cn-scope-23': '★★ 类16 · TCP 拥塞控制演进',
  'cn-prac-22': '★★ 类16 · TCP 拥塞控制演进',
  'cn-prac-23': '★★ 类16 · TCP 拥塞控制演进',
  'cn-prac-24': '★★ 类16 · TCP 拥塞控制演进',
  'cn-prac-25': '★★ 类16 · TCP 拥塞控制演进',
  'cn-scope-24': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-scope-25': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-prac-26': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-prac-27': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-scope-26': '★ 类18 · WLAN 802.11 四地址',
  'cn-prac-28': '★ 类18 · WLAN 802.11 四地址',
  // --- PAST-PAPER CN BIG QUESTIONS (AUTO-SYNCED) ---
  'cn-past-2008-big-01': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-past-2008-big-02': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2011-big-01': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-past-2011-big-02': '★★ 类08 · IPv4 分片与校验和',
  'cn-past-2012-big-01': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-past-2012-big-02': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2015-big-01': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2015-big-02': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-past-2017a-big-01': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2017a-big-02': '★★ 类01 · 时延与分组流水线',
  'cn-past-2017b-big-01': '★★ 类01 · 时延与分组流水线',
  'cn-past-2017b-big-02': '★★ 类08 · IPv4 分片与校验和',
  'cn-past-2018-big-01': '★ 类12 · NAT/NAPT 与多播 MAC',
  'cn-past-2018-big-02': '★ 类15 · TCP 滑动窗口三指针',
  'cn-past-2019-big-01': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2019-big-02': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-past-2020a-big-01': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2020a-big-02': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2020b-big-01': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-past-2020b-big-02': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2021a-big-01': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2021a-big-02': '★ 类15 · TCP 滑动窗口三指针',
  'cn-past-2023a-big-01': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-past-2023a-big-02': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2024mock-big-01': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2024mock-big-02': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2024sample-big-04': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2012b-big-02': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  // --- END PAST-PAPER CN BIG QUESTIONS ---
};

const CN_EXTRA_CALC_ID_MAP: Record<string, CnBigTopicName> = {
  'cn-sa-49': '★★ 类01 · 时延与分组流水线',
  'cn-past-2023a-sa-02': '★★ 类01 · 时延与分组流水线',
  'cn-past-2012-mcq-07': '★★ 类01 · 时延与分组流水线',
  'cn-mcq-ch1-04': '★★ 类01 · 时延与分组流水线',
  'cn-mcq-ch1-06': '★★ 类01 · 时延与分组流水线',
  'cn-past-2015-sa-11': '★ 类02 · 奈氏与香农公式',
  'cn-past-2018-sa-02': '★ 类02 · 奈氏与香农公式',
  'cn-past-2008-fill-02': '★ 类02 · 奈氏与香农公式',
  'cn-past-2011-fill-03': '★ 类02 · 奈氏与香农公式',
  'cn-past-2020b-mcq-03': '★ 类02 · 奈氏与香农公式',
  'cn-past-2023a-mcq-07': '★ 类02 · 奈氏与香农公式',
  'cn-past-2024mock-mcq-04': '★ 类02 · 奈氏与香农公式',
  'cn-past-2018-sa-03': '★ 类03 · CDMA 码片与编码',
  'cn-past-2023a-mcq-03': '★ 类03 · CDMA 码片与编码',
  'cn-past-2024mock-mcq-03': '★ 类03 · CDMA 码片与编码',
  'cn-past-2020b-sa-05': '★ 类03 · CDMA 码片与编码',
  'cn-mock-mcq-3': '★ 类03 · CDMA 码片与编码',
  'cn-fb-30': '★ 类03 · CDMA 码片与编码',
  'cn-past-2020b-fill-04': '类04 · CRC 模2异或除法',
  'cn-past-2021a-mcq-09': '类04 · CRC 模2异或除法',
  'jp-cn-ch3-baodian-q2': '类04 · CRC 模2异或除法',
  'cn-past-2011-fill-04': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2015-fill-02': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2017a-fill-01': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2018-fill-02': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2019-fill-04': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2023a-mcq-04': '★ 类05 · PPP 零比特与透明传输',
  'jp-cn-ch3-baodian-q4': '★ 类05 · PPP 零比特与透明传输',
  'cn-past-2008-sa-03': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2015-sa-07': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2017a-sa-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2020a-sa-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2020b-sa-02': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2024mock-sa-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2012b-sa-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2011-mcq-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-mock-mcq-4': '★★ 类06 · CSMA/CD 与最短帧长',
  'jp-cn-ch3-baodian-q6': '★★ 类06 · CSMA/CD 与最短帧长',
  'jp-cn-ch3-baodian-q8': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-fb-04': '★★ 类06 · CSMA/CD 与最短帧长',
  'cn-past-2019-sa-05': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-past-2021a-fill-06': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'jp-cn-ch3-baodian-q12': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'jp-cn-ch3-baodian-q16': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'jp-cn-ch3-baodian-q19': '★★ 类07 · 交换机自学习与 VLAN 广播域',
  'cn-fb-24': '★★ 类08 · IPv4 分片与校验和',
  'cn-past-2024mock-fill-07': '★★ 类08 · IPv4 分片与校验和',
  'cn-past-2019-sa-04': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2020b-sa-03': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2021a-sa-05': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2008-fill-05': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2011-fill-07': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2012-fill-04': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2012-fill-06': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2015-fill-01': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2015-fill-06': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2017a-fill-09': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2017b-fill-04': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2017b-fill-08': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2018-fill-07': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2019-fill-06': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2020a-fill-03': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2020b-fill-07': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2008-mcq-10': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2011-mcq-08': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2011-mcq-09': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2012-mcq-08': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2015-mcq-07': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2019-mcq-05': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2020b-mcq-07': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2023a-mcq-05': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2024mock-mcq-06': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2024mock-fill-05': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'jp-cn-ch4-baodian-q7': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'jp-cn-ch4-baodian-q8': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'jp-cn-ch4-baodian-q9': '★★ 类09 · VLSM 子网与 CIDR 聚合',
  'cn-past-2015-sa-09': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2017b-sa-01': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2011-mcq-11': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2012-mcq-02': '★★ 类10 · 最长前缀、静态路由与跨层 PDU',
  'cn-past-2017a-sa-06': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-past-2018-sa-06': '★★ 类11 · RIP 更新与 OSPF Dijkstra',
  'cn-mock-mcq-12': '★ 类12 · NAT/NAPT 与多播 MAC',
  'cn-past-2008-sa-02': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2008-fill-03': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2011-mcq-03': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2015-mcq-06': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2012b-sa-03': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2020a-fill-09': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2020b-mcq-04': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2020b-fill-05': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2021a-fill-08': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-mock-mcq-8': '★ 类13 · ARQ 窗口与 UDP 伪首部',
  'cn-past-2012-mcq-03': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-past-2012-mcq-04': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-past-2019-mcq-07': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-past-2023a-sa-06': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-past-2024mock-sa-05': '★ 类14 · TCP 握手挥手与 RTO',
  'cn-past-2012-fill-08': '★ 类15 · TCP 滑动窗口三指针',
  'cn-past-2018-fill-08': '★ 类15 · TCP 滑动窗口三指针',
  'cn-fb-08': '★ 类15 · TCP 滑动窗口三指针',
  'cn-past-2017a-sa-05': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2017b-sa-06': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2023a-sa-05': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2024mock-sa-06': '★★ 类16 · TCP 拥塞控制演进',
  'cn-past-2012-mcq-09': '★★ 类16 · TCP 拥塞控制演进',
  'jp-cn-ch5-baodian-q15': '★★ 类16 · TCP 拥塞控制演进',
  'jp-cn-ch5-baodian-q24': '★★ 类16 · TCP 拥塞控制演进',
  'jp-cn-ch5-baodian-q25': '★★ 类16 · TCP 拥塞控制演进',
  'cn-mcq-ch6-03': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-mcq-ch6-10': '★ 类17 · HTTP RTT 与 DNS 迭代',
  'cn-past-2015-sa-08': '★ 类18 · WLAN 802.11 四地址',
};

function getCnBigTopic(q: ExamQuestion): CnBigTopicName {
  if (CN_BIG_ID_MAP[q.id]) return CN_BIG_ID_MAP[q.id];
  if (CN_EXTRA_CALC_ID_MAP[q.id]) return CN_EXTRA_CALC_ID_MAP[q.id];
  const comb = `${q.chapter || ''} ${q.knowledgePoint || ''}`;
  if (/拥塞|cwnd|慢开始|ssthresh|快恢复|锯齿/.test(comb)) return '★★ 类16 · TCP 拥塞控制演进';
  if (/滑动窗口|P1\/P2\/P3|零窗口/.test(comb)) return '★ 类15 · TCP 滑动窗口三指针';
  if (/RTO|握手|挥手|回绕/.test(comb)) return '★ 类14 · TCP 握手挥手与 RTO';
  if (/ARQ|UDP|伪首部|端口/.test(comb)) return '★ 类13 · ARQ 窗口与 UDP 伪首部';
  if (/NAT|NAPT|多播|VPN/.test(comb)) return '★ 类12 · NAT/NAPT 与多播 MAC';
  if (/RIP|OSPF|Dijkstra|BGP/.test(comb)) return '★★ 类11 · RIP 更新与 OSPF Dijkstra';
  if (/最长前缀|路由表|静态路由|跨层|PDU|ARP|跨网段|ICMP/.test(comb)) return '★★ 类10 · 最长前缀、静态路由与跨层 PDU';
  if (/VLSM|CIDR|子网/.test(comb)) return '★★ 类09 · VLSM 子网与 CIDR 聚合';
  if (/分片|校验和|IPv4/.test(comb)) return '★★ 类08 · IPv4 分片与校验和';
  if (/交换机|自学习|VLAN|广播域|集线器|STP|虚电路/.test(comb)) return '★★ 类07 · 交换机自学习与 VLAN 广播域';
  if (/CSMA\/CD|争用期|最短|MAC 帧/.test(comb)) return '★★ 类06 · CSMA/CD 与最短帧长';
  if (/PPP|零比特|透明传输/.test(comb)) return '★ 类05 · PPP 零比特与透明传输';
  if (/CRC|模\s*2/.test(comb)) return '类04 · CRC 模2异或除法';
  if (/CDMA|编码|复用|介质/.test(comb)) return '★ 类03 · CDMA 码片与编码';
  if (/奈氏|香农|信噪比/.test(comb)) return '★ 类02 · 奈氏与香农公式';
  if (/WLAN|无线|802\.11|CSMA\/CA/.test(comb)) return '★ 类18 · WLAN 802.11 四地址';
  if (/HTTP|DNS|FTP|SMTP|WWW|应用层/.test(comb)) return '★ 类17 · HTTP RTT 与 DNS 迭代';
  return '★★ 类01 · 时延与分组流水线';
}

const SE_BIG_TOPIC_ORDER = [
  '专项1 · 数据流图（DFD）',
  '专项2 · UML 用例图',
  '专项3 · UML 类图',
  '专项4 · UML 顺序图',
  '专项5 · UML 状态图',
  '专项6 · UML 活动图',
  '专项7 · 白盒测试与逻辑覆盖',
  '专项8 · 黑盒测试方法',
  '专项9 · 软件设计与质量度量',
] as const;

type SeBigTopicName = (typeof SE_BIG_TOPIC_ORDER)[number];

function getSeBigTopic(q: ExamQuestion): SeBigTopicName {
  const ch = q.chapter || '';
  const comb = `${ch} ${q.knowledgePoint || ''}`;
  if (ch.includes('数据流图') || /DFD(?!\s*映射|\s*转)/.test(comb)) return '专项1 · 数据流图（DFD）';
  if (/用例图/.test(comb)) return '专项2 · UML 用例图';
  if (/类图/.test(comb)) return '专项3 · UML 类图';
  if (/顺序图/.test(comb)) return '专项4 · UML 顺序图';
  if (/状态图/.test(comb)) return '专项5 · UML 状态图';
  if (/活动图/.test(comb)) return '专项6 · UML 活动图';
  if (/白盒|基本路径|逻辑覆盖|控制流图/.test(comb)) return '专项7 · 白盒测试与逻辑覆盖';
  if (/黑盒|等价类|边界值|决策表|因果图/.test(comb)) return '专项8 · 黑盒测试方法';
  return '专项9 · 软件设计与质量度量';
}

type AllGroupMode = 'chapter' | 'paper' | 'source';

function getDefaultAllGroupMode(courseId: string): AllGroupMode {
  if (courseId === 'phys1' || courseId === 'math2') return 'paper';
  if (courseId === 'ds' || courseId === 'dl' || courseId === 'phys2' || courseId === 'math1') return 'chapter';
  return 'source';
}

function extractPaperGroup(q: ExamQuestion): string | null {
  const fields = [q.schoolBadge || '', q.chapter || '', q.knowledgePoint || ''];
  for (const raw of fields) {
    const s = raw.trim();
    if (!s) continue;
    // Match patterns like "2023级真题", "2019-2020真题", "2022-2023 A卷", "2019 期末真题", "2023-2024 模拟卷"
    const m = s.match(
      /(20\d{2}\s*[-–]\s*20\d{2}\s*(?:[ABab]\s*卷|模拟卷|样卷|真题|卷)?|20\d{2}\s*(?:级真题|期末真题|年真题|模拟卷))/
    );
    if (m) {
      return m[1].replace(/\s+/g, ' ').replace(/\s*[-–]\s*/g, '-').trim();
    }
  }
  return null;
}

function getPaperSortKey(label: string): number {
  const m = label.match(/(20\d{2})/);
  if (!m) return -1;
  const yr = parseInt(m[1], 10) * 10;
  if (/[Bb]\s*卷/.test(label)) return yr + 1;
  if (/[Aa]\s*卷/.test(label)) return yr + 2;
  if (/模拟/.test(label)) return yr + 3;
  return yr + 5;
}

function getPaperQuestionOrder(q: ExamQuestion): number {
  const typeOrder: Record<QuestionType, number> = {
    判断: 1000,
    单选: 2000,
    多选: 3000,
    填空: 4000,
    简答: 5000,
    综合大题: 6000,
  };
  const badge = `${q.schoolBadge || ''} ${q.id || ''}`;
  const numMatch = badge.match(/(?:#|第|-\s*|_)(\d{1,3})\b/);
  const num = numMatch ? parseInt(numMatch[1], 10) : 999;
  return (typeOrder[q.type] || 7000) + num;
}

function getCompactSidebarLabel(q: ExamQuestion): string {
  const kp = (q.knowledgePoint || '').trim();
  const stripped = kp
    .replace(/^第\d+章\s*[^·]+·\s*/, '')
    .replace(/^习题课\d+\s*·\s*/, '')
    .replace(/^考点\d+\s*·\s*/, '')
    .replace(
      /^(?:PPT原例\s*\d+|PV\s*变式|银行家算法变式|死锁综合|死锁检测|CPU\s*调度|多级页表专题\s*\d+|TLB\s*专题|动态分区|页面置换|第8章强化\s*\d+|磁盘调度\s*\d+|磁盘时间|磁盘三维坐标与位示图|流水线变式|物理层联立|CDMA\s*变式|时延对比|CRC\s*变式|CSMA\/CD\s*变式|交换机自学习|透明传输|IPv4\s*进阶|VLSM\s*变式|CIDR\s*聚合|IPv4\s*首部校验和|NAT\s*\/\s*NAPT|最长前缀匹配|RIP\s*更新表|OSPF\s*链路状态|跨网段转发全流程|RTO\s*估算|TCP\s*握手挥手|ARQ\s*窗口边界|TCP\s*滑动窗口|cwnd\s*双事件推演|慢开始耗时|双窗口联合|锯齿平均吞吐|HTTP\s*RTT\s*对比|DNS\s*查询全流程|WLAN\s*802\.11|DFD\s*建模\s*\d+|DFD\s*诊错与补全|用例图建模\s*\d+|类图建模\s*\d+|顺序图建模\s*\d+|状态图建模\s*\d+|活动图建模\s*\d+|白盒经典\s*\d+|黑盒经典\s*\d+|结构设计\s*\d+)\s*·\s*/,
      ''
    );
  if (q.type !== '综合大题' && q.type !== '简答') {
    const cleanStem = stripMarkdownForSnippet((q.stem || '').replace(/^【[^】]+】\s*/, ''));
    const stemSnippet = cleanStem.slice(0, 26);
    if (stemSnippet) return stemSnippet;
  }
  return stripMarkdownForSnippet(stripped || kp) || q.id;
}

function getMiniSourceBadge(q: ExamQuestion): { label: string; cls: string } {
  if (q.sourceTag === '往年真题专栏') {
    if (q.type === '综合大题') return { label: '真题大题', cls: 'bg-amber-100 text-amber-900 font-semibold' };
    if (q.type === '简答') return { label: '真题简答', cls: 'bg-rose-100 text-rose-800 font-semibold' };
    return { label: '真题选填', cls: 'bg-indigo-50 text-indigo-700 font-semibold' };
  }
  if (CN_EXTRA_CALC_ID_MAP[q.id]) {
    return q.type === '简答'
      ? { label: '简答计算', cls: 'bg-rose-50 text-rose-700 font-medium' }
      : { label: '选填计算', cls: 'bg-sky-50 text-sky-700 font-medium' };
  }
  if (q.schoolBadge === '★ PPT重中之重') return { label: 'PPT原例', cls: 'bg-amber-100 text-amber-900 font-semibold' };
  if (q.schoolBadge === '★ 每章TOP1必背') return { label: 'TOP1必背', cls: 'bg-rose-100 text-rose-800 font-semibold' };
  if (q.schoolBadge === '★ 40分简答核心') return { label: '40分核心', cls: 'bg-rose-100 text-rose-800 font-semibold' };
  if (q.sourceTag === '老师作业原题') return { label: '原题', cls: 'bg-stone-100 text-stone-600' };
  if (q.sourceTag === '官方考纲母题') return { label: '考纲', cls: 'bg-sky-50 text-sky-700' };
  if (q.sourceTag === '智慧树习题') return { label: '智慧树', cls: 'bg-teal-50 text-teal-700' };
  if (q.id.includes('-big-')) return { label: '压轴', cls: 'bg-amber-50 text-amber-800' };
  if (q.id.includes('-prac-')) return { label: '练手', cls: 'bg-emerald-50/80 text-emerald-700' };
  return { label: '模拟', cls: 'bg-stone-100/80 text-stone-500' };
}

interface SavedCourseView {
  selectedSource: '全部' | ExamQuestion['sourceTag'];
  selectedKp: string;
  selectedType: '全部' | QuestionType;
  selectedOsBigTopic?: string;
  allGroupMode?: AllGroupMode;
  selectedAllGroup?: string;
  onlyWrong: boolean;
  currentIndex: number;
  currentQuestionId?: string;
  expandedGroups?: Record<string, boolean>;
  sidebarScrollTop?: number;
  groupScrollTops?: Record<string, number>;
}

function loadQuizProgress(): SavedQuizProgress {
  const empty: SavedQuizProgress = {
    userAnswers: {},
    multiDrafts: {},
    revealedIds: {},
    draftAnswers: {},
    selfGrades: {},
    aiGrades: {},
  };
  try {
    const raw = window.localStorage.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      userAnswers: parsed?.userAnswers && typeof parsed.userAnswers === 'object' ? parsed.userAnswers : {},
      multiDrafts: parsed?.multiDrafts && typeof parsed.multiDrafts === 'object' ? parsed.multiDrafts : {},
      revealedIds: parsed?.revealedIds && typeof parsed.revealedIds === 'object' ? parsed.revealedIds : {},
      draftAnswers: parsed?.draftAnswers && typeof parsed.draftAnswers === 'object' ? parsed.draftAnswers : {},
      selfGrades: parsed?.selfGrades && typeof parsed.selfGrades === 'object' ? parsed.selfGrades : {},
      aiGrades: parsed?.aiGrades && typeof parsed.aiGrades === 'object' ? parsed.aiGrades : {},
    };
  } catch {
    return empty;
  }
}

function loadAllCourseViews(): Record<string, SavedCourseView> {
  try {
    const raw = window.localStorage.getItem(QUIZ_VIEW_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadCourseView(courseId: string, fallbackGroupMode?: AllGroupMode): SavedCourseView {
  const all = loadAllCourseViews();
  const saved = all[courseId];
  const defaultMode = fallbackGroupMode || getDefaultAllGroupMode(courseId);
  if (saved && typeof saved === 'object') {
    const rawSource = saved.selectedSource === ('本校原题' as string) ? '考点模拟练习' : saved.selectedSource;
    const savedExpanded =
      saved.expandedGroups && typeof saved.expandedGroups === 'object'
        ? { ...DEFAULT_EXPANDED_GROUPS, ...saved.expandedGroups }
        : { ...DEFAULT_EXPANDED_GROUPS };
    if (rawSource && rawSource !== '全部') {
      savedExpanded[rawSource] = true;
    }
    return {
      selectedSource: (rawSource || '全部') as '全部' | ExamQuestion['sourceTag'],
      selectedKp: saved.selectedKp || '全部',
      selectedType: saved.selectedType || '全部',
      selectedOsBigTopic: typeof saved.selectedOsBigTopic === 'string' ? saved.selectedOsBigTopic : '全部',
      allGroupMode:
        saved.allGroupMode === 'chapter' || saved.allGroupMode === 'paper' || saved.allGroupMode === 'source'
          ? saved.allGroupMode
          : defaultMode,
      selectedAllGroup: typeof saved.selectedAllGroup === 'string' ? saved.selectedAllGroup : '全部',
      onlyWrong: Boolean(saved.onlyWrong),
      currentIndex: typeof saved.currentIndex === 'number' && saved.currentIndex >= 0 ? saved.currentIndex : 0,
      currentQuestionId: typeof saved.currentQuestionId === 'string' ? saved.currentQuestionId : undefined,
      expandedGroups: savedExpanded,
      sidebarScrollTop: typeof saved.sidebarScrollTop === 'number' && saved.sidebarScrollTop >= 0 ? saved.sidebarScrollTop : undefined,
      groupScrollTops:
        saved.groupScrollTops && typeof saved.groupScrollTops === 'object'
          ? { ...saved.groupScrollTops }
          : undefined,
    };
  }
  return {
    selectedSource: '全部',
    selectedKp: '全部',
    selectedType: '全部',
    selectedOsBigTopic: '全部',
    allGroupMode: defaultMode,
    selectedAllGroup: '全部',
    onlyWrong: false,
    currentIndex: 0,
    expandedGroups: { ...DEFAULT_EXPANDED_GROUPS },
  };
}

export const CleanQuizStudio: React.FC<CleanQuizStudioProps> = ({
  courseId,
  courseName,
  bigTopicCategories,
  defaultGroupMode,
  isLocalCourse,
  onOpenFigureCrop,
  examBank,
  wrongBook,
  answerMode,
  onChangeAnswerMode,
  pausedSession,
  onRecordWrong,
  onAddManualWrong,
  onMarkMasteredAfterWrong,
  onDismissWrong,
  onOpenCustomExam,
  onResumePausedExam,
  onJumpToPpt,
  onJumpToGuide,
  onNotify,
}) => {
  // Restore persisted view & filter state for the current course immediately (0 flicker!)
  const initialViewRef = useRef<SavedCourseView>(loadCourseView(courseId, defaultGroupMode));
  const initialProgressRef = useRef<SavedQuizProgress>(loadQuizProgress());
  const pendingRestoreQidRef = useRef<string | undefined>(initialViewRef.current.currentQuestionId);
  const prevCourseIdRef = useRef<string>(courseId);

  // Structured left-tree selection
  const [selectedSource, setSelectedSource] = useState<'全部' | ExamQuestion['sourceTag']>(
    initialViewRef.current.selectedSource
  );
  const [selectedKp, setSelectedKp] = useState<string>(initialViewRef.current.selectedKp);
  const [selectedType, setSelectedType] = useState<'全部' | QuestionType>(initialViewRef.current.selectedType);
  const [selectedOsBigTopic, setSelectedOsBigTopic] = useState<string>(
    initialViewRef.current.selectedOsBigTopic || '全部'
  );
  const [allGroupMode, setAllGroupMode] = useState<AllGroupMode>(
    initialViewRef.current.allGroupMode || defaultGroupMode || getDefaultAllGroupMode(courseId)
  );
  const [selectedAllGroup, setSelectedAllGroup] = useState<string>(
    initialViewRef.current.selectedAllGroup || '全部'
  );
  const [onlyWrong, setOnlyWrong] = useState<boolean>(initialViewRef.current.onlyWrong);
  const [pinnedWrongIds, setPinnedWrongIds] = useState<string[]>([]);
  const [wrongChapterFilter, setWrongChapterFilter] = useState<string>('全部');
  const [wrongSortByCount, setWrongSortByCount] = useState<boolean>(true);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => initialViewRef.current.expandedGroups || { ...DEFAULT_EXPANDED_GROUPS }
  );

  // Preserve exact desktop left-sidebar & inner group scroll positions across jumps to Materials & back!
  const desktopSidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const desktopGroupScrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sidebarScrollTopRef = useRef<number>(initialViewRef.current.sidebarScrollTop ?? 0);
  const groupScrollTopsRef = useRef<Record<string, number>>(
    initialViewRef.current.groupScrollTops ? { ...initialViewRef.current.groupScrollTops } : {}
  );
  const needsSidebarRestoreRef = useRef<boolean>(true);

  // Compact UI controls
  const [currentIndex, setCurrentIndex] = useState<number>(initialViewRef.current.currentIndex);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  // Answering & grading states (hydrated synchronously from localStorage!)
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>(initialProgressRef.current.userAnswers);
  const [multiDrafts, setMultiDrafts] = useState<Record<string, string[]>>(initialProgressRef.current.multiDrafts);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>(initialProgressRef.current.revealedIds);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>(initialProgressRef.current.draftAnswers);
  const [selfGrades, setSelfGrades] = useState<Record<string, SelfGradeStatus>>(initialProgressRef.current.selfGrades);

  const courseQuestions = useMemo(
    () => examBank.filter((q) => q.courseId === courseId),
    [examBank, courseId]
  );

  const isFirstProgressRenderRef = useRef<boolean>(true);

  // Persist answering progress to localStorage ONLY on actual user mutations (never on mount)
  // so opening another tab never clobbers fresh progress saved elsewhere.
  useEffect(() => {
    if (isFirstProgressRenderRef.current) {
      isFirstProgressRenderRef.current = false;
      return;
    }
    try {
      const payload: SavedQuizProgress = {
        userAnswers,
        multiDrafts,
        revealedIds,
        draftAnswers,
        selfGrades,
        aiGrades: {},
      };
      window.localStorage.setItem(QUIZ_PROGRESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [userAnswers, multiDrafts, revealedIds, draftAnswers, selfGrades]);

  // Listen for cross-tab localStorage updates so multi-tab sessions stay in sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== QUIZ_PROGRESS_STORAGE_KEY || !e.newValue) return;
      try {
        const p = JSON.parse(e.newValue);
        if (p?.userAnswers) setUserAnswers(p.userAnswers);
        if (p?.multiDrafts) setMultiDrafts(p.multiDrafts);
        if (p?.revealedIds) setRevealedIds(p.revealedIds);
        if (p?.draftAnswers) setDraftAnswers(p.draftAnswers);
        if (p?.selfGrades) setSelfGrades(p.selfGrades);
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Restore saved filter & question position whenever switching course
  useEffect(() => {
    if (prevCourseIdRef.current === courseId) return;
    prevCourseIdRef.current = courseId;
    const saved = loadCourseView(courseId, defaultGroupMode);
    pendingRestoreQidRef.current = saved.currentQuestionId;
    setSelectedSource(saved.selectedSource);
    setSelectedKp(saved.selectedKp);
    setSelectedType(saved.selectedType);
    setSelectedOsBigTopic(saved.selectedOsBigTopic || '全部');
    setAllGroupMode(saved.allGroupMode || getDefaultAllGroupMode(courseId));
    setSelectedAllGroup(saved.selectedAllGroup || '全部');
    setOnlyWrong(saved.onlyWrong);
    setWrongChapterFilter('全部');
    setCurrentIndex(saved.currentIndex);
    setExpandedGroups(saved.expandedGroups || { ...DEFAULT_EXPANDED_GROUPS });
    sidebarScrollTopRef.current = saved.sidebarScrollTop ?? 0;
    groupScrollTopsRef.current = saved.groupScrollTops ? { ...saved.groupScrollTops } : {};
    needsSidebarRestoreRef.current = true;
    setSheetOpen(false);
  }, [courseId]);

  const getQuestionStatus = (q: ExamQuestion): 'mastered' | 'review' | 'unanswered' =>
    evaluateQuestionStatus(q, userAnswers, selfGrades);

  const isInWrongBook = (q: ExamQuestion): boolean => {
    if (onlyWrong && pinnedWrongIds.includes(q.id)) return true;
    const entry = wrongBook[q.id];
    if (entry?.dismissed) return false;
    if (isWrongBookEntryActive(entry)) return true;
    return getQuestionStatus(q) === 'review';
  };

  // Real-time 3-color stats (pass/fail/total) for whole course, source groups, and KPs
  const courseStats = useMemo(() => {
    let pass = 0;
    let fail = 0;
    courseQuestions.forEach((q) => {
      const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
      if (st === 'mastered') pass += 1;
      else if (st === 'review') fail += 1;
    });
    return { pass, fail, total: courseQuestions.length };
  }, [courseQuestions, userAnswers, selfGrades]);

  // Build structured Source -> KnowledgePoint tree with real-time pass/fail/total counts
  const sourceTree = useMemo(() => {
    const preferredOrder: ExamQuestion['sourceTag'][] = [
      '往年真题专栏',
      '老师作业原题',
      '官方考纲母题',
      '智慧树习题',
      '考点模拟练习',
      '经典教材母题',
      'AI同源变式题',
    ];
    type Bucket = { pass: number; fail: number; total: number };
    const groupMap = new Map<ExamQuestion['sourceTag'], Bucket & { kps: Map<string, Bucket> }>();
    courseQuestions.forEach((q) => {
      if (!groupMap.has(q.sourceTag)) {
        groupMap.set(q.sourceTag, { pass: 0, fail: 0, total: 0, kps: new Map() });
      }
      const g = groupMap.get(q.sourceTag)!;
      const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
      g.total += 1;
      if (st === 'mastered') g.pass += 1;
      else if (st === 'review') g.fail += 1;

      const kp = q.knowledgePoint?.trim() || '综合考点';
      if (!g.kps.has(kp)) g.kps.set(kp, { pass: 0, fail: 0, total: 0 });
      const kb = g.kps.get(kp)!;
      kb.total += 1;
      if (st === 'mastered') kb.pass += 1;
      else if (st === 'review') kb.fail += 1;
    });
    return preferredOrder
      .filter((tag) => groupMap.has(tag))
      .map((tag) => {
        const g = groupMap.get(tag)!;
        return {
          tag,
          pass: g.pass,
          fail: g.fail,
          count: g.total,
          kps: Array.from(g.kps.entries()).map(([name, b]) => ({
            name,
            pass: b.pass,
            fail: b.fail,
            count: b.total,
          })),
        };
      });
  }, [courseQuestions, userAnswers, selfGrades]);

  // Chapter-grouped & Paper-grouped trees for "全部" mode
  const chapterAllTree = useMemo(() => {
    const map = new Map<string, ExamQuestion[]>();
    courseQuestions.forEach((q) => {
      const ch = getNormalizedChapter(q);
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch)!.push(q);
    });
    const sorted = sortChapterLabels(
      Array.from(map.entries()).map(([name, list]) => ({ name, count: list.length }))
    );
    return sorted.map(({ name }) => {
      const list = map.get(name) || [];
      let pass = 0;
      let fail = 0;
      list.forEach((q) => {
        const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
        if (st === 'mastered') pass += 1;
        else if (st === 'review') fail += 1;
      });
      return { topic: name, pass, fail, count: list.length, questions: list };
    });
  }, [courseQuestions, userAnswers, selfGrades]);

  const paperAllTree = useMemo(() => {
    const map = new Map<string, ExamQuestion[]>();
    const otherList: ExamQuestion[] = [];
    courseQuestions.forEach((q) => {
      const pLabel = extractPaperGroup(q);
      if (pLabel) {
        if (!map.has(pLabel)) map.set(pLabel, []);
        map.get(pLabel)!.push(q);
      } else {
        otherList.push(q);
      }
    });
    const sortedPapers = Array.from(map.keys()).sort((a, b) => {
      const ka = getPaperSortKey(a);
      const kb = getPaperSortKey(b);
      if (ka !== kb) return kb - ka;
      return b.localeCompare(a, 'zh-CN');
    });
    const entries: { topic: string; pass: number; fail: number; count: number; questions: ExamQuestion[] }[] = [];
    const build = (topic: string, rawList: ExamQuestion[], sortByExamOrder: boolean) => {
      const list = sortByExamOrder
        ? [...rawList].sort((a, b) => getPaperQuestionOrder(a) - getPaperQuestionOrder(b))
        : rawList;
      let pass = 0;
      let fail = 0;
      list.forEach((q) => {
        const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
        if (st === 'mastered') pass += 1;
        else if (st === 'review') fail += 1;
      });
      entries.push({ topic, pass, fail, count: list.length, questions: list });
    };
    sortedPapers.forEach((name) => build(name, map.get(name) || [], true));
    if (otherList.length > 0 && sortedPapers.length > 0) {
      build('教材与考纲专项母题', otherList, false);
    }
    return entries;
  }, [courseQuestions, userAnswers, selfGrades]);

  const hasPaperMode = useMemo(() => {
    const realPaperGroups = paperAllTree.filter((g) => g.topic !== '教材与考纲专项母题');
    return (
      realPaperGroups.length >= 2 ||
      (realPaperGroups.length === 1 &&
        (realPaperGroups[0].count >= 10 || defaultGroupMode === 'paper' || Boolean(isLocalCourse)))
    );
  }, [paperAllTree, defaultGroupMode, isLocalCourse]);

  const effectiveAllGroupMode: AllGroupMode =
    allGroupMode === 'paper' && !hasPaperMode ? 'chapter' : allGroupMode;

  const activeAllGroupedTree =
    effectiveAllGroupMode === 'chapter'
      ? chapterAllTree
      : effectiveAllGroupMode === 'paper'
        ? paperAllTree
        : [];

  // Available types in current course
  const availableTypes = useMemo(() => {
    const set = new Set<QuestionType>();
    courseQuestions.forEach((q) => set.add(q.type));
    const order: QuestionType[] = ['单选', '多选', '判断', '填空', '简答', '综合大题'];
    return ['全部' as const, ...order.filter((t) => set.has(t))];
  }, [courseQuestions]);

  const wrongQuestionsInCourse = useMemo(
    () => courseQuestions.filter((q) => isInWrongBook(q)),
    [courseQuestions, wrongBook, userAnswers, selfGrades]
  );

  const wrongChapters = useMemo(() => {
    const map = new Map<string, number>();
    wrongQuestionsInCourse.forEach((q) => {
      const ch = getNormalizedChapter(q);
      map.set(ch, (map.get(ch) || 0) + 1);
    });
    return sortChapterLabels(Array.from(map.entries()).map(([name, count]) => ({ name, count })));
  }, [wrongQuestionsInCourse]);

  // Auto-reset wrongChapterFilter if the last wrong item in that chapter was dismissed
  useEffect(() => {
    if (
      wrongChapterFilter !== '全部' &&
      !wrongChapters.some((ch) => ch.name === wrongChapterFilter)
    ) {
      setWrongChapterFilter('全部');
    }
  }, [wrongChapterFilter, wrongChapters]);

  const totalReviewCount = wrongQuestionsInCourse.length;

  const totalAnsweredCount = courseStats.pass + courseStats.fail;

  const isTypeGroupedMode = selectedType !== '全部';

  // Unified merged topic/chapter tree whenever a specific question type is selected:
  // - 综合大题: OS 7大专项 / CN 7大专项 / SE 9大应用分析专项
  // - 单选/多选/判断/填空/简答: auto-merged across all sources by normalized chapter!
  const typeGroupedTree = useMemo(() => {
    if (selectedType === '全部') return [];
    const typed =
      selectedType === '综合大题' && courseId === 'cn'
        ? courseQuestions.filter((q) => q.type === '综合大题' || Boolean(CN_EXTRA_CALC_ID_MAP[q.id]))
        : courseQuestions.filter((q) => q.type === selectedType);

    const sourceRank = (q: ExamQuestion) => {
      if (q.sourceTag === '往年真题专栏') {
        if (q.type === '综合大题') return 0;
        if (q.type === '简答') return 1;
        return 2;
      }
      if (q.sourceTag === '老师作业原题') return 3;
      if (q.sourceTag === '官方考纲母题') return q.type === '简答' ? 4.5 : 4;
      if (q.sourceTag === '智慧树习题') return 5;
      if (q.id.includes('-big-')) return 6;
      if (q.id.includes('-prac-')) return 7;
      return 8;
    };

    const buildGroup = (topic: string, rawList: ExamQuestion[]) => {
      const list = [...rawList].sort((a, b) => sourceRank(a) - sourceRank(b));
      let pass = 0;
      let fail = 0;
      list.forEach((q) => {
        const st = evaluateQuestionStatus(q, userAnswers, selfGrades);
        if (st === 'mastered') pass += 1;
        else if (st === 'review') fail += 1;
      });
      return { topic, pass, fail, count: list.length, questions: list };
    };

    if (selectedType === '综合大题') {
      if (courseId === 'os' || courseId === 'cn' || courseId === 'se') {
        const order: readonly string[] =
          courseId === 'os'
            ? OS_BIG_TOPIC_ORDER
            : courseId === 'cn'
              ? CN_BIG_TOPIC_ORDER
              : SE_BIG_TOPIC_ORDER;
        const classifier =
          courseId === 'os'
            ? getOsBigTopic
            : courseId === 'cn'
              ? getCnBigTopic
              : getSeBigTopic;
        const map = new Map<string, ExamQuestion[]>();
        order.forEach((name) => map.set(name, []));
        typed.forEach((q) => {
          const t = classifier(q);
          if (!map.has(t)) map.set(t, []);
          map.get(t)!.push(q);
        });
        return order
          .map((topic) => buildGroup(topic, map.get(topic) || []))
          .filter((g) => g.count > 0);
      }

      if (bigTopicCategories && bigTopicCategories.length > 0) {
        const map = new Map<string, ExamQuestion[]>();
        bigTopicCategories.forEach((rule) => map.set(rule.label, []));
        const fallbackLabel = '其他综合大题';
        typed.forEach((q) => {
          const metaText = `${q.chapter || ''} ${q.knowledgePoint || ''}`.toLowerCase();
          const stemText = (q.stem || '').toLowerCase();
          const matched =
            bigTopicCategories.find((rule) => rule.questionIds?.includes(q.id)) ||
            bigTopicCategories.find((rule) =>
              rule.keywords?.some((kw) => metaText.includes(kw.toLowerCase()))
            ) ||
            bigTopicCategories.find((rule) =>
              rule.keywords?.some((kw) => stemText.includes(kw.toLowerCase()))
            );
          const label = matched ? matched.label : fallbackLabel;
          if (!map.has(label)) map.set(label, []);
          map.get(label)!.push(q);
        });
        const orderedLabels = [...bigTopicCategories.map((r) => r.label), fallbackLabel];
        return orderedLabels
          .map((topic) => buildGroup(topic, map.get(topic) || []))
          .filter((g) => g.count > 0);
      }
    }

    // Objective / Fill-blank / Short-answer (and generic new-course big questions): auto-group by normalized chapter
    const chMap = new Map<string, ExamQuestion[]>();
    typed.forEach((q) => {
      const ch = getNormalizedChapter(q);
      if (!chMap.has(ch)) chMap.set(ch, []);
      chMap.get(ch)!.push(q);
    });
    const sortedNames = sortChapterLabels(
      Array.from(chMap.entries()).map(([name, list]) => ({ name, count: list.length }))
    );
    return sortedNames
      .map(({ name }) => buildGroup(name, chMap.get(name) || []))
      .filter((g) => g.count > 0);
  }, [bigTopicCategories, courseId, courseQuestions, selectedType, userAnswers, selfGrades]);

  const typeGroupedStats = useMemo(() => {
    let pass = 0;
    let fail = 0;
    let total = 0;
    typeGroupedTree.forEach((t) => {
      pass += t.pass;
      fail += t.fail;
      total += t.count;
    });
    return { pass, fail, total };
  }, [typeGroupedTree]);

  // Reset selectedOsBigTopic if switching type makes previous group name invalid
  useEffect(() => {
    if (
      isTypeGroupedMode &&
      selectedOsBigTopic !== '全部' &&
      !typeGroupedTree.some((g) => g.topic === selectedOsBigTopic)
    ) {
      setSelectedOsBigTopic('全部');
    }
  }, [isTypeGroupedMode, selectedOsBigTopic, typeGroupedTree]);

  const filteredQuestions = useMemo(() => {
    if (isTypeGroupedMode) {
      const ordered =
        selectedOsBigTopic === '全部'
          ? typeGroupedTree.flatMap((t) => t.questions)
          : typeGroupedTree.find((t) => t.topic === selectedOsBigTopic)?.questions || [];
      const list = ordered.filter((q) => {
        const wrongOk = !onlyWrong || isInWrongBook(q);
        const wrongChOk =
          !onlyWrong || wrongChapterFilter === '全部' || getNormalizedChapter(q) === wrongChapterFilter;
        return wrongOk && wrongChOk;
      });
      if (onlyWrong && wrongSortByCount) {
        return [...list].sort(
          (a, b) => (wrongBook[b.id]?.wrongCount || 1) - (wrongBook[a.id]?.wrongCount || 1)
        );
      }
      return list;
    }

    if (effectiveAllGroupMode !== 'source') {
      const ordered =
        selectedAllGroup === '全部'
          ? activeAllGroupedTree.flatMap((g) => g.questions)
          : activeAllGroupedTree.find((g) => g.topic === selectedAllGroup)?.questions || [];
      const list = ordered.filter((q) => {
        const wrongOk = !onlyWrong || isInWrongBook(q);
        const wrongChOk =
          !onlyWrong || wrongChapterFilter === '全部' || getNormalizedChapter(q) === wrongChapterFilter;
        return wrongOk && wrongChOk;
      });
      if (onlyWrong && wrongSortByCount) {
        return [...list].sort(
          (a, b) => (wrongBook[b.id]?.wrongCount || 1) - (wrongBook[a.id]?.wrongCount || 1)
        );
      }
      return list;
    }

    const targetKp = selectedKp.trim();
    const list = courseQuestions.filter((q) => {
      const srcOk = selectedSource === '全部' || q.sourceTag === selectedSource;
      const kpOk = targetKp === '全部' || (q.knowledgePoint || '').trim() === targetKp;
      const typeOk = selectedType === '全部' || q.type === selectedType;
      const wrongOk = !onlyWrong || isInWrongBook(q);
      const wrongChOk =
        !onlyWrong || wrongChapterFilter === '全部' || getNormalizedChapter(q) === wrongChapterFilter;
      return srcOk && kpOk && typeOk && wrongOk && wrongChOk;
    });
    if (onlyWrong && wrongSortByCount) {
      return [...list].sort(
        (a, b) => (wrongBook[b.id]?.wrongCount || 1) - (wrongBook[a.id]?.wrongCount || 1)
      );
    }
    return list;
  }, [
    isTypeGroupedMode,
    typeGroupedTree,
    selectedOsBigTopic,
    effectiveAllGroupMode,
    selectedAllGroup,
    activeAllGroupedTree,
    courseQuestions,
    selectedSource,
    selectedKp,
    selectedType,
    onlyWrong,
    wrongChapterFilter,
    wrongSortByCount,
    wrongBook,
    pinnedWrongIds,
    userAnswers,
    selfGrades,
  ]);

  // Restore exact questionId when bank finishes loading or course switches
  useEffect(() => {
    if (prevCourseIdRef.current !== courseId) return;
    if (filteredQuestions.length === 0) {
      if (courseQuestions.length > 0) setCurrentIndex(0);
      return;
    }
    if (pendingRestoreQidRef.current) {
      const idx = filteredQuestions.findIndex((q) => q.id === pendingRestoreQidRef.current);
      pendingRestoreQidRef.current = undefined;
      if (idx >= 0) {
        setCurrentIndex(idx);
        return;
      }
    }
    if (currentIndex >= filteredQuestions.length) {
      setCurrentIndex(filteredQuestions.length - 1);
    }
  }, [courseId, filteredQuestions, courseQuestions.length, currentIndex]);

  const persistSidebarScrollSnapshot = (targetCourseId: string = courseId) => {
    try {
      const outerEl = desktopSidebarScrollRef.current;
      if (outerEl) {
        sidebarScrollTopRef.current = outerEl.scrollTop;
      }
      Object.entries(desktopGroupScrollRefs.current).forEach(([tag, el]) => {
        if (el) {
          groupScrollTopsRef.current[tag] = el.scrollTop;
        }
      });
      const all = loadAllCourseViews();
      const cur = all[targetCourseId] || loadCourseView(targetCourseId);
      all[targetCourseId] = {
        ...cur,
        expandedGroups,
        sidebarScrollTop: sidebarScrollTopRef.current,
        groupScrollTops: { ...groupScrollTopsRef.current },
      };
      window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  };

  // Persist current course filter, expanded groups, scroll offsets & exact question position to localStorage
  useEffect(() => {
    if (prevCourseIdRef.current !== courseId) return;
    if (courseQuestions.length === 0) return;
    try {
      const all = loadAllCourseViews();
      const activeQ = filteredQuestions[currentIndex];
      all[courseId] = {
        selectedSource,
        selectedKp,
        selectedType,
        selectedOsBigTopic,
        allGroupMode,
        selectedAllGroup,
        onlyWrong,
        currentIndex,
        currentQuestionId: activeQ?.id,
        expandedGroups,
        sidebarScrollTop: sidebarScrollTopRef.current,
        groupScrollTops: { ...groupScrollTopsRef.current },
      };
      window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // ignore
    }
  }, [courseId, courseQuestions.length, selectedSource, selectedKp, selectedType, selectedOsBigTopic, allGroupMode, selectedAllGroup, onlyWrong, currentIndex, filteredQuestions, expandedGroups]);

  // Also persist latest sidebar scroll offsets right when unmounting (e.g. clicking top 资料 tab or jump buttons)
  useEffect(() => {
    const cid = courseId;
    return () => {
      try {
        const all = loadAllCourseViews();
        if (all[cid]) {
          all[cid] = {
            ...all[cid],
            sidebarScrollTop: sidebarScrollTopRef.current,
            groupScrollTops: { ...groupScrollTopsRef.current },
          };
          window.localStorage.setItem(QUIZ_VIEW_STORAGE_KEY, JSON.stringify(all));
        }
      } catch {
        // ignore
      }
    };
  }, [courseId]);

  // Restore exact left-sidebar & inner KP scroll positions after mount / returning from Materials (0px drift!)
  useEffect(() => {
    if (!needsSidebarRestoreRef.current) return;
    if (courseQuestions.length === 0) return;
    const savedOuter = sidebarScrollTopRef.current;
    const savedGroups = { ...groupScrollTopsRef.current };
    const restore = () => {
      const outerEl = desktopSidebarScrollRef.current;
      if (!outerEl) return;
      let restoredGroup = false;
      Object.entries(savedGroups).forEach(([tag, top]) => {
        const el = desktopGroupScrollRefs.current[tag];
        if (el && typeof top === 'number' && top > 0) {
          el.scrollTop = top;
          restoredGroup = true;
        }
      });
      if (typeof savedOuter === 'number' && savedOuter > 0) {
        outerEl.scrollTop = savedOuter;
      } else if (!restoredGroup) {
        // If no saved scrollTop yet, gently bring active sidebar KP button into view inside the sidebar container ONLY
        const activeBtn = outerEl.querySelector('[data-active-sidebar-item="true"]') as HTMLElement | null;
        if (activeBtn) {
          const innerList = activeBtn.closest('[data-group-scroll-list]') as HTMLElement | null;
          if (innerList && innerList.scrollHeight > innerList.clientHeight + 4) {
            const iRect = innerList.getBoundingClientRect();
            const bRect = activeBtn.getBoundingClientRect();
            innerList.scrollTop += bRect.top - iRect.top - innerList.clientHeight / 2 + bRect.height / 2;
          }
          const oRect = outerEl.getBoundingClientRect();
          const bRect2 = activeBtn.getBoundingClientRect();
          if (bRect2.top < oRect.top || bRect2.bottom > oRect.bottom) {
            outerEl.scrollTop += bRect2.top - oRect.top - outerEl.clientHeight / 2 + bRect2.height / 2;
          }
        }
      }
    };
    const raf = window.requestAnimationFrame(() => {
      restore();
      needsSidebarRestoreRef.current = false;
    });
    const t1 = window.setTimeout(restore, 80);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
    };
  }, [courseId, courseQuestions.length]);

  const handleClearCourseProgress = () => {
    if (totalAnsweredCount === 0 && Object.keys(draftAnswers).length === 0) {
      onNotify('当前课程还没有做题记录');
      return;
    }
    if (!window.confirm(`确定清空《${courseName}》已保存的 ${totalAnsweredCount} 条做题记录与草稿吗？`)) {
      return;
    }
    const idSet = new Set(courseQuestions.map((q) => q.id));
    const stripCourse = <T,>(rec: Record<string, T>) => {
      const next: Record<string, T> = {};
      Object.entries(rec).forEach(([k, v]) => {
        if (!idSet.has(k)) next[k] = v;
      });
      return next;
    };
    setUserAnswers((p) => stripCourse(p));
    setMultiDrafts((p) => stripCourse(p));
    setRevealedIds((p) => stripCourse(p));
    setDraftAnswers((p) => stripCourse(p));
    setSelfGrades((p) => stripCourse(p));
    onNotify(`已清空《${courseName}》的本地做题缓存`);
  };

  // Keyboard arrow navigation
  useEffect(() => {
    if (filteredQuestions.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[data-modal-open="true"]')) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filteredQuestions.length]);

  const handleSubmitFillBlank = (q: ExamQuestion) => {
    const typed = (draftAnswers[q.id] || '').trim();
    setRevealedIds((p) => ({ ...p, [q.id]: true }));
    if (!typed) return;
    const ok = gradeFillBlankAnswer(typed, q.correctAnswer);
    if (ok) {
      setSelfGrades((p) => ({ ...p, [q.id]: 'mastered' }));
      onMarkMasteredAfterWrong(q.id);
      onNotify('填空判分：回答正确！已计入通过');
    } else {
      setSelfGrades((p) => ({ ...p, [q.id]: 'review' }));
      onRecordWrong(q.id);
      onNotify('填空判分：与参考答案不完全一致，已记入错题本（核对后可手动点「已掌握」）');
    }
  };

  const handleResetQuestion = (q: ExamQuestion) => {
    if (onlyWrong) {
      setPinnedWrongIds((prev) => (prev.includes(q.id) ? prev : [...prev, q.id]));
    }
    setUserAnswers((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setMultiDrafts((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
    setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
    setSelfGrades((prev) => {
      const n = { ...prev };
      delete n[q.id];
      return n;
    });
  };

  const currentQuestion = filteredQuestions[currentIndex];

  const renderSidebarContent = (mode: 'desktop' | 'mobile') => (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Type & Wrong-Book Controls */}
      <div className="p-3 border-b border-stone-100 space-y-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] text-stone-400 tabular-nums">
            <span className="text-emerald-700 font-medium">对</span>/
            <span className="text-rose-600 font-medium">错</span>/
            <span>总</span>
          </span>
          <button
            type="button"
            onClick={() => {
              const nextOnlyWrong = !onlyWrong;
              setOnlyWrong(nextOnlyWrong);
              if (!nextOnlyWrong) {
                setPinnedWrongIds([]);
              } else {
                setSelectedSource('全部');
                setSelectedKp('全部');
                setSelectedOsBigTopic('全部');
              }
              setWrongChapterFilter('全部');
              setCurrentIndex(0);
              setMobileFilterOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer tabular-nums ${
              onlyWrong
                ? 'bg-rose-700 text-white border-rose-700'
                : 'bg-rose-50/70 text-rose-800 border-rose-200/80 hover:bg-rose-100/70'
            }`}
          >
            <Flame className="w-3 h-3" />
            错题本 ({totalReviewCount})
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {availableTypes.map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => {
                setSelectedType(tp);
                setSelectedOsBigTopic('全部');
                if (tp !== '全部') {
                  setSelectedSource('全部');
                  setSelectedKp('全部');
                }
                setCurrentIndex(0);
              }}
              className={`px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                selectedType === tp
                  ? 'bg-stone-900 text-white'
                  : 'bg-[#FAF9F6] text-stone-600 border border-stone-200/70 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {/* Structured Category Tree */}
      <div
        ref={mode === 'desktop' ? desktopSidebarScrollRef : undefined}
        onScroll={
          mode === 'desktop'
            ? (e) => {
                sidebarScrollTopRef.current = e.currentTarget.scrollTop;
              }
            : undefined
        }
        className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5"
      >
        {isTypeGroupedMode ? (
          <>
            <button
              type="button"
              onClick={() => {
                setSelectedOsBigTopic('全部');
                setCurrentIndex(0);
                setMobileFilterOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                selectedOsBigTopic === '全部'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <span className="truncate">
                {selectedType === '综合大题'
                  ? courseId === 'cn'
                    ? `全部 ${typeGroupedTree.length} 类计算专题（含简答/选填）`
                    : `全部 ${typeGroupedTree.length} 大题型专项`
                  : `全部${selectedType}（按章节合并）`}
              </span>
              <TriCount
                pass={typeGroupedStats.pass}
                fail={typeGroupedStats.fail}
                total={typeGroupedStats.total}
                onDark={selectedOsBigTopic === '全部'}
              />
            </button>
            <div className="px-1.5 pt-0.5 pb-1 text-[10.5px] text-stone-400">
              {selectedType === '综合大题'
                ? '已按考点自动合并「原题 / 考纲 / 压轴 / 练手」'
                : '已跨来源按章节自动合并同题型题目'}
            </div>

            {typeGroupedTree.map((grp) => {
              const isTopicSelected = selectedOsBigTopic === grp.topic;
              const isExpanded = Boolean(expandedGroups[grp.topic]);
              return (
                <div
                  key={grp.topic}
                  className="rounded-lg border border-stone-200/75 bg-[#FAF9F6]/60 overflow-hidden"
                >
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOsBigTopic(grp.topic);
                        setCurrentIndex(0);
                        setExpandedGroups((p) => ({ ...p, [grp.topic]: true }));
                        setMobileFilterOpen(false);
                      }}
                      className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer min-w-0 ${
                        isTopicSelected
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-800 hover:bg-stone-100/80'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Target
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isTopicSelected ? 'text-stone-300' : 'text-stone-400'
                          }`}
                        />
                        <span className="truncate">{grp.topic}</span>
                      </span>
                      <TriCount
                        pass={grp.pass}
                        fail={grp.fail}
                        total={grp.count}
                        onDark={isTopicSelected}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroups((p) => ({ ...p, [grp.topic]: !isExpanded }))
                      }
                      className="px-2 py-2 text-stone-400 hover:text-stone-700 cursor-pointer shrink-0"
                      aria-label="展开或收起分类题目"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      data-group-scroll-list={grp.topic}
                      ref={
                        mode === 'desktop'
                          ? (el) => {
                              desktopGroupScrollRefs.current[grp.topic] = el;
                            }
                          : undefined
                      }
                      onScroll={
                        mode === 'desktop'
                          ? (e) => {
                              groupScrollTopsRef.current[grp.topic] = e.currentTarget.scrollTop;
                            }
                          : undefined
                      }
                      className="p-1.5 bg-white border-t border-stone-100 space-y-0.5 max-h-72 overflow-y-auto"
                    >
                      {grp.questions.map((bq, qIdx) => {
                        const active = currentQuestion?.id === bq.id;
                        const st = getQuestionStatus(bq);
                        const badge = getMiniSourceBadge(bq);
                        return (
                          <button
                            key={bq.id}
                            type="button"
                            data-active-sidebar-item={active ? 'true' : undefined}
                            onClick={() => {
                              setSelectedOsBigTopic(grp.topic);
                              setOnlyWrong(false);
                              setWrongChapterFilter('全部');
                              setCurrentIndex(qIdx);
                              setMobileFilterOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md text-[11.5px] transition cursor-pointer ${
                              active
                                ? 'bg-stone-100 text-stone-900 font-semibold border-l-2 border-stone-900 rounded-l-none'
                                : 'text-stone-600 hover:bg-[#FAF9F6] hover:text-stone-900'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  st === 'mastered'
                                    ? 'bg-emerald-600'
                                    : st === 'review'
                                      ? 'bg-rose-500'
                                      : 'bg-stone-300'
                                }`}
                              />
                              <span className="truncate">{getCompactSidebarLabel(bq)}</span>
                            </span>
                            <span
                              className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded font-medium ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        ) : (
          <>
            {/* Clean 2/3-Mode Grouping Switcher for 全部 view: 按章节 / 按套卷 / 按来源 */}
            <div className="flex items-center gap-1 bg-stone-100/90 p-0.5 rounded-lg border border-stone-200/70">
              {(
                [
                  { id: 'chapter' as AllGroupMode, label: '按章节' },
                  ...(hasPaperMode ? [{ id: 'paper' as AllGroupMode, label: '按套卷' }] : []),
                  { id: 'source' as AllGroupMode, label: '按来源' },
                ] as const
              ).map((m) => {
                const active = effectiveAllGroupMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setAllGroupMode(m.id);
                      setSelectedAllGroup('全部');
                      setSelectedSource('全部');
                      setSelectedKp('全部');
                      setCurrentIndex(0);
                    }}
                    className={`flex-1 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                      active
                        ? 'bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06)]'
                        : 'text-stone-500 hover:text-stone-900'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {effectiveAllGroupMode !== 'source' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAllGroup('全部');
                    setCurrentIndex(0);
                    setMobileFilterOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    selectedAllGroup === '全部'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <span>
                    {effectiveAllGroupMode === 'paper'
                      ? `全部真题与母题（${activeAllGroupedTree.length} 组）`
                      : `全部章节（${activeAllGroupedTree.length} 章）`}
                  </span>
                  <TriCount
                    pass={courseStats.pass}
                    fail={courseStats.fail}
                    total={courseStats.total}
                    onDark={selectedAllGroup === '全部'}
                  />
                </button>

                {activeAllGroupedTree.map((grp) => {
                  const isGrpSelected = selectedAllGroup === grp.topic;
                  const expKey = `${effectiveAllGroupMode}:${grp.topic}`;
                  const isExpanded = Boolean(expandedGroups[expKey]);
                  return (
                    <div
                      key={expKey}
                      className="rounded-lg border border-stone-200/75 bg-[#FAF9F6]/60 overflow-hidden"
                    >
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAllGroup(grp.topic);
                            setOnlyWrong(false);
                            setWrongChapterFilter('全部');
                            setCurrentIndex(0);
                            setExpandedGroups((p) => ({ ...p, [expKey]: true }));
                            setMobileFilterOpen(false);
                          }}
                          className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer min-w-0 ${
                            isGrpSelected
                              ? 'bg-stone-900 text-white'
                              : 'text-stone-800 hover:bg-stone-100/80'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <Layers
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isGrpSelected ? 'text-stone-300' : 'text-stone-400'
                              }`}
                            />
                            <span className="truncate">{grp.topic}</span>
                          </span>
                          <TriCount
                            pass={grp.pass}
                            fail={grp.fail}
                            total={grp.count}
                            onDark={isGrpSelected}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGroups((p) => ({ ...p, [expKey]: !isExpanded }))
                          }
                          className="px-2 py-2 text-stone-400 hover:text-stone-700 cursor-pointer shrink-0"
                          aria-label="展开或收起分组题目"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div
                          data-group-scroll-list={expKey}
                          ref={
                            mode === 'desktop'
                              ? (el) => {
                                  desktopGroupScrollRefs.current[expKey] = el;
                                }
                              : undefined
                          }
                          onScroll={
                            mode === 'desktop'
                              ? (e) => {
                                  groupScrollTopsRef.current[expKey] = e.currentTarget.scrollTop;
                                }
                              : undefined
                          }
                          className="p-1.5 bg-white border-t border-stone-100 space-y-0.5 max-h-72 overflow-y-auto"
                        >
                          {grp.questions.map((bq, qIdx) => {
                            const active = currentQuestion?.id === bq.id;
                            const st = getQuestionStatus(bq);
                            return (
                              <button
                                key={bq.id}
                                type="button"
                                data-active-sidebar-item={active ? 'true' : undefined}
                                onClick={() => {
                                  setSelectedAllGroup(grp.topic);
                                  setOnlyWrong(false);
                                  setWrongChapterFilter('全部');
                                  setCurrentIndex(qIdx);
                                  setMobileFilterOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md text-[11.5px] transition cursor-pointer ${
                                  active
                                    ? 'bg-stone-100 text-stone-900 font-semibold border-l-2 border-stone-900 rounded-l-none'
                                    : 'text-stone-600 hover:bg-[#FAF9F6] hover:text-stone-900'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                      st === 'mastered'
                                        ? 'bg-emerald-600'
                                        : st === 'review'
                                          ? 'bg-rose-500'
                                          : 'bg-stone-300'
                                    }`}
                                  />
                                  <span className="truncate">{getCompactSidebarLabel(bq)}</span>
                                </span>
                                <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded font-medium bg-stone-100 text-stone-600">
                                  {bq.type === '综合大题' ? '大题' : bq.type}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSource('全部');
                    setSelectedKp('全部');
                    setCurrentIndex(0);
                    setMobileFilterOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    selectedSource === '全部' && selectedKp === '全部'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <span>全部题库</span>
                  <TriCount
                    pass={courseStats.pass}
                    fail={courseStats.fail}
                    total={courseStats.total}
                    onDark={selectedSource === '全部' && selectedKp === '全部'}
                  />
                </button>

                {sourceTree.map((grp) => {
                  const isZhs = grp.tag === '智慧树习题';
                  const isHw = grp.tag === '老师作业原题';
                  const isScope = grp.tag === '官方考纲母题';
                  const isGroupSelected = selectedSource === grp.tag && selectedKp === '全部';
                  const isExpanded = Boolean(expandedGroups[grp.tag]);
                  const GroupIcon = isZhs ? Layers : isHw ? FileText : isScope ? Target : BookOpen;
                  return (
                    <div key={grp.tag} className="rounded-lg border border-stone-200/75 bg-[#FAF9F6]/60 overflow-hidden">
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSource(grp.tag);
                            setSelectedKp('全部');
                            setCurrentIndex(0);
                            setExpandedGroups((p) => ({ ...p, [grp.tag]: true }));
                            setMobileFilterOpen(false);
                          }}
                          className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer min-w-0 ${
                            isGroupSelected
                              ? 'bg-stone-900 text-white'
                              : 'text-stone-800 hover:bg-stone-100/80'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <GroupIcon className={`w-3.5 h-3.5 shrink-0 ${isGroupSelected ? 'text-stone-300' : 'text-stone-400'}`} />
                            <span className="truncate">{grp.tag}</span>
                          </span>
                          <TriCount pass={grp.pass} fail={grp.fail} total={grp.count} onDark={isGroupSelected} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedGroups((p) => ({ ...p, [grp.tag]: !isExpanded }))}
                          className="px-2 py-2 text-stone-400 hover:text-stone-700 cursor-pointer shrink-0"
                          aria-label="展开或收起知识点"
                        >
                          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {isExpanded && (
                        <div
                          data-group-scroll-list={grp.tag}
                          ref={
                            mode === 'desktop'
                              ? (el) => {
                                  desktopGroupScrollRefs.current[grp.tag] = el;
                                }
                              : undefined
                          }
                          onScroll={
                            mode === 'desktop'
                              ? (e) => {
                                  groupScrollTopsRef.current[grp.tag] = e.currentTarget.scrollTop;
                                }
                              : undefined
                          }
                          className="p-1.5 bg-white border-t border-stone-100 space-y-0.5 max-h-72 overflow-y-auto"
                        >
                          {grp.kps.map((kp) => {
                            const active = selectedSource === grp.tag && selectedKp === kp.name;
                            return (
                              <button
                                key={kp.name}
                                type="button"
                                data-active-sidebar-item={active ? 'true' : undefined}
                                onClick={() => {
                                  setSelectedSource(grp.tag);
                                  setSelectedKp(kp.name);
                                  setCurrentIndex(0);
                                  setMobileFilterOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11.5px] transition cursor-pointer ${
                                  active
                                    ? 'bg-stone-100 text-stone-900 font-semibold border-l-2 border-stone-900 rounded-l-none'
                                    : 'text-stone-600 hover:bg-[#FAF9F6] hover:text-stone-900'
                                }`}
                              >
                                <span className="truncate">{stripMarkdownForSnippet(kp.name)}</span>
                                <TriCount pass={kp.pass} fail={kp.fail} total={kp.count} />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );

  // Render active question body
  const renderActiveQuestion = (q: ExamQuestion) => {
    const isMcq = Array.isArray(q.options) && q.options.length > 0;
    const isMulti = isMcq && q.type === '多选';
    const chosen = userAnswers[q.id];
    const multiDraft = multiDrafts[q.id] || [];
    const correctMultiLetters = isMulti ? parseMultiAnswerLetters(q.correctAnswer) : [];
    const isRevealed = Boolean(revealedIds[q.id]) || (isMcq && chosen !== undefined);
    const chosenIdx = !isMulti && isMcq && q.options && chosen !== undefined ? q.options.indexOf(chosen) : -1;
    const isMcqCorrect =
      isMcq && chosen !== undefined
        ? isMulti
          ? isMultiAnswerMatch(chosen, q.correctAnswer)
          : isOptionMatch(chosen, chosenIdx >= 0 ? chosenIdx : 0, q.correctAnswer)
        : false;
    const selfGrade = selfGrades[q.id];
    const draft = draftAnswers[q.id] || '';

    return (
      <div className="bg-white rounded-xl border border-stone-200/90 shadow-[0_1px_2px_rgba(28,25,23,0.03)] p-4 sm:p-7 space-y-5 min-w-0 overflow-hidden">
        {/* Quiet Editorial Metadata Row — Zero Rainbow Pill Soup */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-stone-100">
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <span className="px-2 py-0.5 rounded bg-stone-900 text-white text-[11px] font-medium shrink-0">
              {q.type}
            </span>
            {q.schoolBadge === '★ PPT重中之重' && (
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200/90 text-[11px] font-semibold shrink-0">
                ★ PPT重中之重
              </span>
            )}
            {q.schoolBadge === '★ 每章TOP1必背' && (
              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200/90 text-[11px] font-semibold shrink-0">
                ★ 每章TOP1必背
              </span>
            )}
            {q.schoolBadge === '★ 40分简答核心' && (
              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200/90 text-[11px] font-semibold shrink-0">
                ★ 40分简答核心
              </span>
            )}
            <span className="text-stone-500 font-medium">{q.sourceTag}</span>
            <span className="text-stone-300">/</span>
            <span className="text-stone-700 font-medium truncate">
              {renderInlineRichText(q.knowledgePoint)}
            </span>
            {(wrongBook[q.id]?.wrongCount || 0) > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-medium tabular-nums">
                错 {wrongBook[q.id].wrongCount} 次
              </span>
            ) : wrongBook[q.id]?.manualAdded && !wrongBook[q.id]?.dismissed ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[11px] font-medium">
                已标错题
              </span>
            ) : null}
            {wrongBook[q.id]?.masteredAfterWrong && !wrongBook[q.id]?.dismissed && (
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-medium">
                已攻克
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLocalCourse && onOpenFigureCrop && (
              <button
                type="button"
                onClick={() => onOpenFigureCrop(q.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-amber-800 bg-amber-50/70 hover:bg-amber-100/80 border border-amber-200/90 cursor-pointer whitespace-nowrap transition"
                title="上传或粘贴原卷截图，框选裁剪并离线绑定到本题"
              >
                <Crop className="w-3 h-3" />
                裁切配图
              </button>
            )}
            {isInWrongBook(q) ? (
              <button
                type="button"
                onClick={() => {
                  onDismissWrong(q.id);
                  onNotify('已将该题移出错题本（历史错次记录保留）');
                }}
                className="px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-500 hover:text-rose-700 bg-stone-50 hover:bg-rose-50/70 border border-stone-200/80 cursor-pointer whitespace-nowrap transition"
              >
                移出错题本
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onAddManualWrong(q.id);
                  onNotify('已主动加入错题本（随时可在错题本集中复刷）');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-stone-600 hover:text-rose-700 bg-white hover:bg-rose-50/60 border border-stone-200/90 hover:border-rose-200 cursor-pointer whitespace-nowrap transition"
              >
                <Flame className="w-3 h-3" />
                加入错题本
              </button>
            )}
          </div>
        </div>

        {/* Full Question Stem — Directly on Crisp Paper, No Nested Box */}
        <div className="py-1">
          {renderReadableBlocks(q.stem, 'stem')}
          <StemFiguresStrip images={q.stemImages} />
        </div>

        {/* Interactive Options (Single / Multi / True-False) */}
        {isMcq && q.options ? (
          <div className="space-y-3.5">
            <div className={`grid gap-2.5 ${getAdaptiveOptionGridClass(q.options, q.type === '判断')}`}>
              {q.options.map((opt, optIdx) => {
                const letter = String.fromCharCode(65 + optIdx);
                const chosenMultiLetters = isMulti && chosen !== undefined ? parseMultiAnswerLetters(chosen) : [];
                const isSelected = isMulti
                  ? chosen !== undefined
                    ? chosenMultiLetters.includes(letter)
                    : multiDraft.includes(letter)
                  : chosen === opt;
                const isRightOption = isMulti
                  ? correctMultiLetters.includes(letter)
                  : isOptionMatch(opt, optIdx, q.correctAnswer);
                const isJudgeQ = q.type === '判断' && q.options && q.options.length === 2;
                const letterLabel = isJudgeQ ? (optIdx === 0 ? '对' : '错') : letter;
                const displayText = isJudgeQ ? opt : stripOptionLetterPrefix(opt);

                let cardClass = 'border-stone-200/90 bg-white text-stone-800 hover:bg-[#FAF9F6] hover:border-stone-400';
                let badgeClass = 'bg-stone-100 text-stone-600 border-stone-200/80';
                if (chosen !== undefined) {
                  if (isRightOption && isSelected) {
                    cardClass = 'border-emerald-500/80 bg-emerald-50/50 text-stone-900 font-medium';
                    badgeClass = 'bg-emerald-700 text-white border-emerald-700';
                  } else if (isRightOption && !isSelected) {
                    cardClass = isMulti
                      ? 'border-amber-400 bg-amber-50/60 text-stone-900 font-medium'
                      : 'border-emerald-500/80 bg-emerald-50/50 text-stone-900 font-medium';
                    badgeClass = isMulti
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-emerald-700 text-white border-emerald-700';
                  } else if (isSelected) {
                    cardClass = 'border-rose-400 bg-rose-50/55 text-stone-900 font-medium';
                    badgeClass = 'bg-rose-600 text-white border-rose-600';
                  } else {
                    cardClass = 'border-stone-200/60 bg-[#FAF9F6]/50 text-stone-400';
                    badgeClass = 'bg-stone-100 text-stone-400 border-stone-200/60';
                  }
                } else if (isMulti && isSelected) {
                  cardClass = 'border-stone-900 bg-stone-50 text-stone-900 font-medium';
                  badgeClass = 'bg-stone-900 text-white border-stone-900';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => {
                      if (isMulti) {
                        if (chosen !== undefined) return;
                        setMultiDrafts((prev) => {
                          const cur = prev[q.id] || [];
                          const next = cur.includes(letter)
                            ? cur.filter((x) => x !== letter)
                            : [...cur, letter].sort();
                          return { ...prev, [q.id]: next };
                        });
                      } else {
                        if (chosen !== undefined) return;
                        setUserAnswers((prev) => ({ ...prev, [q.id]: opt }));
                        setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
                        const right = isOptionMatch(opt, optIdx, q.correctAnswer);
                        if (right) onMarkMasteredAfterWrong(q.id);
                        else onRecordWrong(q.id);
                      }
                    }}
                    className={`text-left flex items-start justify-between gap-2.5 px-3.5 py-3 text-[14px] rounded-lg border transition cursor-pointer min-w-0 max-w-full overflow-hidden ${cardClass}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold mt-0.5 ${badgeClass}`}>
                        {letterLabel}
                      </span>
                      <span className="leading-relaxed whitespace-pre-wrap break-words min-w-0 flex-1 overflow-x-auto">
                        {renderInlineRichText(displayText)}
                      </span>
                    </div>
                    {chosen !== undefined && isRightOption && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />}
                    {chosen !== undefined && isSelected && !isRightOption && <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-1" />}
                  </button>
                );
              })}
            </div>

            {/* Action / Feedback Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {chosen !== undefined ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      isMcqCorrect
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200/80'
                        : 'bg-rose-50/70 text-rose-800 border-rose-200/80'
                    }`}
                  >
                    {isMcqCorrect ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        回答正确
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        {isMulti ? `已选 ${chosen}，正确答案 ${q.correctAnswer}（黄框为漏选）` : '回答有误，已记入错题本'}
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleResetQuestion(q)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    重做
                  </button>
                </>
              ) : (
                <>
                  {isMulti && (
                    <button
                      type="button"
                      disabled={multiDraft.length === 0}
                      onClick={() => {
                        if (multiDraft.length === 0) return;
                        const joined = [...multiDraft].sort().join('');
                        setUserAnswers((p) => ({ ...p, [q.id]: joined }));
                        setRevealedIds((p) => ({ ...p, [q.id]: true }));
                        if (isMultiAnswerMatch(joined, q.correctAnswer)) {
                          onMarkMasteredAfterWrong(q.id);
                        } else {
                          onRecordWrong(q.id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-40 cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      提交多选（{multiDraft.length > 0 ? multiDraft.join('') : '未选'}）
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-stone-200 bg-[#FAF9F6] text-stone-700 hover:bg-stone-100 cursor-pointer transition"
                  >
                    {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {isRevealed ? '收起解析' : '查看解析'}
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Subjective Workspace */
          <div className="space-y-3">
            {q.type === '填空' ? (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraftAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitFillBlank(q);
                      }
                    }}
                    placeholder="输入填空答案（多空用空格隔开，按 Enter 自动判分）"
                    className="flex-1 rounded-lg border border-stone-200 bg-[#FAF9F6] focus:bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:outline-none focus:border-stone-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => handleSubmitFillBlank(q)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    提交判分
                  </button>
                </div>
                {selfGrade && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      selfGrade === 'mastered'
                        ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200/80'
                        : 'bg-rose-50/70 text-rose-800 border-rose-200/80'
                    }`}
                  >
                    {selfGrade === 'mastered' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        回答正确，已计入通过
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        与参考答案有差异，已记入错题本（表述等价可点右侧「已掌握」）
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 cursor-pointer transition"
                >
                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isRevealed ? '收起解析' : '展开答案与解析'}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelfGrades((p) => ({ ...p, [q.id]: 'mastered' }));
                    onMarkMasteredAfterWrong(q.id);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition ${
                    selfGrade === 'mastered'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-emerald-800 border-stone-200 hover:bg-emerald-50/70 hover:border-emerald-200'
                  }`}
                >
                  已掌握
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wasReview = selfGrade === 'review';
                    setSelfGrades((p) => ({ ...p, [q.id]: 'review' }));
                    if (!wasReview) onRecordWrong(q.id);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition ${
                    selfGrade === 'review'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-white text-rose-700 border-stone-200 hover:bg-rose-50/70 hover:border-rose-200'
                  }`}
                >
                  记错题
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiet Source Location & Video Links Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3.5 border-t border-stone-100 text-[11.5px]">
          <span className="inline-flex items-center gap-1 text-stone-400 mr-1">
            <MapPin className="w-3.5 h-3.5" />
            原文定位
          </span>
          {q.sourceRef?.pptDeckId && q.sourceRef?.pptLabel && (
            <button
              type="button"
              onClick={() => {
                persistSidebarScrollSnapshot();
                onJumpToPpt(
                  {
                    deckId: q.sourceRef!.pptDeckId!,
                    page: q.sourceRef!.pptPage || 1,
                    lineIndices: q.sourceRef!.pptLineIndices,
                    highlightTerms: q.sourceRef!.pptHighlightTerms,
                    questionLabel: q.knowledgePoint,
                    nonce: Date.now(),
                  },
                  {
                    courseId,
                    courseName,
                    questionId: q.id,
                    questionLabel: q.knowledgePoint,
                    indexLabel: `第 ${currentIndex + 1} / ${filteredQuestions.length} 题`,
                  }
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 font-medium cursor-pointer transition"
            >
              <Presentation className="w-3 h-3 text-stone-400" />
              课件 · {q.sourceRef.pptLabel}
            </button>
          )}
          {q.sourceRef?.guideDocId && q.sourceRef?.guideLabel && (
            <button
              type="button"
              onClick={() => {
                persistSidebarScrollSnapshot();
                onJumpToGuide(
                  {
                    docId: q.sourceRef!.guideDocId!,
                    chapterId: q.sourceRef!.guideChapterId,
                    sectionId: q.sourceRef!.guideSectionId,
                    blockIndices: q.sourceRef!.guideBlockIndices,
                    tableRowIndices: q.sourceRef!.guideTableRowIndices,
                    highlightTerms: q.sourceRef!.guideHighlightTerms,
                    keyword: q.sourceRef!.guideKeyword || '',
                    questionLabel: q.knowledgePoint,
                    nonce: Date.now(),
                  },
                  {
                    courseId,
                    courseName,
                    questionId: q.id,
                    questionLabel: q.knowledgePoint,
                    indexLabel: `第 ${currentIndex + 1} / ${filteredQuestions.length} 题`,
                  }
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F6] hover:bg-stone-100 text-stone-700 border border-stone-200/80 font-medium cursor-pointer transition"
            >
              <BookOpen className="w-3 h-3 text-stone-400" />
              宝典 · {q.sourceRef.guideLabel}
            </button>
          )}
          <a
            href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(q.videoQuery || `${courseName} ${q.knowledgePoint}`)}`}
            target="_blank"
            rel="noreferrer"
            title={`精准检索：${q.videoQuery || `${courseName} ${q.knowledgePoint}`}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-stone-100 text-stone-600 border border-stone-200/80 font-medium transition"
          >
            <Video className="w-3 h-3 text-stone-400" />
            B站
            <ExternalLink className="w-2.5 h-2.5 text-stone-400" />
          </a>
          <a
            href={`https://www.douyin.com/search/${encodeURIComponent(q.douyinQuery || `${courseName} ${q.knowledgePoint}`)}`}
            target="_blank"
            rel="noreferrer"
            title={`抖音精准检索：${q.douyinQuery || `${courseName} ${q.knowledgePoint}`}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-stone-100 text-stone-600 border border-stone-200/80 font-medium transition"
          >
            抖音
            <ExternalLink className="w-2.5 h-2.5 text-stone-400" />
          </a>
        </div>

        {/* Revealed Explanation */}
        {isRevealed && (
          <AnswerExplanationPanel
            question={q}
            mode={answerMode}
            onChangeMode={onChangeAnswerMode}
          />
        )}

        {/* Bottom Prev / Next Bar */}
        {filteredQuestions.length > 1 && (
          <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => {
                setCurrentIndex((i) => Math.max(0, i - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-medium border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-35 cursor-pointer whitespace-nowrap transition"
            >
              <ChevronLeft className="w-4 h-4" />
              上一题
            </button>
            <span className="text-xs font-mono text-stone-400 tabular-nums">
              {currentIndex + 1} / {filteredQuestions.length}
            </span>
            <button
              type="button"
              disabled={currentIndex >= filteredQuestions.length - 1}
              onClick={() => {
                setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-35 cursor-pointer whitespace-nowrap transition"
            >
              下一题
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Mobile Slim Trigger Bar */}
      <MobileSlimTriggerBar
        buttonLabel="题库目录"
        currentLabel={
          isTypeGroupedMode
            ? `${selectedType} · ${
                selectedOsBigTopic === '全部'
                  ? selectedType === '综合大题'
                    ? `${typeGroupedTree.length} 大题型专项`
                    : '按章节合并'
                  : selectedOsBigTopic
              }`
            : `${onlyWrong ? '错题本' : selectedSource === '全部' ? '全部题库' : selectedSource}${selectedKp !== '全部' ? ` · ${selectedKp}` : ''}${selectedType !== '全部' ? ` · ${selectedType}` : ''}`
        }
        onOpen={() => setMobileFilterOpen(true)}
        extraRight={
          <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 tabular-nums">
            {filteredQuestions.length} 题
          </span>
        }
      />

      <MobileFloatingMenuButton
        onClick={() => setMobileFilterOpen(true)}
        label="题库目录"
        badge={filteredQuestions.length}
      />

      <MobileLeftDrawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title={`${courseName} · 题库目录`}
        subtitle={`当前 ${filteredQuestions.length} 题 · 错题本 ${totalReviewCount} 题`}
      >
        {renderSidebarContent('mobile')}
      </MobileLeftDrawer>

      {/* Desktop Left Category Tree Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:col-span-3 bg-white rounded-xl border border-stone-200/90 sticky top-[68px] max-h-[calc(100vh-5.25rem)] overflow-hidden">
        {renderSidebarContent('desktop')}
      </aside>

      {/* Right Focused Question Workspace */}
      <section className="lg:col-span-9 min-w-0 space-y-3">
        {/* Slim Progress & Navigation Bar — No Duplicate Labels, No Rainbow Buttons */}
        <div className="bg-white rounded-xl border border-stone-200/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-stone-900 text-white text-xs font-medium tabular-nums shrink-0">
              {filteredQuestions.length > 0 ? `${currentIndex + 1} / ${filteredQuestions.length}` : '0 题'}
            </span>
            <span className="hidden sm:inline text-xs text-stone-500 tabular-nums shrink-0">
              已做 {totalAnsweredCount} 题
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {pausedSession && !pausedSession.finished && (
              <button
                type="button"
                onClick={onResumePausedExam}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-100 hover:bg-amber-200/80 text-amber-950 border border-amber-300/80 cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition"
                title={`继续暂停的检验：${pausedSession.title}`}
              >
                <Play className="w-3.5 h-3.5" />
                继续检验 ({pausedSession.currentIndex + 1}/{pausedSession.questionIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCustomExam}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-stone-200 bg-[#FAF9F6] hover:bg-stone-100 text-stone-800 cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              <Target className="w-3.5 h-3.5 text-stone-500" />
              模拟检验
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                sheetOpen
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50 hover:text-stone-900'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              答题卡
            </button>
            <div className="inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:opacity-35 cursor-pointer whitespace-nowrap transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一题
              </button>
              <button
                type="button"
                disabled={currentIndex >= filteredQuestions.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-35 cursor-pointer whitespace-nowrap transition"
              >
                下一题
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Answer Sheet Popover */}
        {sheetOpen && filteredQuestions.length > 0 && (
          <div className="bg-white rounded-xl border border-stone-200/90 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-stone-700">答题卡（支持键盘 ← / → 切换）</span>
              <div className="flex items-center gap-2">
                {(totalAnsweredCount > 0 || courseQuestions.some((cq) => Boolean(draftAnswers[cq.id]?.trim()))) && (
                  <button
                    type="button"
                    onClick={handleClearCourseProgress}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-rose-700 bg-rose-50/70 hover:bg-rose-100 border border-rose-200/80 cursor-pointer transition"
                  >
                    <Trash2 className="w-3 h-3" />
                    清空本课记录
                  </button>
                )}
                <button type="button" onClick={() => setSheetOpen(false)} className="text-stone-400 hover:text-stone-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1 tabular-nums">
              {filteredQuestions.map((q, idx) => {
                const status = getQuestionStatus(q);
                const cur = idx === currentIndex;
                let cls = 'bg-[#FAF9F6] text-stone-600 border-stone-200 hover:bg-stone-100';
                if (status === 'mastered') cls = 'bg-emerald-600 text-white border-emerald-600';
                else if (status === 'review') cls = 'bg-rose-600 text-white border-rose-600';
                if (cur) cls += ' ring-2 ring-stone-900 ring-offset-1';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setSheetOpen(false);
                    }}
                    className={`min-w-[32px] h-7 px-1.5 rounded-md border text-[11px] font-medium cursor-pointer transition ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Dedicated Wrong-Book Multi-Dimension Filter Strip */}
        {onlyWrong && (
          <div className="bg-white rounded-xl border border-rose-200/80 border-l-2 border-l-rose-600 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900 tabular-nums">
                <Flame className="w-3.5 h-3.5 text-rose-600" />
                {courseName} · 错题本（{totalReviewCount} 题）
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWrongSortByCount((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition ${
                    wrongSortByCount
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {wrongSortByCount ? '按错次优先' : '按题库顺序'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWrong(false);
                    setWrongChapterFilter('全部');
                    setCurrentIndex(0);
                  }}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white text-stone-600 border border-stone-200 hover:bg-stone-50 cursor-pointer transition"
                >
                  退出错题本
                </button>
              </div>
            </div>
            {wrongChapters.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-stone-400 mr-1">章节</span>
                <button
                  type="button"
                  onClick={() => {
                    setWrongChapterFilter('全部');
                    setCurrentIndex(0);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer tabular-nums transition ${
                    wrongChapterFilter === '全部'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-[#FAF9F6] text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  全部 ({totalReviewCount})
                </button>
                {wrongChapters.map((ch) => (
                  <button
                    key={ch.name}
                    type="button"
                    onClick={() => {
                      setWrongChapterFilter(ch.name);
                      setCurrentIndex(0);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer tabular-nums transition ${
                      wrongChapterFilter === ch.name
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-[#FAF9F6] text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {ch.name} ({ch.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Question */}
        {currentQuestion ? (
          renderActiveQuestion(currentQuestion)
        ) : (
          <div className="bg-white rounded-xl border border-stone-200/90 p-10 text-center space-y-2.5">
            <p className="text-sm font-medium text-stone-600">当前筛选条件下暂无题目</p>
            <button
              type="button"
              onClick={() => {
                setSelectedSource('全部');
                setSelectedKp('全部');
                setSelectedType('全部');
                setSelectedOsBigTopic('全部');
                setWrongChapterFilter('全部');
                if (!onlyWrong || totalReviewCount === 0) {
                  setOnlyWrong(false);
                }
                setCurrentIndex(0);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium cursor-pointer hover:bg-stone-800 transition"
            >
              {onlyWrong && totalReviewCount > 0 ? '重置错题本筛选' : '重置全部筛选'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
