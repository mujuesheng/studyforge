import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, PlayCircle, Search, Video, X } from 'lucide-react';

export interface VideoTopicItem {
  chapter: string;
  tag: string;
  title: string;
  keywords: string[];
  bilibiliQuery: string;
  douyinQuery: string;
  tip: string;
}

export const COURSE_VIDEO_CATALOG: Record<'os' | 'cn' | 'se', VideoTopicItem[]> = {
  cn: [
    // 第1章 概述（2组）
    {
      chapter: '第1章 概述',
      tag: '计算题 01',
      title: '电路交换 / 报文交换 / 分组交换流水线时延计算',
      keywords: ['作业 1-10', '作业 1-34', 'T=(N+k-1)·t', '时空图'],
      bilibiliQuery: '湖科大教书匠 电路交换 报文交换 分组交换 时延计算',
      douyinQuery: '计算机网络 电路交换 分组交换 时延计算',
      tip: '牢记分组交换经过 k 段链路的总发送耗时 = (分组数 + k - 1) × 单分组发送时延。',
    },
    {
      chapter: '第1章 概述',
      tag: '计算题 02',
      title: '发送时延、传播时延、带宽时延积与 RTT 有效速率',
      keywords: ['作业 1-28', 'L/R vs d/v', '带宽时延积', '有效数据率'],
      bilibiliQuery: '湖科大教书匠 发送时延 传播时延 带宽时延积 RTT 计算例题',
      douyinQuery: '计算机网络 发送时延 传播时延 计算',
      tip: '注意单位换算：数据量 1 B = 8 bit，光纤传播速度 2×10⁸ m/s，1 Mbit/s = 10⁶ bit/s！',
    },
    // 第2章 物理层（3组）
    {
      chapter: '第2章 物理层',
      tag: '画图/计算 03',
      title: '曼彻斯特编码、差分曼彻斯特编码与波特率/比特率',
      keywords: ['中点跳变', '边界跳变看0/1', '波特率 vs 比特率'],
      bilibiliQuery: '湖科大教书匠 曼彻斯特编码 差分曼彻斯特 波形画法 例题',
      douyinQuery: '计算机网络 曼彻斯特编码 差分曼彻斯特 怎么画',
      tip: '差分曼彻斯特：每比特开始边界“有跳变=0，无跳变=1”（中间永远跳变作时钟）。',
    },
    {
      chapter: '第2章 物理层',
      tag: '计算题 04',
      title: '奈氏准则与香农公式（含分贝 dB 与信噪比 S/N 互算）',
      keywords: ['作业 2-7/2-8/2-9', 'C=2W·log2M', 'C=W·log2(1+S/N)', '10lg(S/N)'],
      bilibiliQuery: '湖科大教书匠 奈氏准则 香农公式 信噪比 dB 计算例题',
      douyinQuery: '计算机网络 香农公式 奈氏准则 dB 换算',
      tip: '遇到 30 dB 必须先换算成无量纲比值 S/N = 10^(30/10) = 1000 再代入香农公式！',
    },
    {
      chapter: '第2章 物理层',
      tag: '计算题 05',
      title: 'CDMA 码分多址（码片叠加与规格化内积解码）',
      keywords: ['作业 2-16', '8位码片正交', '+1发1 / -1发0 / 0未发'],
      bilibiliQuery: '湖科大教书匠 CDMA 码分多址 码片内积 计算例题',
      douyinQuery: '计算机网络 CDMA 码片序列 怎么算',
      tip: '用收到向量 S 与各站码片逐位相乘求和再除以 m：+1 发 1，-1 发 0，0 未发送。',
    },
    // 第3章 数据链路层（4组）
    {
      chapter: '第3章 数据链路层',
      tag: '计算题 06',
      title: 'CRC 循环冗余检验（生成多项式与模 2 除法竖式）',
      keywords: ['作业 3-7', '补n个0', '按位异或不借位', 'FCS 余数'],
      bilibiliQuery: '湖科大教书匠 CRC 循环冗余检验 模2除法 竖式例题',
      douyinQuery: '计算机网络 CRC校验 模2除法 怎么算',
      tip: '生成多项式最高次幂为 n，就在原数据后补 n 个 0，每步按位异或（同 0 异 1）！',
    },
    {
      chapter: '第3章 数据链路层',
      tag: '手算题 07',
      title: 'PPP 协议零比特插入与删除（透明传输）',
      keywords: ['作业 3-10', '逢5个1插0', '字节填充 0x7D'],
      bilibiliQuery: '湖科大教书匠 PPP协议 零比特填充 透明传输 例题',
      douyinQuery: '计算机网络 零比特插入 透明传输',
      tip: '发送端从左往右数，每满连续 5 个 1 立刻插 1 个 0；接收端逢 5 个 1 删掉紧跟的 0。',
    },
    {
      chapter: '第3章 数据链路层',
      tag: '计算题 08',
      title: 'CSMA/CD 争用期 2τ、最短帧长 64B 与二进制指数退避',
      keywords: ['作业 3-20', 'L_min = 2τ×R', '51.2 μs', '重传退避集合'],
      bilibiliQuery: '湖科大教书匠 CSMA/CD 争用期 最小帧长 64B 二进制指数退避 例题',
      douyinQuery: '计算机网络 CSMA/CD 最小帧长 二进制指数退避',
      tip: '牢记 L_min = 2 × (d/v) × R；第 k 次碰撞从 [0, 2^min(k,10)-1] 中随机取 r 乘以 2τ。',
    },
    {
      chapter: '第3章 数据链路层',
      tag: '大题 09',
      title: '以太网交换机自学习表、转发过滤与 VLAN/STP',
      keywords: ['作业 3-33', '自学习源MAC', '泛洪/单播/丢弃', '冲突域 vs 广播域'],
      bilibiliQuery: '湖科大教书匠 以太网交换机 自学习算法 转发表 例题',
      douyinQuery: '计算机网络 交换机自学习表 怎么写',
      tip: '记住两步：先用“源 MAC + 入接口”登记表项，再查“目的 MAC”决定单播/泛洪/丢弃。',
    },
    // 第4章 网络层（4组）
    {
      chapter: '第4章 网络层',
      tag: '计算题 10',
      title: 'IPv4 数据报分片计算（8字节对齐、MF、DF 与片偏移）',
      keywords: ['作业 4-15', '⌊(MTU-20)/8⌋×8', '片偏移=首字节/8', '总长与比特数'],
      bilibiliQuery: '湖科大教书匠 IPv4数据报分片 片偏移 MF 8字节对齐 计算例题',
      douyinQuery: '计算机网络 IP分片 片偏移 MF 怎么算',
      tip: '头号坑点：每片纯数据（除最后一片）必须是 8 字节的整数倍！片偏移单位是 8 B！',
    },
    {
      chapter: '第4章 网络层',
      tag: '压轴计算 11',
      title: 'CIDR 地址块、等长子网划分、VLSM 变长子网与路由聚合',
      keywords: ['作业 4-25/4-31/4-37/4-65', '2^h-2 ≥ 主机数', '从大到小切分', '构成超网'],
      bilibiliQuery: '湖科大教书匠 CIDR 子网划分 VLSM 变长子网 路由聚合 计算例题',
      douyinQuery: '计算机网络 CIDR 子网划分 VLSM 路由聚合',
      tip: 'VLSM 切分铁律：按各子网所需主机数从大到小排序切割，路由聚合找最长公共二进制前缀！',
    },
    {
      chapter: '第4章 网络层',
      tag: '压轴大题 12',
      title: '最长前缀匹配、跨网段 ARP 解析与 IP/MAC 变与不变',
      keywords: ['作业 4-48', '逐位与运算', '选最长前缀/n', '默认路由 0.0.0.0/0'],
      bilibiliQuery: '湖科大教书匠 最长前缀匹配 路由表查找 ARP跨网段转发 例题',
      douyinQuery: '计算机网络 最长前缀匹配 ARP 跨网段转发',
      tip: '跨路由器转发全程：源/目的 IP 不变，源/目的 MAC 每过一跳全部换新！',
    },
    {
      chapter: '第4章 网络层',
      tag: '计算题 13',
      title: 'RIP 距离向量路由表更新与 OSPF Dijkstra 最短路径',
      keywords: ['跳数+1', '同下一跳强制更新', '不同下一跳更小才更新', '16跳不可达'],
      bilibiliQuery: '湖科大教书匠 RIP距离向量路由表更新 OSPF Dijkstra 计算例题',
      douyinQuery: '计算机网络 RIP路由表更新 怎么算',
      tip: 'RIP 三句口诀：原表没有直接加；下一跳相同必须改；下一跳不同距离更小才改！',
    },
    // 第5章 运输层（3组）
    {
      chapter: '第5章 运输层',
      tag: '计算题 14',
      title: 'UDP 伪首部检验和 & 连续 ARQ 滑动窗口序号范围',
      keywords: ['作业 5-21', '16位反码求和', '窗口范围 [L, L+W-1]', '在途 ACK'],
      bilibiliQuery: '湖科大教书匠 滑动窗口 连续ARQ UDP伪首部检验和 计算例题',
      douyinQuery: '计算机网络 连续ARQ 滑动窗口 UDP检验和',
      tip: '连续 ARQ 记住两头夹逼：已发最大号 ≤ L+W-1 且 L ≤ 接收方期望号。',
    },
    {
      chapter: '第5章 运输层',
      tag: '计算题 15',
      title: 'TCP 32位序号最大文件、滑动窗口三指针与三握四挥序号',
      keywords: ['作业 5-22/5-61', '2^32 B = 4GiB', 'P1/P2/P3可用窗口', 'seq/ack'],
      bilibiliQuery: '湖科大教书匠 TCP滑动窗口 流量控制 三次握手四次挥手 seq ack 计算',
      douyinQuery: '计算机网络 TCP滑动窗口 三次握手 序号计算',
      tip: 'SYN 和 FIN 虽然不携带数据，但各自消耗 1 个序号！可用窗口 = rwnd - 已发未确认。',
    },
    {
      chapter: '第5章 运输层',
      tag: '画图/计算 16',
      title: 'TCP 拥塞控制曲线（慢开始 / 拥塞避免 / 快重传 / 快恢复）',
      keywords: ['作业 5-35/5-36', '超时 cwnd=1', '3-ACK 快恢复 cwnd=ssthresh'],
      bilibiliQuery: '湖科大教书匠 TCP拥塞控制 慢开始 拥塞避免 快恢复 画图计算例题',
      douyinQuery: '计算机网络 TCP拥塞控制 cwnd 曲线怎么画',
      tip: '结合本站「画图 → TCP 拥塞控制分步交互」看拐点：超时归 1，3 个冗余 ACK 直接减半！',
    },
    // 第6 & 9章（1组）
    {
      chapter: '第6&9章 应用与无线',
      tag: '计算/协议 17',
      title: 'HTTP 持续/非持续 RTT 时延、DNS 迭代查询 & 802.11 CSMA/CA',
      keywords: ['2·RTT vs 1·RTT', 'DNS递归/迭代', '隐蔽站问题', 'RTS/CTS 与 NAV'],
      bilibiliQuery: '湖科大教书匠 HTTP非持续持续连接 RTT计算 802.11 CSMA/CA 隐蔽站',
      douyinQuery: '计算机网络 HTTP时延计算 CSMA/CA 隐蔽站 RTS CTS',
      tip: '无线局域网不能做碰撞检测（CD），必须用 CSMA/CA（碰撞避免）+ RTS/CTS 预约信道！',
    },
  ],

  os: [
    // 第3-4章（2组）
    {
      chapter: '第3–4章 进程与同步',
      tag: '画图/概念 01',
      title: '进程五状态/七状态转换图、PCB 与线程模型',
      keywords: ['作业 题1', '就绪→运行→阻塞', '挂起态', '内核级 vs 用户级线程'],
      bilibiliQuery: '王道操作系统 进程五状态 七状态转换图 PCB 精讲',
      douyinQuery: '操作系统 进程五状态 七状态 转换图',
      tip: '阻塞态绝不能直接跳到运行态，必须事件完成先回就绪态排队等调度！',
    },
    {
      chapter: '第3–4章 进程与同步',
      tag: '压轴代码 02',
      title: '信号量 PV 操作万能模板（生产者/消费者、独木桥、理发师、读写）',
      keywords: ['作业 题2~7/10/11/17', '先P资源再P互斥', '计数器 count 防饿死'],
      bilibiliQuery: '王道操作系统 信号量 PV操作 大题万能模板 精讲',
      douyinQuery: '操作系统 PV操作 信号量 代码模板',
      tip: '防死锁铁律：必须先 P(同步资源/空位)，再 P(mutex 互斥锁)，两个 P 绝对不能写反！',
    },
    // 第5章 死锁（2组）
    {
      chapter: '第5章 死锁',
      tag: '计算题 03',
      title: '死锁最小资源数公式与资源分配图化简',
      keywords: ['作业 题8/9/12/30', 'n ≥ Σ(k_i-1)+1', '抽屉原理', '可完全化简'],
      bilibiliQuery: '王道操作系统 死锁最小资源数公式 资源分配图化简 例题',
      douyinQuery: '操作系统 死锁 最小资源数 抽屉原理',
      tip: '给每个进程先发 (需求 - 1) 台设备，再多加 1 台就能保证至少一个进程跑完释放全部！',
    },
    {
      chapter: '第5章 死锁',
      tag: '压轴大题 04',
      title: '银行家算法（Need 矩阵、安全性检查序列与试分配）',
      keywords: ['作业 题13/14/16', 'Need = Max - Allocation', 'Work = Work + Alloc'],
      bilibiliQuery: '王道操作系统 银行家算法 安全序列 试分配 手把手计算',
      douyinQuery: '操作系统 银行家算法 安全序列 计算步骤',
      tip: '试分配四步：先检 Req ≤ Need，再检 Req ≤ Avail，假设分配改三表，跑安全性算法找全序列！',
    },
    // 第6章 调度（1组）
    {
      chapter: '第6章 CPU调度',
      tag: '画图/计算 05',
      title: 'CPU 调度甘特图（FCFS / SJF / SRTF / RR / 抢占优先级）',
      keywords: ['作业 题24', '周转时间 = 完成-到达', '带权周转 = 周转/服务', 'CPU利用率'],
      bilibiliQuery: '王道操作系统 CPU调度 FCFS SJF RR 抢占优先级 甘特图计算',
      douyinQuery: '操作系统 CPU调度 甘特图 周转时间 计算',
      tip: '先结合本站「画图 → OS 交互工坊」亲手走一遍甘特图，再做作业题 24 多道抢占调度！',
    },
    // 第7章 内存管理（4组）
    {
      chapter: '第7章 内存管理',
      tag: '计算题 06',
      title: '动态分区分配算法（FF / NF / BF / WF）与回收合并',
      keywords: ['作业 题21', '最佳适应按容量排序', '上下邻空闲区合并', '外部碎片'],
      bilibiliQuery: '王道操作系统 动态分区分配 首次适应 最佳适应 回收合并 例题',
      douyinQuery: '操作系统 动态分区 最佳适应 首次适应',
      tip: '最佳适应（BF）优先挑能装下的最小空闲块，空闲链按容量从小到大排序！',
    },
    {
      chapter: '第7章 内存管理',
      tag: '计算题 07',
      title: '基本分页 / 分段逻辑地址转物理地址（十六进制与越界检查）',
      keywords: ['作业 题18/19/20/25/29', '页号=A/L 页内偏移=A%L', '物理地址=块号×L+偏移'],
      bilibiliQuery: '王道操作系统 分页 分段 逻辑地址转物理地址 十六进制 计算例题',
      douyinQuery: '操作系统 分页 分段 地址转换 十六进制',
      tip: '页大小 4KB = 2¹²（十六进制低 3 位就是页内偏移，高位直接是页号，秒算不用转十进制！）',
    },
    {
      chapter: '第7章 内存管理',
      tag: '压轴计算 08',
      title: '多级页表项数计算、TLB 快表有效访问时间 EAT 与段页式',
      keywords: ['作业 题23/32/习题课5/10', '串行 vs 并行 EAT', '单页装页表项数 = 页长/项长'],
      bilibiliQuery: '王道操作系统 多级页表 页目录表 TLB快表 EAT有效访问时间 计算',
      douyinQuery: '操作系统 多级页表 TLB 快表 EAT 计算',
      tip: '分清题目是串行查快表（未命中=t_TLB+2·t_mem）还是并行查快表（未命中=2·t_mem）！',
    },
    {
      chapter: '第7章 内存管理',
      tag: '画图/计算 09',
      title: '页面置换算法（OPT / FIFO / LRU / Clock / 改进型 Clock）',
      keywords: ['作业 题26/31/33/34/习题课4/11', '缺页率 = 缺页数/总访问', 'Belady 异常', '数组按行/按列'],
      bilibiliQuery: '王道操作系统 页面置换算法 OPT FIFO LRU Clock 改进型Clock 计算',
      douyinQuery: '操作系统 页面置换 LRU Clock 改进型Clock',
      tip: '改进型 Clock 按 (A,M) 四轮扫描优先级：(0,0) → (0,1)并将A清0 → (0,0) → (0,1)！',
    },
    // 第8章 文件系统（1组）
    {
      chapter: '第8章 文件系统',
      tag: '计算题 10',
      title: '文件混合索引（直接/一级/二级/三级间址最大长度）与 FAT 链接',
      keywords: ['作业 题22/习题课6/7', '每盘块地址项数 = 块长/项长', '最少/最多读盘次数'],
      bilibiliQuery: '王道操作系统 文件物理结构 混合索引 最大文件长度 FAT 计算例题',
      douyinQuery: '操作系统 混合索引 最大文件长度 怎么算',
      tip: '先算一个索引块能放 k = 盘块大小 / 盘块号字节数 个指针，再套 直接+k+k²+k³！',
    },
    // 第9-10章 I/O与磁盘（2组）
    {
      chapter: '第9–10章 IO与磁盘',
      tag: '计算题 11',
      title: '磁盘位示图 (字号,位号) 与三维坐标 (柱面,磁道,扇区) 互算 & SCAN 调度',
      keywords: ['作业 题27/28/习题课8/9', '物理块号 ↔ (柱面,磁道,扇区)', 'SSTF/SCAN/C-SCAN', '磁盘存取总时间'],
      bilibiliQuery: '王道操作系统 位示图 柱面磁道扇区换算 磁盘调度 SCAN 存取时间 计算',
      douyinQuery: '操作系统 位示图 柱面磁道扇区 磁盘调度 SCAN',
      tip: '特别留意题目“字号、位号、柱面号、扇区号是从 0 开始还是从 1 开始编号”！',
    },
    {
      chapter: '第9–10章 IO与磁盘',
      tag: '计算题 12',
      title: 'I/O 控制方式（中断驱动 vs DMA 周期窃取）与单/双缓冲时间计算',
      keywords: ['中断开销', 'DMA 仅块完中断 1 次', '单缓冲 max(C,T)+M', '双缓冲 max(C+M,T)'],
      bilibiliQuery: '王道操作系统 IO控制方式 中断驱动 DMA 周期窃取 单双缓冲 计算',
      douyinQuery: '操作系统 DMA 中断驱动 单缓冲 双缓冲 计算',
      tip: '单缓冲每块耗时 max(T, C) + M（最后加 C）；双缓冲把读入与处理完全重叠，每块 max(T, C+M)！',
    },
  ],

  se: [
    {
      chapter: '专题一 · DFD',
      tag: '画图专题 01',
      title: 'DFD 数据流图（0层→1层分解、父子图平衡与数据字典）',
      keywords: ['SE10补充 P5-P16', '教材购销系统', '禁止黑洞/奇迹', '禁止存储直连'],
      bilibiliQuery: '软件工程 数据流图 DFD 分层画法 父子图平衡 例题精讲',
      douyinQuery: '软件工程 DFD数据流图 怎么画 例题',
      tip: 'DFD 没有开始/结束圆点和菱形判断框，箭头必须是名词数据流，子图进出流必须与父图平衡！',
    },
    {
      chapter: '专题二 · 用例图',
      tag: '画图专题 02',
      title: 'UML 用例图（执行者边界框、«include» vs «extend» 箭头铁律）',
      keywords: ['SE5 P36-P48', '空巢老人/自助咖啡机', 'include 主→子', 'extend 补丁→主'],
      bilibiliQuery: '软件工程 UML用例图 include extend 箭头方向 画法例题',
      douyinQuery: '软件工程 UML用例图 include extend 区别',
      tip: '90% 丢分点：«extend» 箭头必须从“可选/异常扩展用例”反向指向“基用例”！',
    },
    {
      chapter: '专题三 · 顺序图',
      tag: '画图专题 03',
      title: 'UML 顺序图（边界→控制→实体站位 & 相邻消息头尾同起点）',
      keywords: ['SE6 P12/P40 & SE10 P12-P15', '对象名下划线', '头尾同起点', 'alt 分支'],
      bilibiliQuery: '软件工程 UML顺序图 时序图 边界控制实体类 激活条 画法例题',
      douyinQuery: '软件工程 UML顺序图 激活条 怎么画',
      tip: '严格按老师 SE6 P12 规范：谁刚接到箭头，下一条消息就从谁的激活条发出，返回用虚线开放箭头！',
    },
    {
      chapter: '专题四 · 类图',
      tag: '画图专题 04',
      title: 'UML 类图（六大关系耦合强弱、多重性与数据库表映射）',
      keywords: ['SE6 P17-P27/P58 & SE10 P18', '继承>实现>组合>聚合>关联>依赖', '1:n / n:m建表'],
      bilibiliQuery: '软件工程 UML类图 六大关系 聚合组合 继承实现 画法例题',
      douyinQuery: '软件工程 UML类图 组合 聚合 依赖 区别',
      tip: '菱形永远贴着“整体”端画：实心菱形=组合（同生共死），空心菱形=聚合（可分离）！',
    },
    {
      chapter: '专题五 · 状态图',
      tag: '画图专题 05',
      title: 'UML 状态图（单对象生命周期、复合状态与 事件[条件]/动作）',
      keywords: ['SE6 P30-P33/P60', '机器人复合状态', '订单状态', 'entry/do/exit'],
      bilibiliQuery: '软件工程 UML状态图 复合状态 监护条件 画法例题',
      douyinQuery: '软件工程 UML状态图 怎么画 例题',
      tip: '状态框里必须是形容词/稳态（待支付、已发货、安全），绝不能把动词动作写成状态！',
    },
    {
      chapter: '专题六 · 活动图',
      tag: '画图专题 06',
      title: 'UML 活动图（跨角色泳道 Swimlane + 粗黑条并行分叉/汇合）',
      keywords: ['SE10 P25-P27', '泳道活动图', 'detectFallDown()', 'Fork/Join 粗黑条'],
      bilibiliQuery: '软件工程 UML活动图 泳道 并行分叉汇合 画法例题',
      douyinQuery: '软件工程 UML活动图 泳道 分叉汇合',
      tip: '二选一条件用空心菱形；“同时做且全做完才继续”必须成对画粗黑条 Fork + Join！',
    },
    {
      chapter: '专题七 · 黑盒测试',
      tag: '测试大题 07',
      title: '黑盒测试（等价类划分编号 + 边界值分析 + 有效合并/无效单一）',
      keywords: ['SE13.2 P50-P54', 'z=func(x,y)', '9例/18例', '无效类严禁合并'],
      bilibiliQuery: '软件工程 黑盒测试 等价类划分 边界值分析 测试用例表 例题',
      douyinQuery: '软件工程 黑盒测试 等价类 边界值 例题',
      tip: '绝对红线：每个无效等价类必须单独写 1 条用例（其余参数保持合法），防止错误屏蔽！',
    },
    {
      chapter: '专题八 · 白盒测试',
      tag: '压轴大题 08',
      title: '白盒测试（复合条件拆点 + 控制流图 CFG + V(G) + 基本路径集）',
      keywords: ['SE13.2 P56-P64', '&&/||必须拆点', 'V(G)=E-N+2=P+1', 'Func(nPosX,nPosY)'],
      bilibiliQuery: '软件工程 白盒测试 控制流图 环形复杂度 基本路径测试 例题精讲',
      douyinQuery: '软件工程 白盒测试 控制流图 环形复杂度 基本路径',
      tip: '遇到复合条件 && 或 || 务必拆成两个独立判定圆圈，用三个 V(G) 公式交叉互验零失误！',
    },
    {
      chapter: '专题九 · 软件设计',
      tag: '设计大题 09',
      title: '变换型/事务型 DFD→SC 系统结构图、高内聚低耦合与设计模式',
      keywords: ['SE10补充 P24-P28', '入逆出顺', '偶逻时过通顺功', '策略/观察者/模板方法'],
      bilibiliQuery: '软件工程 变换型 事务型 DFD转SC图 高内聚低耦合 设计模式 精讲',
      douyinQuery: '软件工程 变换型 事务型 SC图 策略模式 观察者模式',
      tip: '变换型 SC 图顶层挂三叉“入逆出顺”；7级内聚「偶逻时过通顺功」，7级耦合「非数特控外公内」！',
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
  const [search, setSearch] = useState<string>('');
  useEffect(() => {
    setSearch('');
  }, [courseId]);
  const allItems = COURSE_VIDEO_CATALOG[courseId] || [];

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
            <p className="text-[11px] text-slate-500">
              一类计算题 / 一类画图题对应一条精准检索词，点击直达 B 站 / 抖音专精讲解，告别泛搜
            </p>
          </div>
        </div>
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜具体题型（如 IP分片 / 银行家 / 顺序图）…"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          未匹配到包含「{search}」的视频专题，请清空搜索词查看全部 {allItems.length} 组专精视频。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => (
            <div
              key={item.chapter + item.tag + item.title}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs hover:border-indigo-200 transition flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10.5px] font-bold">
                    {item.tag}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10.5px] font-semibold">
                    {item.chapter}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h3>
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
                  秒懂要点：{item.tip}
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
                  B 站专精讲解
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://www.douyin.com/search/${encodeURIComponent(item.douyinQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  抖音速懂版
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
