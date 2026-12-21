import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  PlusCircle,
  Filter,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Award,
  X,
  RotateCcw,
  BookMarked,
  Target,
  List,
  ChevronLeft,
  ChevronRight,
  Zap,
  Loader2,
  BookmarkCheck,
  AlertTriangle,
  PenLine,
  SlidersHorizontal,
  Presentation,
  BookOpen,
  MapPin,
  Calculator,
  Footprints,
  ExternalLink,
  Video,
} from 'lucide-react';
import { ExamQuestion, QuestionType } from '../types/study';
import {
  AIConfig,
  isAIConfigured,
  callAI,
  gradeSubjectiveAnswer,
  getAIStatusLabel,
} from '../utils/aiClient';

export interface CampusQuizPanelProps {
  courseId: string;
  courseName: string;
  examBank: ExamQuestion[];
  aiConfig: AIConfig;
  onOpenAISettings: () => void;
  onJumpToPpt?: (deckId: string, page: number) => void;
  onJumpToGuide?: (docId: string, keyword: string) => void;
  onNotify: (msg: string) => void;
}

type ViewMode = 'studio' | 'list';
type SelfGradeStatus = 'mastered' | 'review';

const QUESTION_TYPES: ('全部' | QuestionType)[] = [
  '全部',
  '单选',
  '多选',
  '判断',
  '填空',
  '简答',
  '综合大题',
];

