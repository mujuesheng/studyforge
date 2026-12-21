import React from 'react';
import { ExternalLink, PlayCircle, Video } from 'lucide-react';

export interface VideoTopicItem {
  chapter: string;
  title: string;
  keywords: string[];
  bilibiliQuery: string;
  douyinQuery: string;
  tip: string;
}

export const COURSE_VIDEO_CATALOG: Record<'os' | 'cn' | 'se', VideoTopicItem[]> = {
  os: [
    {
      chapter: '第1–2章',
      title: '操作系统概述、内核结构与 openEuler',
      keywords: ['并发/共享/虚拟/异步', '宏内核 vs 微内核', '系统调用', 'openEuler/ARM'],
      bilibiliQuery: '王道操作系统 概述 内核结构 系统调用',
      douyinQuery: '操作系统 宏内核 微内核 系统调用',
      tip: '重点区分用户态与内核态切换触发条件（中断/异常/访管指令）。',
    },
    {
      chapter: '第3–4章',
      title: '进程与线程、信号量 PV 操作与管程',
      keywords: ['进程状态转换', 'PCB', 'PV操作模板', '生产者消费者', '哲学家进餐'],
      bilibiliQuery: '操作系统 信号量 PV操作 生产者消费者 精讲',
      douyinQuery: '操作系统 PV操作 信号量 速成',
      tip: '牢记先 P(资源/空位) 再 P(mutex) 的防死锁铁律！',
    },
    {
      chapter: '第5章',
      title: '死锁四条件、资源分配图与银行家算法',
      keywords: ['死锁必要条件', '银行家算法安全序列', 'X(m-1)+1≤R'],
      bilibiliQuery: '操作系统 死锁 银行家算法 手把手例题',
      douyinQuery: '操作系统 银行家算法 死锁 安全序列',
      tip: '手算 Need = Max - Allocation，按 Work 循环找安全序列必拿大题满分。',
    },
    {
      chapter: '第6章',
      title: 'CPU 调度算法与甘特图计算',
      keywords: ['FCFS / SJF / RR / MLFQ', '周转时间', '带权周转时间'],
      bilibiliQuery: '操作系统 处理器调度 FCFS SJF RR 甘特图计算',
      douyinQuery: '操作系统 CPU调度 甘特图 周转时间',
      tip: '结合本站「画图 → OS 交互工坊」亲手拉一遍甘特图最快掌握。',
    },
    {
      chapter: '第7章',
      title: '内存管理、多级页表、TLB 与页面置换',
      keywords: ['连续分配', '页表级数与 EAT', 'FIFO/LRU/OPT/Clock', 'Belady异常'],
      bilibiliQuery: '操作系统 内存管理 多级页表 页面置换 LRU Clock',
      douyinQuery: '操作系统 页面置换 LRU Belady异常',
      tip: '区分内部碎片（分页/固定分区）与外部碎片（动态分区/分段）。',
    },
    {
      chapter: '第8–10章',
      title: '文件系统索引、I/O 方式（DMA）与磁盘调度',
      keywords: ['inode多级索引', '位示图/成组链接', 'DMA vs 中断', 'SCAN/C-SCAN'],
      bilibiliQuery: '操作系统 文件系统 索引节点 DMA 磁盘调度 SCAN',
      douyinQuery: '操作系统 磁盘调度 SCAN C-SCAN DMA',
      tip: '背熟 SCAN 电梯算法与 C-SCAN 单向循环扫描的寻道距离计算。',
    },
  ],
  cn: [
    {
      chapter: '第1–2章',
      title: '体系结构、时延计算、香农/奈氏公式与编码',
      keywords: ['发送时延 vs 传播时延', '曼彻斯特编码', '奈氏准则', '香农定理'],
      bilibiliQuery: '湖科大教书匠 计算机网络 物理层 香农 奈氏 曼彻斯特',
      douyinQuery: '计算机网络 香农公式 奈氏准则 曼彻斯特编码',
      tip: '注意区分 dB 信噪比换算 S/N = 10^(dB/10) 以及波特率=2×比特率。',
    },
    {
      chapter: '第3章',
      title: '数据链路层：CRC 校验、CSMA/CD 与交换机自学习',
      keywords: ['CRC 模2除法', '争用期与最小帧长64B', '二进制指数退避', '交换机转发表'],
      bilibiliQuery: '湖科大教书匠 数据链路层 CRC CSMA/CD 交换机自学习',
      douyinQuery: '计算机网络 CRC校验 CSMA/CD 最小帧长',
      tip: '记住传统 10M 以太网最小帧长 64B = 512 bit 的推导过程。',
    },
    {
      chapter: '第4章',
      title: '网络层：CIDR 子网划分、IP 分片、ARP 与路由协议',
      keywords: ['CIDR 最长前缀匹配', '子网划分', 'IP分片片偏移', 'RIP/OSPF/BGP'],
      bilibiliQuery: '湖科大教书匠 网络层 CIDR 子网划分 IP分片 RIP OSPF',
      douyinQuery: '计算机网络 CIDR 子网划分 IP分片 计算',
      tip: '片偏移以 8 字节为单位，每片数据载荷（除最后一片）必须是 8 的倍数。',
    },
    {
      chapter: '第5章',
      title: '运输层：停止等待利用率、连续 ARQ 与 TCP 拥塞控制',
      keywords: ['信道利用率 U', '三次握手/四次挥手', '慢开始/拥塞避免/快重传'],
      bilibiliQuery: '湖科大教书匠 运输层 TCP 拥塞控制 三次握手 滑动窗口',
      douyinQuery: '计算机网络 TCP拥塞控制 三次握手 四次挥手',
      tip: '超时重置 cwnd=1，3-ACK 快恢复直接 cwnd=ssthresh=cwnd/2！',
    },
    {
      chapter: '第6章',
      title: '应用层：DNS 递归/迭代查询与 HTTP 持久连接',
      keywords: ['DNS 域名解析流程', 'HTTP/1.1 流水线', 'Cookie/Session'],
      bilibiliQuery: '湖科大教书匠 应用层 DNS HTTP 持久连接',
      douyinQuery: '计算机网络 DNS解析过程 HTTP持久连接',
      tip: '区分本地域名服务器向根/顶级域名服务器通常采用「迭代查询」。',
    },
  ],
  se: [
    {
      chapter: '专题一 & 九',
      title: '结构化分析与设计：DFD 数据流图 → SC 系统结构图',
      keywords: ['DFD四大符号与红线', '父子图平衡', '变换型/事务型 DFD→SC', '入逆出顺'],
      bilibiliQuery: '软件工程 DFD 数据流图 系统结构图 SC图 变换型 事务型',
      douyinQuery: '软件工程 数据流图 DFD 画法',
      tip: 'DFD 严禁外部实体直连数据存储，SC 图按「入逆出顺」逐级细化。',
    },
    {
      chapter: '专题二 & 三',
      title: 'UML 用例图（include/extend）与 UML 顺序图',
      keywords: ['<<include>> vs <<extend>>', '边界/控制/实体类', '相邻头尾同起点', 'alt/opt/loop'],
      bilibiliQuery: '软件工程 UML 用例图 include extend 顺序图 时序图',
      douyinQuery: '软件工程 UML 用例图 顺序图 怎么画',
      tip: '顺序图严格做到“相邻消息头尾同起点”，返回虚线把控制权交回后再发下一条！',
    },
    {
      chapter: '专题四–六',
      title: 'UML 类图六大关系、状态图与泳道活动图',
      keywords: ['继承/实现/组合/聚合/关联/依赖', '状态转换三要素', '活动图 Fork/Join 粗黑条'],
      bilibiliQuery: '软件工程 UML 类图六大关系 状态图 活动图 泳道',
      douyinQuery: '软件工程 UML 类图 组合 聚合 状态图 活动图',
      tip: '耦合强弱口诀：继承 > 实现 > 组合(◆) > 聚合(◇) > 关联 > 依赖。',
    },
    {
      chapter: '专题七 & 八',
      title: '黑盒测试（等价类/边界值）与白盒测试（CFG/环形复杂度）',
      keywords: ['有效合并/无效单一', '上点/离点', '复合条件拆分', 'V(G)=E-N+2=P+1'],
      bilibiliQuery: '软件工程 白盒测试 环形复杂度 基本路径 黑盒测试 等价类 边界值',
      douyinQuery: '软件工程 白盒测试 控制流图 环形复杂度 等价类',
      tip: '白盒测试遇到 && 或 || 必须拆成两个独立判定节点再算 V(G)！',
    },
    {
      chapter: '专题九',
      title: '高内聚低耦合、SOLID 原则、体系结构与设计模式',
      keywords: ['偶逻时过通顺功', '非数特控外公内', '策略/观察者/模板方法模式'],
      bilibiliQuery: '软件工程 高内聚低耦合 体系结构风格 策略模式 观察者模式',
      douyinQuery: '软件工程 高内聚低耦合 设计模式 开闭原则',
      tip: '把 7 级内聚耦合口诀和三大设计模式类图结构背熟，设计综合题稳拿高分。',
    },
  ],
};

export interface VideoHubPanelProps {
  courseId: 'os' | 'cn' | 'se';
  courseName: string;
  selectedChapter?: string;
}

export const VideoHubPanel: React.FC<VideoHubPanelProps> = ({
  courseId,
  courseName,
  selectedChapter,
}) => {
  const allItems = COURSE_VIDEO_CATALOG[courseId] || [];
  const items =
    selectedChapter && selectedChapter !== '全部'
      ? allItems.filter((it) => it.chapter === selectedChapter)
      : allItems;

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <Video className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            《{courseName}》按章节知识点视频导航（B站 / 抖音直达）
          </h2>
        </div>
        <span className="text-xs text-slate-500">
          采用精准关键词检索链接，防死链、文字看不懂一键看动画精讲
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => (
          <div
            key={item.chapter + item.title}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs hover:border-indigo-200 transition flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                  {item.chapter}
                </span>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {item.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                复习提示：{item.tip}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(item.bilibiliQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                去 B 站看精讲视频
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={`https://www.douyin.com/search/${encodeURIComponent(item.douyinQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
              >
                去抖音看速懂版
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