const COURSE_BACKUP_POOLS: Record<string, Omit<ExamQuestion, 'id' | 'courseId'>[]> = {
  cn: [
    {
      chapter: '第5章 传输层：TCP可靠传输与拥塞控制',
      knowledgePoint: 'TCP拥塞控制',
      type: '单选',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于重庆大学2024期末风格生成',
      stem: '某 TCP 连接当前处于慢开始阶段，ssthresh = 10 MSS，当前 cwnd = 8 MSS。若本轮所有报文段均按时收到正常 ACK，则下一轮传输的 cwnd 应调整为？',
      options: ['9 MSS', '10 MSS', '16 MSS', '5 MSS'],
      correctAnswer: '10 MSS',
      analysis:
        '【踩分点解析】\n1. 慢开始阶段每经过一个 RTT，cwnd 翻倍（8 × 2 = 16 MSS）；\n2. 但 16 MSS 超过了慢开始阈值 ssthresh = 10 MSS，根据 TCP 拥塞控制规则，cwnd 不能越过阈值，必须停在 ssthresh = 10 MSS；\n3. 从下一轮开始转为拥塞避免阶段（每个 RTT 线性 +1）。',
    },
    {
      chapter: '第6章 应用层：DNS解析与HTTP持久连接',
      knowledgePoint: 'DNS域名解析',
      type: '判断',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于课堂高频易错点生成',
      stem: '【判断】在本地 DNS 服务器缓存为空的情况下，为提高域名解析效率，根域名服务器通常对本地 DNS 服务器采用递归查询，一步返回目标主机的最终 IP 地址。',
      options: ['正确', '错误'],
      correctAnswer: '错误',
      analysis:
        '【踩分点解析】\n结论：错误！\n1. 根域名服务器承担全球域名解析入口，负载极高；\n2. 本地 DNS 向根域名服务器、顶级域名服务器（TLD）与权威域名服务器发起的均为「迭代查询」；\n3. 根服务器仅返回下一跳 TLD 服务器地址后即刻释放连接，主机到本地域名服务器之间才采用「递归查询」。',
    },
    {
      chapter: '第4章 网络层：IP与CIDR子网划分',
      knowledgePoint: 'CIDR子网划分',
      type: '综合大题',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于期末子网压轴题同源变式',
      stem: '【VLSM 变式精练】某学院获配地址块 202.202.32.0/22，现需按需划分为三个部门子网：\n• 教学部：需容纳 500 台主机\n• 实验中心：需容纳 240 台主机\n• 行政楼：需容纳 110 台主机\n\n请给出变长子网掩码（VLSM）最优划分方案，写出各子网的网络地址、子网掩码前缀长度及可用主机地址范围。',
      correctAnswer:
        '教学部：202.202.32.0/23（可用地址 202.202.32.1 ~ 202.202.33.254，510台）\n实验中心：202.202.34.0/24（可用地址 202.202.34.1 ~ 202.202.34.254，254台）\n行政楼：202.202.35.0/25（可用地址 202.202.35.1 ~ 202.202.35.126，126台）',
      analysis:
        '【分步踩分点解析】\n步骤 1（从大到小排序，主机数 +2 向上取 2 的幂）：\n• 教学部：500 + 2 = 502 ≤ 512 = 2^9 → 主机位 9 位 → 掩码前缀 32 - 9 = /23；\n• 实验中心：240 + 2 = 242 ≤ 256 = 2^8 → 主机位 8 位 → 掩码前缀 32 - 8 = /24；\n• 行政楼：110 + 2 = 112 ≤ 128 = 2^7 → 主机位 7 位 → 掩码前缀 32 - 7 = /25。\n\n步骤 2（依次紧邻划分且满足边界对齐）：\n• 原始地址块 202.202.32.0/22 覆盖 202.202.32.0 ~ 202.202.35.255（共 1024 个地址）；\n• 教学部取 202.202.32.0/23（覆盖 32.0 ~ 33.255）；\n• 实验中心紧接取 202.202.34.0/24（覆盖 34.0 ~ 34.255）；\n• 行政楼紧接取 202.202.35.0/25（覆盖 35.0 ~ 35.127），剩余 35.128/25 保留。\n\n避坑提示：切记减去全 0 网络地址和全 1 广播地址，且先划大块才能天然满足二进制边界对齐！',
    },
    {
      chapter: '第5章 传输层：TCP可靠传输与拥塞控制',
      knowledgePoint: 'TCP拥塞控制',
      type: '填空',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于第5章作业同源变式',
      stem: 'TCP 发送方在 cwnd = 18 MSS 时发生重传计时器超时，则新的慢开始阈值 ssthresh = ____ MSS，拥塞窗口 cwnd 被置为 ____ MSS。',
      correctAnswer: '9；1',
      analysis:
        '【踩分点解析】\n1. 重传计时器超时意味着网络出现严重拥塞；\n2. 规则：新 ssthresh = floor(cwnd / 2) = floor(18 / 2) = 9 MSS；\n3. 同时 cwnd 立即重置为 1 MSS，重新执行慢开始算法（注意与收到 3 个冗余 ACK 的快恢复区分！）。',
    },
    {
      chapter: '第6章 应用层：DNS解析与HTTP持久连接',
      knowledgePoint: 'DNS域名解析',
      type: '简答',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于期末简答题风格生成',
      stem: '简述 DNS 高速缓存（TTL 机制）对互联网解析性能与数据一致性的双重影响。',
      correctAnswer:
        '① 性能提升：命中本地缓存直接返回 IP，大幅减少跨国根/权威服务器查询的往返时延（RTT）与全网 DNS 流量；\n② 一致性权衡：由于映射非永久有效，若目标主机更换 IP，在旧记录 TTL 到期前客户端仍会拿到过期的旧 IP，因此需按业务变更频率合理设置 TTL。',
      analysis:
        '【阅卷踩分点】\n简答题务必正反两面作答：\n• 正面（性能优化，占 50%）：降低查询延迟、减轻根域名及顶级域名服务器负载；\n• 反面（一致性代价，占 50%）：TTL 倒计时结束前存在 IP 变更滞后风险，需权衡缓存命中率与更新及时性。',
    },
  ],
  os: [
    {
      chapter: '第4章 进程同步与PV操作',
      knowledgePoint: 'PV操作与进程同步',
      type: '单选',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于OS期末经典PV高频考点生成',
      stem: '在经典生产者—消费者问题（缓冲区大小为 N）中，设互斥信号量 mutex = 1、空槽信号量 empty = N、满槽信号量 full = 0。若生产者进程中误将 P(mutex) 写在 P(empty) 之前，最可能导致什么后果？',
      options: [
        '缓冲区发生数据覆盖',
        '当缓冲区满时生产者持锁阻塞，导致生产者与消费者发生死锁',
        '消费者无法读取到任何数据但不会死锁',
        '程序运行结果完全等价，只是并发度略低',
      ],
      correctAnswer: '当缓冲区满时生产者持锁阻塞，导致生产者与消费者发生死锁',
      analysis:
        '【踩分点解析】\n1. PV 操作黄金法则：「先申请资源（同步信号量），再加互斥锁（互斥信号量）」，即先 P(empty) 再 P(mutex)；\n2. 若颠倒顺序：当缓冲区已满（empty = 0）时，生产者先执行 P(mutex) 成功拿到互斥锁，随后在 P(empty) 上阻塞；\n3. 此时消费者想消费腾出空位，却在 P(mutex) 处被阻塞，双方互相等待形成典型死锁！',
    },
    {
      chapter: '第6章 虚拟内存与页面置换',
      knowledgePoint: '页面置换算法与Belady异常',
      type: '判断',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于OS虚拟内存高频辨析生成',
      stem: '【判断】在请求分页存储管理系统中，采用最近最久未使用（LRU）页面置换算法时，如果给进程分配的物理页框数增加，仍有可能出现缺页次数反而增多的 Belady 异常现象。',
      options: ['正确', '错误'],
      correctAnswer: '错误',
      analysis:
        '【踩分点解析】\n结论：错误！\n1. LRU 与最佳置换算法（OPT）均属于「栈式算法（Stack Algorithm）」，满足包含性：任意时刻分配 n 个页框时的内存页集合必定是分配 n+1 个页框时的子集；\n2. 因此 LRU 与 OPT 绝对不会出现 Belady 异常；\n3. 典型会出现 Belady 异常的算法是先进先出（FIFO）置换算法。',
    },
    {
      chapter: '第5章 死锁与银行家算法',
      knowledgePoint: '银行家算法安全性检测',
      type: '综合大题',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于OS期末压轴计算题同源变式',
      stem: '【银行家算法精练】某系统共有 A、B、C 三类资源，当前时刻各进程的最大需求矩阵 Max、已分配矩阵 Allocation 如下，且当前可用资源向量 Available = (3, 3, 2)：\n\n进程 | Max(A,B,C) | Allocation(A,B,C)\nP0   | (7, 5, 3)  | (0, 1, 0)\nP1   | (3, 2, 2)  | (2, 0, 0)\nP2   | (9, 0, 2)  | (3, 0, 2)\nP3   | (2, 2, 2)  | (2, 1, 1)\nP4   | (4, 3, 3)  | (0, 0, 2)\n\n要求：\n(1) 计算各进程的需求矩阵 Need；\n(2) 判断当前系统是否处于安全状态？若是，写出一个安全序列；\n(3) 若此时进程 P1 发出资源请求 Request1 = (1, 0, 2)，系统能否立即满足该请求？请写出检验步骤。',
      correctAnswer:
        '(1) Need: P0(7,4,3), P1(1,2,2), P2(6,0,0), P3(0,1,1), P4(4,3,1)\n(2) 安全！安全序列如 <P1, P3, P4, P2, P0>（或 <P1, P3, P0, P2, P4>）\n(3) 可以立即分配！试探分配后仍存在安全序列 <P1, P3, P4, P0, P2>。',
      analysis:
        '【分步踩分点解析】\n(1) 计算 Need = Max - Allocation（3分）：\n• Need[P0] = (7,4,3)\n• Need[P1] = (1,2,2)\n• Need[P2] = (6,0,0)\n• Need[P3] = (0,1,1)\n• Need[P4] = (4,3,1)\n\n(2) 安全性检验（4分）：\n初始 Work = Available = (3,3,2)\n• 选 P1：Need(1,2,2) ≤ (3,3,2) → 释放后 Work = (3,3,2)+(2,0,0) = (5,3,2)\n• 选 P3：Need(0,1,1) ≤ (5,3,2) → 释放后 Work = (5,3,2)+(2,1,1) = (7,4,3)\n• 选 P4：Need(4,3,1) ≤ (7,4,3) → 释放后 Work = (7,4,3)+(0,0,2) = (7,4,5)\n• 选 P2：Need(6,0,0) ≤ (7,4,5) → 释放后 Work = (7,4,5)+(3,0,2) = (10,4,7)\n• 选 P0：Need(7,4,3) ≤ (10,4,7) → 释放后 Work = (10,5,7)\n所有进程均可完成，故系统处于安全状态。\n\n(3) P1 请求 Request1 = (1,0,2) 检验（5分）：\n• 步骤① 检查 Request1(1,0,2) ≤ Need1(1,2,2) ✓；\n• 步骤② 检查 Request1(1,0,2) ≤ Available(3,3,2) ✓；\n• 步骤③ 试探分配：Available 变为 (2,3,0)，Allocation1 变为 (3,0,2)，Need1 变为 (0,2,0)；\n• 步骤④ 对新状态跑安全性算法：Work=(2,3,0) → P1(0,2,0) 完成得 Work=(5,3,2) → P3(0,1,1) 得 (7,4,3) → P4(4,3,1) 得 (7,4,5) → P0(7,4,3) 得 (7,5,5) → P2(6,0,0) 得 (10,5,7)，找到安全序列 <P1,P3,P4,P0,P2>，因此允许正式分配！',
    },
    {
      chapter: '第6章 内存管理与分页地址变换',
      knowledgePoint: '分页存储与地址变换',
      type: '填空',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于OS第6章计算高频填空生成',
      stem: '某计算机采用 32 位虚拟地址空间，按字节编址，页面大小为 4 KB（4096 B），则虚拟地址中的页内偏移量占 ____ 位，页号占 ____ 位。',
      correctAnswer: '12；20',
      analysis:
        '【踩分点解析】\n1. 页面大小 4 KB = 4 × 1024 B = 2^12 B，故页内偏移量占 12 位；\n2. 虚拟地址总长 32 位，因此页号位宽 = 32 - 12 = 20 位（对应最多 2^20 = 1M 个虚拟页）。',
    },
    {
      chapter: '第3章 进程与线程',
      knowledgePoint: '进程与线程调度',
      type: '简答',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于OS第3章核心简答题生成',
      stem: '简述进程与线程的核心区别，并说明为何同一进程内的线程切换开销远小于进程切换开销？',
      correctAnswer:
        '① 核心区别：进程是系统进行资源分配和保护的基本单位，拥有独立地址空间；线程是 CPU 独立调度和分派的基本单位，共享所属进程的地址空间、打开文件等资源，仅私有 TCB、程序计数器 PC、寄存器组与栈。\n② 开销更小的原因：同一进程内线程切换不涉及虚拟地址空间（页表基址寄存器 CR3）切换，无需刷新 TLB 快表和大量 Cache，仅需保存/恢复少量寄存器与栈指针。',
      analysis:
        '【阅卷踩分点】\n1. 必背金句：「进程是资源分配的基本单位，线程是调度的基本单位」（2分）；\n2. 说清共享与私有资源（地址空间共享，栈/寄存器/PC 私有，2分）；\n3. 点出关键硬件开销：进程切换需切页表并导致 TLB 失效（TLB Flush），同进程线程切换无此开销（2分）。',
    },
  ],
  se: [
    {
      chapter: '第8章 软件测试与白盒覆盖',
      knowledgePoint: '白盒测试覆盖准则',
      type: '单选',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于软工期末开卷高频客观题生成',
      stem: '在白盒测试的逻辑覆盖准则中，以下关于各覆盖强度关系的描述，哪一项是正确的？',
      options: [
        '语句覆盖强于判定覆盖',
        '条件覆盖一定能满足判定覆盖',
        '判定—条件覆盖同时满足判定覆盖和条件覆盖',
        '路径覆盖比条件组合覆盖更弱',
      ],
      correctAnswer: '判定—条件覆盖同时满足判定覆盖和条件覆盖',
      analysis:
        '【踩分点解析】\n1. 覆盖强度阶梯（由弱到强）：语句覆盖 < 判定（分支）覆盖 < 判定—条件覆盖 < 条件组合覆盖 < 路径覆盖；\n2. 经典易错坑：单纯的「条件覆盖」不一定满足「判定覆盖」（可能每个条件都取了真假，但整个判定表达式结果始终为真或始终为假）；\n3. 因此选项 C 正确。',
    },
    {
      chapter: '第5章 总体设计与模块独立性',
      knowledgePoint: '高内聚低耦合设计原则',
      type: '判断',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于软工模块化设计高频辨析生成',
      stem: '【判断】在软件体系结构与模块化设计中，为了提升模块独立性，应当尽量采用「内容耦合」与「逻辑内聚」，避免使用「数据耦合」与「功能内聚」。',
      options: ['正确', '错误'],
      correctAnswer: '错误',
      analysis:
        '【踩分点解析】\n结论：错误（完全说反）！\n1. 模块独立性追求「低耦合、高内聚」；\n2. 耦合由低到高（好→差）：无直接耦合 → 数据耦合 → 标记耦合 → 控制耦合 → 公共耦合 → 内容耦合（最差）；\n3. 内聚由低到高（差→好）：偶然内聚 → 逻辑内聚 → 时间内聚 → 过程内聚 → 通信内聚 → 顺序内聚 → 功能内聚（最好）。',
    },
    {
      chapter: '第8章 白盒测试专题：控制流图与基本路径测试',
      knowledgePoint: 'McCabe环路复杂度与基本路径测试',
      type: '综合大题',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于软工九大应用分析题专题精练',
      stem: '【控制流图与基本路径测试精练】某折扣计算函数伪代码如下：\n1: int calcDiscount(int price, int isVip, int qty) {\n2:   int rate = 0;\n3:   if (price >= 200 && isVip == 1) {\n4:     rate = 20;\n5:   } else if (qty >= 5) {\n6:     rate = 10;\n7:   } else {\n8:     rate = 0;\n9:   }\n10:  return price * (100 - rate) / 100;\n11: }\n\n要求：\n(1) 写出控制流图中的判定节点拆解（注意复合条件 && 需拆分为两个独立判定节点！）；\n(2) 用至少两种公式计算 McCabe 环路复杂度 V(G)；\n(3) 写出对应数量的线性独立路径并给出每条路径的一组输入测试数据 (price, isVip, qty)。',
      correctAnswer:
        '(1) 复合判定拆为 3 个单条件判定节点：P1(price>=200)、P2(isVip==1)、P3(qty>=5)\n(2) V(G) = 判定节点数 P + 1 = 3 + 1 = 4（或 E - N + 2 = 10 - 8 + 2 = 4）\n(3) 4 条独立路径及用例：\n  • 路径1 (P1真→P2真→rate=20)：(300, 1, 1) → 预期 240\n  • 路径2 (P1真→P2假→P3真→rate=10)：(300, 0, 5) → 预期 270\n  • 路径3 (P1真→P2假→P3假→rate=0)：(300, 0, 2) → 预期 300\n  • 路径4 (P1假→P3假→rate=0)：(100, 1, 2) → 预期 100',
      analysis:
        '【考场踩分点解析】\n1. 最大扣分陷阱（占 3 分）：第 3 行 `price >= 200 && isVip == 1` 是复合条件，画控制流图算 V(G) 时必须拆成两个串联的单条件判定节点（短路求值：P1 为真才走 P2，P1 为假直接跳转 P3）！\n2. 环路复杂度 3 种等价公式（占 3 分）：\n   • V(G) = 判定节点数 P + 1 = 3 + 1 = 4；\n   • V(G) = 边数 E - 节点数 N + 2 = 4；\n   • V(G) = 控制流图划分出的封闭区域数 + 1（外部区域） = 4。\n3. 独立路径与测试用例设计（占 4 分）：每条新路径至少引入一条此前未经过的新边，且测试用例必须同时给出「输入参数」与「预期输出」。',
    },
    {
      chapter: '第1章 软件过程模型',
      knowledgePoint: '软件生命周期与过程模型',
      type: '填空',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于软工第1章核心概念生成',
      stem: '将瀑布模型的系统性与快速原型模型的迭代性相结合，并显式引入了「____分析」活动的软件过程模型是 ____ 模型。',
      correctAnswer: '风险；螺旋',
      analysis:
        '【踩分点解析】\n螺旋模型（Spiral Model）由 Barry Boehm 提出，每个迭代周期包含四个象限：制定计划 → 风险分析 → 实施工程 → 客户评估，最显著的特色就是风险驱动，适合大型高风险软件系统。',
    },
    {
      chapter: '第6章 面向对象设计原则',
      knowledgePoint: 'SOLID设计原则',
      type: '简答',
      sourceTag: 'AI同源变式题',
      schoolBadge: '基于软工开卷速查核心考点生成',
      stem: '简述面向对象设计中的「开闭原则（OCP）」与「依赖倒置原则（DIP）」的核心含义，并说明二者如何协同提升系统可维护性。',
      correctAnswer:
        '① 开闭原则（OCP）：软件实体（类、模块、函数）应对扩展开放，对修改关闭；新增需求时通过新增子类/实现类扩展，而非修改稳定旧代码。\n② 依赖倒置原则（DIP）：高层模块不应依赖低层模块，二者都应依赖其抽象（接口/抽象类）；抽象不应依赖细节，细节应依赖抽象。\n③ 协同关系：DIP 通过引入抽象接口解耦具体实现，是落地 OCP「不改旧代码即可扩展新实现」的关键技术手段。',
      analysis:
        '【阅卷踩分点】\n1. 准确写出 OCP 定义（「对扩展开放，对修改关闭」，2分）；\n2. 准确写出 DIP 定义（「面向接口/抽象编程，不依赖具体实现」，2分）；\n3. 说明两者的因果协同关系（DIP 是手段，OCP 是目标，2分）。',
    },
  ],
};

function parseMultiAnswerLetters(ans: string): string[] {
  const letters = (ans.toUpperCase().match(/[A-E]/g) || []);
  return Array.from(new Set(letters)).sort();
}

function isMultiAnswerMatch(chosenJoined: string, correctAnswer: string): boolean {
  const a = parseMultiAnswerLetters(chosenJoined);
  const b = parseMultiAnswerLetters(correctAnswer);
  return a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
}

function isOptionMatch(opt: string, optIdx: number, correctAnswer: string): boolean {
  const cleanOpt = opt.trim();
  const cleanAns = correctAnswer.trim();
  if (!cleanOpt || !cleanAns) return false;
  if (cleanOpt === cleanAns) return true;
  const letter = String.fromCharCode(65 + optIdx);
  if (/^[A-Ea-e]$/.test(cleanAns) && cleanAns.toUpperCase() === letter) return true;
  const stripPrefix = (s: string) => s.replace(/^[A-Ea-e][.、)\s:：]+/, '').trim();
  const strippedOpt = stripPrefix(cleanOpt);
  const strippedAns = stripPrefix(cleanAns);
  if (strippedOpt && strippedAns && strippedOpt === strippedAns) return true;
  return false;
}

function stripOptionLetterPrefix(opt: string): string {
  return opt.replace(/^[A-Ea-e][.、)\s:：]+/, '').trim() || opt;
}

function getBackupPoolForCourse(courseId: string): Omit<ExamQuestion, 'id' | 'courseId'>[] {
  if (COURSE_BACKUP_POOLS[courseId]) {
    return COURSE_BACKUP_POOLS[courseId];
  }
  return [...COURSE_BACKUP_POOLS.cn, ...COURSE_BACKUP_POOLS.os, ...COURSE_BACKUP_POOLS.se];
}

export const CampusQuizPanel: React.FC<CampusQuizPanelProps> = ({
  courseId,
  courseName,
  examBank,
  aiConfig,
  onOpenAISettings,
  onJumpToPpt,
  onJumpToGuide,
  onNotify,
}) => {
  // View mode: default to Studio Mode (一题一屏)
  const [viewMode, setViewMode] = useState<ViewMode>('studio');
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Filters
  const [selectedSource, setSelectedSource] = useState<'全部' | ExamQuestion['sourceTag']>('全部');
  const [selectedKp, setSelectedKp] = useState<string>('全部');
  const [selectedType, setSelectedType] = useState<'全部' | QuestionType>('全部');
  const [onlyWrong, setOnlyWrong] = useState<boolean>(false);

  // Local dynamically appended questions (AI variants & student-contributed exams)
  const [extraQuestions, setExtraQuestions] = useState<ExamQuestion[]>([]);
  const [variantCursor, setVariantCursor] = useState<number>(0);
  const [isGeneratingVariant, setIsGeneratingVariant] = useState<boolean>(false);

  // Answering, self-grading & AI grading states
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [multiDrafts, setMultiDrafts] = useState<Record<string, string[]>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [selfGrades, setSelfGrades] = useState<Record<string, SelfGradeStatus>>({});
  const [aiGrades, setAiGrades] = useState<Record<string, string>>({});
  const [aiGradingIds, setAiGradingIds] = useState<Record<string, boolean>>({});
  const [aiGradeErrors, setAiGradeErrors] = useState<Record<string, string>>({});

  // Contribute real exam modal state
  const [contribOpen, setContribOpen] = useState<boolean>(false);
  const [contribKp, setContribKp] = useState<string>('');
  const [contribCustomKp, setContribCustomKp] = useState<string>('');
  const [contribType, setContribType] = useState<QuestionType>('综合大题');
  const [contribSchoolBadge, setContribSchoolBadge] = useState<string>('重庆大学 · 2025 期末回忆版');
  const [contribStem, setContribStem] = useState<string>('');
  const [contribOptionsText, setContribOptionsText] = useState<string>('');
  const [contribAnswer, setContribAnswer] = useState<string>('');
  const [contribAnalysis, setContribAnalysis] = useState<string>('');
  const [desensitizedChecked, setDesensitizedChecked] = useState<boolean>(true);

  const combinedBank = useMemo(() => {
    const exact = [...extraQuestions, ...examBank].filter((q) => q.courseId === courseId);
    return exact.length > 0 ? exact : [...extraQuestions, ...examBank];
  }, [examBank, extraQuestions, courseId]);

  const sourceCategories = useMemo(() => {
    const counts = new Map<ExamQuestion['sourceTag'], number>();
    combinedBank.forEach((q) => {
      counts.set(q.sourceTag, (counts.get(q.sourceTag) || 0) + 1);
    });
    const preferredOrder: ExamQuestion['sourceTag'][] = [
      '智慧树习题',
      '本校原题',
      '老师作业原题',
      '经典教材母题',
      'AI同源变式题',
    ];
    return preferredOrder
      .filter((tag) => (counts.get(tag) || 0) > 0)
      .map((tag) => ({ tag, count: counts.get(tag) || 0 }));
  }, [combinedBank]);

  const knowledgePoints = useMemo(() => {
    const set = new Set<string>(['全部']);
    combinedBank.forEach((q) => {
      if (selectedSource !== '全部' && q.sourceTag !== selectedSource) return;
      if (q.knowledgePoint?.trim()) set.add(q.knowledgePoint.trim());
    });
    return Array.from(set).slice(0, selectedSource === '智慧树习题' ? 30 : 18);
  }, [combinedBank, selectedSource]);

  // Reset filters & sync contrib default KP when switching course
  useEffect(() => {
    setSelectedSource('全部');
    setSelectedKp('全部');
    setSelectedType('全部');
    setOnlyWrong(false);
    setCurrentIndex(0);
  }, [courseId]);

  useEffect(() => {
    const firstRealKp = knowledgePoints.find((k) => k !== '全部') || `${courseName}核心考点`;
    setContribKp(firstRealKp);
  }, [courseId, courseName, knowledgePoints]);

  const getQuestionStatus = (q: ExamQuestion): 'mastered' | 'review' | 'unanswered' => {
    const isMcq = Array.isArray(q.options) && q.options.length > 0;
    if (isMcq && q.options) {
      const chosen = userAnswers[q.id];
      if (chosen !== undefined) {
        if (q.type === '多选') {
          return isMultiAnswerMatch(chosen, q.correctAnswer) ? 'mastered' : 'review';
        }
        const chosenIdx = q.options.indexOf(chosen);
        const correct = isOptionMatch(chosen, chosenIdx >= 0 ? chosenIdx : 0, q.correctAnswer);
        return correct ? 'mastered' : 'review';
      }
      return 'unanswered';
    }
    const sg = selfGrades[q.id];
    if (sg === 'mastered') return 'mastered';
    if (sg === 'review') return 'review';
    return 'unanswered';
  };

  // Count all wrong/review questions in current course
  const totalReviewCount = useMemo(() => {
    return combinedBank.filter((q) => getQuestionStatus(q) === 'review').length;
  }, [combinedBank, userAnswers, selfGrades]);

  const filteredQuestions = useMemo(() => {
    return combinedBank.filter((q) => {
      const srcOk = selectedSource === '全部' || q.sourceTag === selectedSource;
      const kpOk = selectedKp === '全部' || q.knowledgePoint === selectedKp;
      const typeOk = selectedType === '全部' || q.type === selectedType;
      const wrongOk = !onlyWrong || getQuestionStatus(q) === 'review';
      return srcOk && kpOk && typeOk && wrongOk;
    });
  }, [combinedBank, selectedSource, selectedKp, selectedType, onlyWrong, userAnswers, selfGrades]);

  // Clamp currentIndex safely whenever filtered list length shrinks
  useEffect(() => {
    if (filteredQuestions.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= filteredQuestions.length) {
      setCurrentIndex(filteredQuestions.length - 1);
    }
  }, [filteredQuestions.length, currentIndex]);

  // Keyboard arrow navigation in Studio Mode (ignoring inputs/textareas)
  useEffect(() => {
    if (viewMode !== 'studio' || contribOpen || filteredQuestions.length <= 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((prev) => Math.min(filteredQuestions.length - 1, prev + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, contribOpen, filteredQuestions.length]);

  // Progress & Accuracy stats for current course
  const courseStats = useMemo(() => {
    let mcqTotal = 0;
    let mcqCorrect = 0;
    let mastered = 0;
    let review = 0;
    combinedBank.forEach((q) => {
      const isMcq = Array.isArray(q.options) && q.options.length > 0;
      const status = getQuestionStatus(q);
      if (status === 'mastered') mastered += 1;
      if (status === 'review') review += 1;
      if (isMcq && q.options && userAnswers[q.id] !== undefined) {
        mcqTotal += 1;
        if (q.type === '多选') {
          if (isMultiAnswerMatch(userAnswers[q.id], q.correctAnswer)) {
            mcqCorrect += 1;
          }
        } else {
          const idx = q.options.indexOf(userAnswers[q.id]);
          if (isOptionMatch(userAnswers[q.id], idx >= 0 ? idx : 0, q.correctAnswer)) {
            mcqCorrect += 1;
          }
        }
      }
    });
    return { mcqTotal, mcqCorrect, mastered, review };
  }, [combinedBank, userAnswers, selfGrades]);

  const currentQuestion: ExamQuestion | undefined = filteredQuestions[currentIndex];

  const appendBackupVariant = (reasonNote?: string) => {
    const pool = getBackupPoolForCourse(courseId);
    let candidate = pool.find((item, idx) => {
      const matchesKp = selectedKp === '全部' || item.knowledgePoint === selectedKp;
      const matchesType = selectedType === '全部' || item.type === selectedType;
      return matchesKp && matchesType && idx >= variantCursor % pool.length;
    });

    if (!candidate) {
      candidate = pool.find((item) => {
        const matchesType = selectedType === '全部' || item.type === selectedType;
        return matchesType;
      });
    }

    if (!candidate) {
      const base = pool[variantCursor % pool.length];
      const targetType: QuestionType = selectedType !== '全部' ? selectedType : base.type;
      const targetKp = selectedKp !== '全部' ? selectedKp : base.knowledgePoint;
      candidate = {
        ...base,
        knowledgePoint: targetKp,
        type: targetType,
        stem:
          selectedKp !== '全部' && selectedKp !== base.knowledgePoint
            ? `【${courseName} · ${targetKp} 同源变式 #${variantCursor + 1}】结合本校历年期末考风，请分析「${targetKp}」在高频边界条件下的核心原理、关键步骤与典型易错得分点。`
            : base.stem,
        options:
          targetType === '单选'
            ? base.options && base.options.length >= 3
              ? base.options
              : [
                  '严格遵循教材核心定义与临界边界条件逐步推导',
                  '忽略前置约束条件直接套用简化结论',
                  '仅考虑单一正常路径而跳过异常/极值分支',
                  '无需校验参数单位与协议/算法状态转移条件',
                ]
            : targetType === '判断'
            ? ['正确', '错误']
            : undefined,
        correctAnswer:
          targetType === '判断'
            ? '正确'
            : targetType === '单选' && (!base.options || base.options.length < 3)
            ? '严格遵循教材核心定义与临界边界条件逐步推导'
            : base.correctAnswer,
      };
    }

    const newQ: ExamQuestion = {
      ...candidate,
      id: `eq-ai-${Date.now()}-${variantCursor}`,
      courseId,
    };

    setExtraQuestions((prev) => [newQ, ...prev]);
    setVariantCursor((c) => c + 1);
    if (onlyWrong) setOnlyWrong(false);
    setCurrentIndex(0);
    onNotify(
      reasonNote ||
        `已从《${courseName}》同源题库生成 1 道「${newQ.knowledgePoint} · ${newQ.type}」新题`
    );
  };

  const handleGenerateVariant = async () => {
    if (isGeneratingVariant) return;

    if (!isAIConfigured(aiConfig)) {
      appendBackupVariant();
      return;
    }

    setIsGeneratingVariant(true);
    try {
      const targetKp =
        selectedKp !== '全部'
          ? selectedKp
          : currentQuestion?.knowledgePoint ||
            knowledgePoints.find((k) => k !== '全部') ||
            `${courseName}核心考点`;
      const targetType: QuestionType =
        selectedType !== '全部' ? selectedType : variantCursor % 2 === 0 ? '单选' : '综合大题';

      const sysPrompt = `你是高校计算机/软件工程专业《${courseName}》期末命题专家。
请严格根据指定知识点和题型，命制 1 道高质量、贴合国内重点高校期末难度的原创同源新题。
必须严格返回合法 JSON（不要包含 markdown 代码块以外的多余解释），字段如下：
{
  "chapter": "对应章节名",
  "knowledgePoint": "${targetKp}",
  "type": "${targetType}",
  "stem": "完整清晰的题干（综合大题请适当换行分点）",
  "options": ["选项A原文（不带A.前缀）", "选项B原文", "选项C原文", "选项D原文"],
  "correctAnswer": "若为单选，必须与 options 中某一项文字完全一致；若为判断，填 正确 或 错误；若为填空/简答/综合大题，给出完整参考答案",
  "analysis": "分步详细解析与考场踩分点（可用换行分条）"
}
注意：当 type 为 填空 / 简答 / 综合大题 时，不要返回 options 字段或设为空数组；当 type 为 判断 时，options 必须是 ["正确", "错误"]。`;

      const userPrompt = `课程：《${courseName}》
指定考点：${targetKp}
指定题型：${targetType}
参考本校已有题风示例：${currentQuestion ? currentQuestion.stem.slice(0, 180) : '注重原理边界、计算推导与踩分点清晰'}
请立即命制 1 道全新题目并返回纯 JSON。`;

      const raw = await callAI(aiConfig, sysPrompt, userPrompt);
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('模型未返回有效 JSON 格式');
      }

      const parsed = JSON.parse(jsonMatch[0]) as Partial<ExamQuestion> & {
        options?: unknown;
      };

      if (!parsed.stem || !parsed.correctAnswer) {
        throw new Error('生成结果缺少题干或答案');
      }

      const resolvedType: QuestionType = (
        ['单选', '填空', '判断', '简答', '综合大题'] as QuestionType[]
      ).includes(parsed.type as QuestionType)
        ? (parsed.type as QuestionType)
        : targetType;

      let resolvedOptions: string[] | undefined;
      if (resolvedType === '判断') {
        resolvedOptions = ['正确', '错误'];
      } else if (resolvedType === '单选') {
        if (Array.isArray(parsed.options) && parsed.options.length >= 2) {
          resolvedOptions = parsed.options.slice(0, 4).map((o) => String(o).trim());
        } else {
          throw new Error('单选题缺少选项数组');
        }
      }

      const newQ: ExamQuestion = {
        id: `eq-live-ai-${Date.now()}`,
        courseId,
        chapter: String(parsed.chapter || currentQuestion?.chapter || `${courseName} · AI 命题专区`),
        knowledgePoint: String(parsed.knowledgePoint || targetKp),
        type: resolvedType,
        sourceTag: 'AI同源变式题',
        schoolBadge: `AI 实时命题 · ${getAIStatusLabel(aiConfig)}`,
        stem: String(parsed.stem).trim(),
        options: resolvedOptions,
        correctAnswer: String(parsed.correctAnswer).trim(),
        analysis: String(
          parsed.analysis || '已由 AI 实时生成该考点新题，请核对上方参考答案与关键步骤。'
        ).trim(),
      };

      setExtraQuestions((prev) => [newQ, ...prev]);
      setVariantCursor((c) => c + 1);
      if (onlyWrong) setOnlyWrong(false);
      // Make sure filters don't hide the newly generated question
      if (selectedKp !== '全部' && newQ.knowledgePoint !== selectedKp) {
        setSelectedKp('全部');
      }
      if (selectedType !== '全部' && newQ.type !== selectedType) {
        setSelectedType('全部');
      }
      setCurrentIndex(0);
      onNotify(`⚡ AI 实时命制完成！已为你置顶 1 道「${newQ.knowledgePoint} · ${newQ.type}」新题`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '请求异常';
      appendBackupVariant(`实时 AI 出题未成功（${msg.slice(0, 36)}），已为你切入本地同源题库新题`);
    } finally {
      setIsGeneratingVariant(false);
    }
  };

  const handleGradeWithAI = async (q: ExamQuestion) => {
    if (!isAIConfigured(aiConfig)) {
      onNotify('尚未配置 AI 引擎：接入本地 Ollama 或 Gemini / DeepSeek API Key 即可一键批改大题！');
      onOpenAISettings();
      return;
    }

    const userAnswer = (draftAnswers[q.id] || '').trim();
    if (!userAnswer) {
      onNotify('请先在上方作答区写下你的解题步骤或关键思路，再点击 AI 批改！');
      return;
    }

    setAiGradingIds((prev) => ({ ...prev, [q.id]: true }));
    setAiGradeErrors((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });

    try {
      const feedback = await gradeSubjectiveAnswer({
        cfg: aiConfig,
        courseName,
        stem: q.stem,
        referenceAnswer: q.correctAnswer,
        referenceAnalysis: q.analysis,
        userAnswer,
      });
      setAiGrades((prev) => ({ ...prev, [q.id]: feedback.trim() }));
      setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
      onNotify('⚡ AI 阅卷批改已完成！已为你标注得分点与漏答提示');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI 批改请求失败，请检查引擎配置';
      setAiGradeErrors((prev) => ({ ...prev, [q.id]: message }));
      onNotify(`AI 批改失败：${message}`);
    } finally {
      setAiGradingIds((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  const handleMarkSelfGrade = (q: ExamQuestion, status: SelfGradeStatus) => {
    setSelfGrades((prev) => ({ ...prev, [q.id]: status }));
    if (status === 'mastered') {
      onNotify(`✓ 已将「${q.knowledgePoint}」标记为掌握，答题卡已点亮绿灯！`);
    } else {
      onNotify(`✗ 已加入错题/待复习本，可开启“只刷错题/待复习”集中攻克！`);
    }
  };

  const handleResetQuestion = (q: ExamQuestion) => {
    setUserAnswers((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    setMultiDrafts((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    setRevealedIds((prev) => ({ ...prev, [q.id]: false }));
    setSelfGrades((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    setAiGrades((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    setAiGradeErrors((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
  };

  const handleSubmitContribution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribStem.trim() || !contribAnswer.trim()) {
      onNotify('请填写完整的真题题干与参考答案');
      return;
    }

    const finalKp =
      contribKp === '__custom__'
        ? contribCustomKp.trim() || `${courseName}核心考点`
        : contribKp || `${courseName}核心考点`;

    let parsedOptions: string[] | undefined;
    if (contribType === '判断') {
      parsedOptions = ['正确', '错误'];
    } else if (contribType === '单选' && contribOptionsText.trim()) {
      const lines = contribOptionsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length >= 2) {
        parsedOptions = lines.slice(0, 4);
      }
    }

    const newExam: ExamQuestion = {
      id: `eq-contrib-${Date.now()}`,
      courseId,
      chapter: `${courseName} · 本校真题共建库`,
      knowledgePoint: finalKp,
      type: contribType,
      sourceTag: '本校原题',
      schoolBadge: contribSchoolBadge.trim() || '本校同学脱敏贡献',
      stem: contribStem.trim(),
      options: parsedOptions,
      correctAnswer: contribAnswer.trim(),
      analysis:
        contribAnalysis.trim() ||
        '由本校同学脱敏贡献并通过学链共建飞轮审核入库，已自动关联对应课程与章节考点。',
    };

    setExtraQuestions((prev) => [newExam, ...prev]);
    setSelectedKp('全部');
    setSelectedType('全部');
    setOnlyWrong(false);
    setCurrentIndex(0);
    setContribOpen(false);
    setContribStem('');
    setContribOptionsText('');
    setContribAnswer('');
    setContribAnalysis('');
    setContribCustomKp('');
    onNotify('感谢共建！真题已自动脱敏并置顶加入本校题库（积分 +20）');
  };

  const getProvenanceBadgeStyle = (sourceTag: ExamQuestion['sourceTag']) => {
    switch (sourceTag) {
      case '智慧树习题':
        return 'bg-teal-50 text-teal-800 border-teal-300';
      case '本校原题':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'AI同源变式题':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case '老师作业原题':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case '经典教材母题':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  // Shared renderer for a question card's interactive body (used in both Studio Mode & List Mode)
  const renderQuestionInteractiveBody = (q: ExamQuestion, isStudio: boolean) => {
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
    const isGradingAI = Boolean(aiGradingIds[q.id]);
    const aiFeedback = aiGrades[q.id];
    const aiError = aiGradeErrors[q.id];

    return (
      <div className="space-y-4">
        {/* Crisp Full Question Stem */}
        <div
          className={`rounded-xl ${
            isStudio
              ? 'bg-slate-50/80 border border-slate-200/80 p-4 sm:p-5'
              : 'bg-slate-50/50 border border-slate-100 p-3.5'
          }`}
        >
          <p
            className={`${
              isStudio ? 'text-[15px] sm:text-base' : 'text-sm'
            } text-slate-900 font-medium leading-relaxed whitespace-pre-wrap break-words`}
          >
            {q.stem}
          </p>
        </div>

        {/* MCQ / True-False Interactive Option Cards */}
        {isMcq && q.options && (
          <div className="space-y-3">
            <div
              className={`grid grid-cols-1 ${
                q.options.length === 2 ? 'sm:grid-cols-2' : isStudio ? 'sm:grid-cols-2' : 'sm:grid-cols-2'
              } gap-2.5`}
            >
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
                const letterLabel =
                  q.options && q.options.length > 2
                    ? letter
                    : optIdx === 0
                    ? '✓'
                    : '✗';
                const displayText =
                  q.options && q.options.length > 2 ? stripOptionLetterPrefix(opt) : opt;

                let cardClass =
                  'border-slate-200 bg-white text-slate-800 hover:bg-indigo-50/70 hover:border-indigo-300 shadow-2xs';
                let badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';

                if (chosen !== undefined) {
                  if (isRightOption && isSelected) {
                    cardClass =
                      'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold shadow-xs ring-1 ring-emerald-200';
                    badgeClass = 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isRightOption && !isSelected) {
                    cardClass = isMulti
                      ? 'border-amber-400 bg-amber-50/80 text-amber-950 font-semibold shadow-xs ring-1 ring-amber-200'
                      : 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold shadow-xs ring-1 ring-emerald-200';
                    badgeClass = isMulti
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isSelected) {
                    cardClass =
                      'border-rose-400 bg-rose-50 text-rose-950 font-semibold shadow-xs ring-1 ring-rose-200';
                    badgeClass = 'bg-rose-500 text-white border-rose-500';
                  } else {
                    cardClass = 'border-slate-200/80 bg-slate-50/50 text-slate-400';
                    badgeClass = 'bg-slate-100 text-slate-400 border-slate-200';
                  }
                } else if (isMulti && isSelected) {
                  cardClass =
                    'border-indigo-500 bg-indigo-50/90 text-indigo-950 font-semibold shadow-xs ring-1 ring-indigo-300';
                  badgeClass = 'bg-indigo-600 text-white border-indigo-600';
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
                        setUserAnswers((prev) => ({ ...prev, [q.id]: opt }));
                        setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
                      }
                    }}
                    className={`group text-left flex items-start justify-between gap-3 ${
                      isStudio ? 'px-4 py-3.5 text-sm' : 'px-3.5 py-2.5 text-xs sm:text-sm'
                    } rounded-xl border transition cursor-pointer ${cardClass}`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold mt-0.5 transition ${badgeClass}`}
                      >
                        {letterLabel}
                      </span>
                      <span className="leading-relaxed whitespace-pre-wrap break-words">
                        {displayText}
                      </span>
                    </div>
                    {chosen !== undefined && isRightOption && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    {chosen !== undefined && isSelected && !isRightOption && (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* MCQ Status & Redo Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                {chosen !== undefined ? (
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                        isMcqCorrect
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {isMcqCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          回答正确！已点亮绿灯
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" />
                          {isMulti ? `已选 ${chosen}，正确答案 ${q.correctAnswer}（黄框为漏选项）` : '回答有误，已自动记入错题本，请核对下方解析'}
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResetQuestion(q)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      重做本题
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
                          setUserAnswers((prev) => ({ ...prev, [q.id]: joined }));
                          setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45 shadow-xs transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        确认提交多选（已选 {multiDraft.length > 0 ? multiDraft.join('') : '0 项'}）
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          收起参考答案与解析
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          直接查看参考答案与解析
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Non-MCQ (填空 / 简答 / 综合大题) Interactive Workspace */}
        {!isMcq && (
          <div className="space-y-3">
            {/* Interactive Draft Textarea */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <PenLine className="w-3.5 h-3.5 text-indigo-600" />
                  我的作答 / 解题思路草稿
                </label>
                <div className="flex items-center gap-2">
                  {selfGrade === 'mastered' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      已掌握
                    </span>
                  )}
                  {selfGrade === 'review' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <AlertTriangle className="w-3 h-3" />
                      已加入错题本
                    </span>
                  )}
                  {draft.length > 0 && (
                    <span className="text-[11px] text-slate-400">已写 {draft.length} 字</span>
                  )}
                </div>
              </div>
              <textarea
                rows={isStudio ? 5 : 3}
                value={draft}
                onChange={(e) =>
                  setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder={
                  q.type === '填空'
                    ? '在此填写你的答案（多个空可用分号或换行分隔）…'
                    : '在此写出你的关键推导步骤、公式或得分关键词，完成后可核对参考解析或点击「⚡ AI 批改我的作答」获取精准估分点评…'
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 transition resize-y leading-relaxed"
              />
            </div>

            {/* Two Prominent Action Buttons + Self-Grade Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                >
                  {isRevealed ? (
                    <>
                      <EyeOff className="w-4 h-4" />
                      收起参考答案与解析
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      核对参考答案与完整分步解析
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isGradingAI}
                  onClick={() => handleGradeWithAI(q)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 shadow-xs transition cursor-pointer"
                >
                  {isGradingAI ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      AI 阅卷批改中…
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-300" />
                      ⚡ AI 批改我的作答
                    </>
                  )}
                </button>
              </div>

              {/* Self-mark buttons directly accessible */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleMarkSelfGrade(q, 'mastered')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    selfGrade === 'mastered'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ✓ 我掌握了
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkSelfGrade(q, 'review')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    selfGrade === 'review'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                      : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  ✗ 加入错题本
                </button>
              </div>
            </div>

            {/* AI Grading Error Notice */}
            {aiError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-2">
                <span>AI 批改出错：{aiError}</span>
                <button
                  type="button"
                  onClick={onOpenAISettings}
                  className="shrink-0 underline font-semibold hover:text-rose-900 cursor-pointer"
                >
                  检查 AI 配置
                </button>
              </div>
            )}

            {/* Real AI Grading Report Card */}
            {aiFeedback && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-white">
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-indigo-950">
                      AI 阅卷批改报告
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-white text-indigo-700 border border-indigo-200 font-medium">
                      {getAIStatusLabel(aiConfig)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGradeWithAI(q)}
                    disabled={isGradingAI}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    重新批改
                  </button>
                </div>
                <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                  {aiFeedback}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Direct Source Location Anchor Strip (PPT Page + Review Guide) */}
        {q.sourceRef && (q.sourceRef.pptLabel || q.sourceRef.guideLabel) && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              原文定位：
            </span>
            {q.sourceRef.pptDeckId && q.sourceRef.pptLabel && (
              <button
                type="button"
                onClick={() => {
                  if (onJumpToPpt && q.sourceRef?.pptDeckId) {
                    onJumpToPpt(q.sourceRef.pptDeckId, q.sourceRef.pptPage || 1);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-semibold transition cursor-pointer"
              >
                <Presentation className="w-3.5 h-3.5" />
                🎓 跳至原版课件：{q.sourceRef.pptLabel}
              </button>
            )}
            {q.sourceRef.guideDocId && q.sourceRef.guideLabel && (
              <button
                type="button"
                onClick={() => {
                  if (onJumpToGuide && q.sourceRef?.guideDocId) {
                    onJumpToGuide(q.sourceRef.guideDocId, q.sourceRef.guideKeyword || '');
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold transition cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                📚 跳至精讲原文：{q.sourceRef.guideLabel}
              </button>
            )}
            <a
              href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(`${courseName} ${q.knowledgePoint}`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold transition"
            >
              <Video className="w-3.5 h-3.5" />
              B站看考点视频
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`https://www.douyin.com/search/${encodeURIComponent(`${courseName} ${q.knowledgePoint}`)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-semibold transition"
            >
              抖音速懂
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Revealed Reference Answer & Full Step-by-step Analysis Card */}
        {isRevealed && (
          <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/45 p-4 sm:p-5 space-y-3.5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase tracking-wide">
                <BookmarkCheck className="w-4 h-4 text-emerald-600" />
                参考答案
              </div>
              <div className="text-xs sm:text-sm text-slate-900 font-medium leading-relaxed whitespace-pre-wrap break-words bg-white/90 rounded-xl border border-emerald-200/60 px-3.5 py-2.5">
                {q.correctAnswer}
              </div>
            </div>

            {/* Zero-Foundation Formula & Variable Breakdown */}
            {q.formulaGuide && (
              <div className="rounded-xl border border-indigo-200 bg-white p-3.5 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                  <Calculator className="w-4 h-4 text-indigo-600" />
                  核心公式与每个变量的含义（零基础先看懂字母代表啥）
                </div>
                <div className="font-mono text-xs sm:text-[13px] font-bold text-indigo-950 bg-indigo-50/80 border border-indigo-200/80 rounded-lg px-3 py-2 overflow-x-auto">
                  {q.formulaGuide.formula}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.formulaGuide.variables.map((v, vi) => (
                    <div
                      key={vi}
                      className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-2 text-xs"
                    >
                      <span className="shrink-0 font-mono font-bold text-indigo-700 bg-white border border-indigo-200 px-1.5 py-0.5 rounded">
                        {v.symbol}
                      </span>
                      <span className="text-slate-700 leading-relaxed">{v.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Zero-Foundation Step-by-Step Reasoning */}
            {q.stepByStep && q.stepByStep.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/55 p-3.5 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <Footprints className="w-4 h-4 text-amber-600" />
                  零基础分步推演（每一步为什么这么做）
                </div>
                <ol className="space-y-1.5">
                  {q.stepByStep.map((st, si) => (
                    <li
                      key={si}
                      className="text-xs sm:text-[13px] text-slate-800 leading-relaxed bg-white/90 rounded-lg border border-amber-200/70 px-3 py-2"
                    >
                      {st}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-emerald-200/70">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                <Award className="w-4 h-4 text-indigo-600" />
                完整分步解析与考场踩分点
              </div>
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                {q.analysis}
              </div>
            </div>

            {/* Convenient post-read mastery confirmation for non-MCQs */}
            {!isMcq && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-emerald-200/60">
                <span className="text-xs text-slate-500">
                  对照解析核对完思路后，给这道题打个状态标记（同步点亮顶部答题卡）：
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleMarkSelfGrade(q, 'mastered')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      selfGrade === 'mastered'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ✓ 我掌握了
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkSelfGrade(q, 'review')}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      selfGrade === 'review'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-rose-700 border-rose-300 hover:bg-rose-50'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    ✗ 加入错题本
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Studio Header & Filter Control Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        {/* Title Row + View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <BookMarked className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {courseName} · 校本精准刷题工作台
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                  当前 {filteredQuestions.length} / {combinedBank.length} 题
                </span>
                {courseStats.mastered > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    已掌握 {courseStats.mastered}
                  </span>
                )}
                {courseStats.mcqTotal > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                    客观题正确率 {courseStats.mcqCorrect}/{courseStats.mcqTotal}（
                    {Math.round((courseStats.mcqCorrect / courseStats.mcqTotal) * 100)}%）
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                一题一屏沉浸作答 · 支持大题草稿、分步踩分核对与真实 AI 阅卷批改
              </p>
            </div>
          </div>

          {/* View Mode Segmented Switcher */}
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode('studio')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'studio'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              🎯 沉浸刷题窗口（一题一屏）
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              📋 全库列表模式
            </button>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isGeneratingVariant}
              onClick={handleGenerateVariant}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60 transition shadow-xs cursor-pointer"
            >
              {isGeneratingVariant ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  AI 正在命制同考点新题…
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  ⚡ AI 再出一道同考点新题
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setContribOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              脱敏贡献一道本校真题（共建飞轮）
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAISettings}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
              isAIConfigured(aiConfig)
                ? 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {isAIConfigured(aiConfig)
              ? `已接入：${getAIStatusLabel(aiConfig)}`
              : '接入本地 Ollama / Gemini 解锁 AI 出题与批改'}
          </button>
        </div>

        {/* Filter Rows */}
        <div className="space-y-2.5 pt-2.5 border-t border-slate-100">
          {/* Source Category Filter (including dedicated 智慧树习题 category!) */}
          {sourceCategories.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 min-w-[78px]">
                <BookMarked className="w-3.5 h-3.5 text-teal-600" />
                题库分类
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSource('全部');
                    setSelectedKp('全部');
                    setCurrentIndex(0);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    selectedSource === '全部'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  全部题库（{combinedBank.length}）
                </button>
                {sourceCategories.map(({ tag, count }) => {
                  const isZhs = tag === '智慧树习题';
                  const active = selectedSource === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSelectedSource(tag);
                        setSelectedKp('全部');
                        setCurrentIndex(0);
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        active
                          ? isZhs
                            ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                            : 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : isZhs
                          ? 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {isZhs ? `🌳 ${tag}` : tag}（{count}）
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Knowledge Point Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 min-w-[78px]">
              <Filter className="w-3.5 h-3.5 text-indigo-500" />
              自选知识点
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
              {knowledgePoints.map((kp) => (
                <button
                  key={kp}
                  type="button"
                  onClick={() => {
                    setSelectedKp(kp);
                    setCurrentIndex(0);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    selectedKp === kp
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {kp}
                </button>
              ))}
            </div>
          </div>

          {/* Question Type Filter + Wrong-Only Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 min-w-[78px]">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                自选题型
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUESTION_TYPES.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setSelectedType(tp);
                      setCurrentIndex(0);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                      selectedType === tp
                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>

            {/* Only Wrong / Needs Review Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={onlyWrong}
              onClick={() => {
                setOnlyWrong((prev) => !prev);
                setCurrentIndex(0);
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                onlyWrong
                  ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-2xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition ${
                  onlyWrong ? 'bg-rose-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                    onlyWrong ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>只刷错题/待复习</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                  totalReviewCount > 0
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {totalReviewCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          {onlyWrong ? (
            <>
              <p className="text-sm font-bold text-slate-800">
                🎉 当前筛选下没有错题或待复习题目！
              </p>
              <p className="text-xs text-slate-500">
                做错的选择题或点击「✗ 加入错题本」的大题都会自动汇聚到这里，方便考前集中扫雷。
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOnlyWrong(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  退出错题本，继续刷全部题目
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-700">
                当前筛选组合（{selectedKp} · {selectedType}）暂无库存原题
              </p>
              <p className="text-xs text-slate-500">
                你可以立刻让 AI 基于《{courseName}》出题风格为你命制一道同考点新题，或重置筛选查看全部题库。
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isGeneratingVariant}
                  onClick={handleGenerateVariant}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  ⚡ AI 立刻生成一道「{selectedType === '全部' ? '精选' : selectedType}」新题
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKp('全部');
                    setSelectedType('全部');
                    setOnlyWrong(false);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置筛选
                </button>
              </div>
            </>
          )}
        </div>
      ) : viewMode === 'studio' && currentQuestion ? (
        /* ==================== STUDIO MODE (一题一屏) ==================== */
        <div className="space-y-4">
          {/* Top Answer Sheet Number Bar (答题卡题号条) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">答题卡题号条</span>
                <span className="text-[11px] text-slate-500">
                  点击题号瞬间跳转（共 {filteredQuestions.length} 题）
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                  当前题
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  答对/已掌握
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  错题/待复习
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300" />
                  未作答
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
              {filteredQuestions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const status = getQuestionStatus(q);
                let pillClass =
                  'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
                if (status === 'mastered') {
                  pillClass = isCurrent
                    ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-offset-1 ring-indigo-500 shadow-xs'
                    : 'bg-emerald-500 text-white border-emerald-500 hover:bg-emerald-600';
                } else if (status === 'review') {
                  pillClass = isCurrent
                    ? 'bg-rose-600 text-white border-rose-600 ring-2 ring-offset-1 ring-indigo-500 shadow-xs'
                    : 'bg-rose-500 text-white border-rose-500 hover:bg-rose-600';
                } else if (isCurrent) {
                  pillClass =
                    'bg-indigo-600 text-white border-indigo-600 ring-2 ring-indigo-200 shadow-xs';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    title={`第 ${idx + 1} 题 · ${q.type} · ${q.knowledgePoint}`}
                    className={`min-w-[32px] h-8 px-2 rounded-lg border text-xs font-bold transition cursor-pointer ${pillClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Single Focus Question Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-2xs">
                  第 {currentIndex + 1} / {filteredQuestions.length} 题
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getProvenanceBadgeStyle(
                    currentQuestion.sourceTag
                  )}`}
                >
                  {currentQuestion.sourceTag} · {currentQuestion.schoolBadge}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-900 text-white">
                  {currentQuestion.type}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                  #{currentQuestion.knowledgePoint}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">{currentQuestion.chapter}</span>
            </div>

            {/* Interactive Body */}
            {renderQuestionInteractiveBody(currentQuestion, true)}

            {/* Bottom Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-indigo-300 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                ← 上一题
              </button>

              <div className="text-center">
                <div className="text-xs font-bold text-slate-700">
                  进度 {currentIndex + 1} / {filteredQuestions.length}
                </div>
                <div className="text-[11px] text-slate-400 hidden sm:block">
                  支持键盘 ← / → 快速切换题目
                </div>
              </div>

              <button
                type="button"
                disabled={currentIndex >= filteredQuestions.length - 1}
                onClick={() =>
                  setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition cursor-pointer"
              >
                下一题 →
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== FULL LIST MODE (全库列表模式) ==================== */
        <div className="space-y-3.5">
          {filteredQuestions.map((q, index) => {
            const status = getQuestionStatus(q);
            const numBadgeClass =
              status === 'mastered'
                ? 'bg-emerald-500 text-white'
                : status === 'review'
                ? 'bg-rose-500 text-white'
                : 'bg-slate-100 text-slate-700';

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs hover:border-indigo-200 transition space-y-3.5"
              >
                {/* Provenance & Metadata Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-lg text-xs font-bold ${numBadgeClass}`}
                    >
                      {index + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getProvenanceBadgeStyle(
                        q.sourceTag
                      )}`}
                    >
                      {q.sourceTag} · {q.schoolBadge}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                      {q.type}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50/80 text-indigo-700">
                      #{q.knowledgePoint}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">{q.chapter}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex(index);
                        setViewMode('studio');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                    >
                      <Target className="w-3 h-3" />
                      单题沉浸
                    </button>
                  </div>
                </div>

                {renderQuestionInteractiveBody(q, false)}
              </div>
            );
          })}
        </div>
      )}

      {/* Contribute Real Campus Exam Modal */}
      {contribOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => setContribOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-indigo-50/70 border-b border-slate-200 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    脱敏贡献《{courseName}》本校真题 · 学链共建飞轮
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    去除个人水印与老师隐私，造福下届学弟学妹并获共建积分
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setContribOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitContribution} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    归属知识点
                  </label>
                  <select
                    value={contribKp}
                    onChange={(e) => setContribKp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    {knowledgePoints
                      .filter((kp) => kp !== '全部')
                      .map((kp) => (
                        <option key={kp} value={kp}>
                          {kp}
                        </option>
                      ))}
                    <option value="__custom__">+ 自定义新知识点…</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    题型分类
                  </label>
                  <select
                    value={contribType}
                    onChange={(e) => setContribType(e.target.value as QuestionType)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  >
                    <option value="单选">单选</option>
                    <option value="判断">判断</option>
                    <option value="填空">填空</option>
                    <option value="简答">简答</option>
                    <option value="综合大题">综合大题</option>
                  </select>
                </div>
              </div>

              {contribKp === '__custom__' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    自定义知识点名称
                  </label>
                  <input
                    type="text"
                    value={contribCustomKp}
                    onChange={(e) => setContribCustomKp(e.target.value)}
                    placeholder={`例如：${courseName}期末高频考点`}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  真题出处标签
                </label>
                <input
                  type="text"
                  value={contribSchoolBadge}
                  onChange={(e) => setContribSchoolBadge(e.target.value)}
                  placeholder="例如：重庆大学 · 2025 期末回忆版"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  题目内容 *
                </label>
                <textarea
                  rows={3}
                  value={contribStem}
                  onChange={(e) => setContribStem(e.target.value)}
                  placeholder="粘贴或输入脱敏后的题目题干（支持多行换行）…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
                />
              </div>

              {contribType === '单选' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    选择题选项（每行一个选项，最多 4 行）
                  </label>
                  <textarea
                    rows={4}
                    value={contribOptionsText}
                    onChange={(e) => setContribOptionsText(e.target.value)}
                    placeholder={'选项A内容\n选项B内容\n选项C内容\n选项D内容'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  参考答案 *
                </label>
                <textarea
                  rows={2}
                  value={contribAnswer}
                  onChange={(e) => setContribAnswer(e.target.value)}
                  placeholder={
                    contribType === '判断'
                      ? '填写「正确」或「错误」'
                      : contribType === '单选'
                      ? '填写正确选项的完整文字或对应字母（A/B/C/D）'
                      : '简明写出最终答案或关键数值'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  得分点与避坑提示（选填）
                </label>
                <textarea
                  rows={2}
                  value={contribAnalysis}
                  onChange={(e) => setContribAnalysis(e.target.value)}
                  placeholder="分享老师批卷扣分点或你的速记口诀…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
                />
              </div>

              <label className="flex items-center gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={desensitizedChecked}
                  onChange={(e) => setDesensitizedChecked(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>已自动清除个人学号、姓名批注与原卷版权水印，仅保留脱敏考点文本</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setContribOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={!desensitizedChecked}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  提交脱敏真题入库
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
