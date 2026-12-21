import type { SeTopicKey } from '../components/SeNineTopicsStudio';

export interface TeacherTopicPlaybook {
  /** 题型识别标志：看到什么关键词就用这招 */
  triggers: string[];
  /** 对应老师课件原题名称与题干拆解 */
  teacherCaseName: string;
  teacherCaseBreakdown: { item: string; mapTo: string }[];
  /** 标准解题/画图步骤（极简、直接给操作） */
  standardSteps: string[];
  /** 必背图符/公式模板 */
  templateBox: string;
  /** 【注意】变种躲坑 */
  watchouts: string[];
}

export const SE_TEACHER_EXAM_PLAYBOOK: Record<SeTopicKey, TeacherTopicPlaybook> = {
  dfd: {
    triggers: [
      '题干出现「数据流动 / 单据传递 / 0层图、1层分解 / 教材购销 / 顶层图 / 数据字典」',
      '要求用「结构化分析方法」建模，或给一张错误 DFD 让你找错',
    ],
    teacherCaseName: 'SE10补充 P11–P14《教材购销系统》',
    teacherCaseBreakdown: [
      { item: '学生、书库保管员', mapTo: '外部实体（矩形框），放最左/最右' },
      { item: '1 销售（1.1审查、1.2缴费、1.3领书、1.4缺书、1.5补售）、2 采购', mapTo: '加工（圆/圆角矩形，必须带层级编号 1 → 1.1）' },
      { item: '购书单、有效购书单、无效书单、领书单、缺书单、进书通知', mapTo: '数据流（实线箭头 + 纯名词，条件分支用不同名词流表达）' },
      { item: 'F1 教材存量表、F2 缺书登记表、F3~F5 各表', mapTo: '数据存储（双横线，只能连加工）' },
    ],
    standardSteps: [
      '1. 先画顶层图：中间只画 1 个总加工，把所有外部实体放两侧，连清全部进出单据（名字定死）。',
      '2. 拆第 0 层：按子系统把总加工拆成 1、2、3… 编号加工，补出共享的数据存储（F1/F2）。',
      '3. 拆第 1 层：把单个加工（如 1 销售）拆成 1.1、1.2、1.3…，遇到“若有效/若无效”直接拉出两条不同名字的数据流。',
      '4. 最后强制核平衡：数一下子图进出边界的数据流名称与方向，必须和父图对应加工完全一致！',
    ],
    templateBox: '图符：矩形=外部实体 ｜ 圆/圆角框=加工(带编号) ｜ 箭头=名词数据流 ｜ 双横线=数据存储\n数据字典：= 定义 ｜ + 顺序与 ｜ { } 重复 ｜ [a|b] 可选/或',
    watchouts: [
      '【注意】加工绝对不能只有进没有出（黑洞），或只有出没有进（奇迹）。',
      '【注意】外部实体↔存储、存储↔存储、外部实体↔外部实体全部禁止直连，中间必须经过加工！',
      '【注意】DFD 严禁画菱形判断框，也没有开始/结束圆点！',
    ],
  },
  usecase: {
    triggers: [
      '题干要求「分析系统功能需求 / 画出系统边界与角色交互 / 用例建模」',
      '出现「必须先…（包含）」「若…则可选/异常处理…（扩展）」「微信支付与支付宝支付都是支付（继承）」',
    ],
    teacherCaseName: 'SE5 P47《空巢老人看护软件》& P48《自助咖啡机系统》',
    teacherCaseBreakdown: [
      { item: '家属、医生、老人（主动）；机器人、时钟 Timer、系统管理员、第三方支付平台（被动）', mapTo: '执行者（火柴人），一律画在系统边界矩形框外部（主动左、被动右）' },
      { item: '监视老人、控制机器人、语音/视频交互、定制与下单', mapTo: '用例（椭圆，必须写动宾短语）' },
      { item: '监视老人必做：自主跟随、获取信息、检测异常、通知异常', mapTo: '基用例 --<<include>>--> 子用例（虚线开放箭头，主指子）' },
      { item: '仅在缺卡/异常/优惠时才触发的附加功能', mapTo: '扩展用例 --<<extend>>--> 基用例（虚线开放箭头，补丁反向指主！）' },
    ],
    standardSteps: [
      '1. 先画大矩形边界框（顶部写系统名），把人/外部硬件/第三方平台/时钟画成火柴人放框外两侧。',
      '2. 逐句圈动词短语，写成椭圆用例放框内，用无箭头实线把执行者和对应主用例连起来。',
      '3. 提取公共必经子步骤：从主用例拉虚线开放箭头指向子用例，线上标 <<include>>。',
      '4. 处理异常/可选分支：从扩展用例拉虚线开放箭头反向指回主用例，线上标 <<extend>>。',
    ],
    templateBox: '执行者↔用例：无向实线\n包含（必经）：主用例 - - -> 子用例  标 <<include>>\n扩展（可选）：扩展用例 - - -> 基用例  标 <<extend>>（箭头反向！）\n继承（特化）：子用例 ───▷ 父用例  实线空心三角',
    watchouts: [
      '【注意】<<extend>> 箭头画反是 90% 丢分点！记住“外挂补丁扎回主用例”。',
      '【注意】不要把数据库、内部校验代码画成执行者；外部支付平台、时钟、硬件设备才是执行者。',
      '【注意】用例图不画先后顺序箭头！',
    ],
  },
  sequence: {
    triggers: [
      '题干要求「刻画某用例的对象交互流程 / 时间顺序 / 分析顺序图或详细设计顺序图」',
      '常见场景：用户登录验证（SE6 P12/P40）、查询订单 SSM 详细设计（SE10 P14–P15）',
    ],
    teacherCaseName: 'SE6 P12/P40/P47《用户登录》& SE10 P14–P15《查询订单》',
    teacherCaseBreakdown: [
      { item: '横向站位（从左到右固定顺序）', mapTo: '执行者 → <<boundary>> UI边界类 → <<controller>> 控制类 → <<entity>> 实体类 → 外部边界类' },
      { item: '详细设计裂变（SE10 P15）', mapTo: '分析类「订单」裂变为 OrderController → OrderService → OrderMapper → Order(POJO)' },
      { item: '发请求 / 调方法', mapTo: '同步消息：实线 + 实心三角箭头（标方法名与参数）' },
      { item: '返回结果 / 验证结论', mapTo: '返回消息：虚线 + 开放 V 形箭头（从被调激活条底沿返回）' },
    ],
    standardSteps: [
      '1. 画最外层大矩形，左上角画折角标签写用例名（如「用户登录」）。',
      '2. 顶排按「执行者 → 边界类 → 控制类 → 实体类」摆对象框，对象名必须加下划线，下方拉垂直虚线生命线。',
      '3. 自上而下按时间画同步调用（实线实心三角），强制遵守「相邻消息头尾同起点」：上一条箭头落点开启目标激活条，下一条立刻从该激活条发出！',
      '4. 内部校验画折线自消息回到自身激活条；处理完立刻画虚线开放箭头返回给调用方，归还控制权后再发下一条！',
      '5. 若有成功/失败两路，画 alt 组合片段框（虚线隔开），标 [有效] / [无效]。',
    ],
    templateBox: '站位铁律：Actor → <<boundary>> → <<controller>> → <<entity>>\n对象名：必须加下划线（如 LoginUI）\n箭头：同步=实线实心三角(──▶) ｜ 返回=虚线开放箭头(--->) ｜ 头尾同起点不断链！',
    watchouts: [
      '【注意】绝对不能违反「相邻消息头尾同起点」：A 调 B 后，B 还没返回给 A，绝不能突然从 A 又发消息给 C！',
      '【注意】返回消息别画成实线实心箭头，对象名别漏下划线！',
      '【注意】如果题目要求「详细设计顺序图」，把实体类拆成 Controller / Service / Mapper + POJO！',
    ],
  },
  class: {
    triggers: [
      '题干要求「画出系统静态结构 / 分析类图 / 重构设计类图 / 标明类间关系与多重性 / 映射数据库表」',
    ],
    teacherCaseName: 'SE6 P27/P58《空巢老人看护软件》& SE10 P18/P24《查询订单》',
    teacherCaseBreakdown: [
      { item: '从顺序图直接抄类与方法（SE10 P16–P18）', mapTo: '顺序图里每个对象 → 1 个三格类框；对象收到的每条消息 → 该类底栏的 +方法()' },
      { item: 'Administrator / Elder / Doctor / FamilyMember 都是 User', mapTo: '继承：实线空心三角指向父类 User' },
      { item: '实现接口（如支付接口 <<Interface>>）', mapTo: '实现：虚线空心三角指向接口' },
      { item: '整体-部分（同生共死 vs 可独立存在）', mapTo: '组合（实心菱形 ◆ 在整体端） vs 聚合（空心菱形 ◇ 在整体端）' },
    ],
    standardSteps: [
      '1. 按三层排版画类框（防连线交叉）：顶层放 UI 边界类，中层放 Manager/Service 控制类，底层放实体类与继承树。',
      '2. 每个类框分三格：类名 / 属性（-私有:类型）/ 方法（+公开(参数):返回类型）。',
      '3. 先连强关系：继承（实线空心三角指父）、实现（虚线空心三角指接口）。',
      '4. 再连整体-部分（菱形永远画在整体端！组合实心、聚合空心）与关联（成员变量画实线+标多重性 1 / 0..* / 1..*）、依赖（临时参数画虚线箭头）。',
      '5. 若附加数据库映射问：1:n 把 1 端主键放进 n 端作外键；n:m 新建交叉关联表放两边主键作联合外键！',
    ],
    templateBox: '耦合由强到弱：继承(─▷) > 实现(┈▷) > 组合(◆─) > 聚合(◇─) > 关联(──) > 依赖(┈>)\n可见性：+ public ｜ - private ｜ # protected',
    watchouts: [
      '【注意】菱形永远贴在“整体”那一端，千万别画到“部分”那一端！',
      '【注意】区分关联与依赖：类里当成员变量保存=关联（实线）；只在方法参数/局部变量临时用=依赖（虚线箭头）。',
      '【注意】别漏标关联线两端的多重性（1、*、0..1、1..*）。',
    ],
  },
  state: {
    triggers: [
      '题干紧盯「单个核心对象（如机器人 / 订单 / 图书 / 病床）的状态变化与事件触发条件」',
    ],
    teacherCaseName: 'SE6 P33《机器人复合状态图》& P60《自助咖啡机订单状态图》',
    teacherCaseBreakdown: [
      { item: '唯一主角：机器人对象 / 订单对象', mapTo: '整张图只描述这 1 个对象的一生' },
      { item: 'Autonomous(内含 Safe / Unsafe)、Manual；待支付、已支付、已取消', mapTo: '圆角矩形状态框（必须是形容词/稳态，可嵌套复合状态）' },
      { item: '距离<安全距离、家属控制机器人、超时未支付', mapTo: '转移箭头标「事件 [监护条件] / 动作」' },
      { item: '创建 → 结束/取消', mapTo: '唯一初态实心黑圆 ● → 可 1 个或多个终态牛眼圆 ◉' },
    ],
    standardSteps: [
      '1. 先定唯一主角，最左画唯一初态实心黑圆 ●。',
      '2. 把题干里所有“处于什么状态”的形容词画成圆角矩形（若有大状态套小状态，如 Autonomous 套 Safe/Unsafe，画复合大圆角框）。',
      '3. 先连正向主干箭头，再补异常/取消/退回箭头，每条箭头严格按「事件 [监护条件] / 动作」标注。',
      '4. 所有结束状态连向终态双层牛眼圆 ◉，检查无死胡同状态。',
    ],
    templateBox: '初态：●（只能有 1 个） ｜ 终态：◉（可 0/1/多个）\n转移格式：事件名 [监护条件] / 执行动作\n状态内部：entry/进入做 ｜ do/持续做 ｜ exit/离开做',
    watchouts: [
      '【注意】圆角框内绝不能写动词动作（如“计算金额”“验证密码”），那是活动图不是状态图！',
      '【注意】同一状态下同一事件分出多条边时，方括号 [监护条件] 必须互斥且完备。',
    ],
  },
  activity: {
    triggers: [
      '题干出现「跨部门/跨角色业务工作流（画泳道）」或「方法内部算法流程、同时并行处理（画粗黑分叉/汇合条）」',
    ],
    teacherCaseName: 'SE10 P26《选课泳道活动图》& P27《detectFallDown() 检测摔倒活动图》',
    teacherCaseBreakdown: [
      { item: 'RegistrarUI / LoginManager / CurriculumManager', mapTo: '纵向泳道列（Swimlane），每个活动放对应执行者列中' },
      { item: '验证通过 / 验证未通过且次数>=3 / 添加·修改·发布课程', mapTo: '空心菱形决策节点，出边必标互斥 [条件]' },
      { item: '同时计算 SpineV、Height、Time 三项指标，全算完后再判断', mapTo: '粗黑横条 Fork（1进多出）+ 粗黑横条 Join（多进1出）成对出现！' },
      { item: '获取用户名密码、报错并退出、检测摔倒', mapTo: '圆角矩形活动节点（动宾短语）' },
    ],
    standardSteps: [
      '1. 看是否跨角色：跨角色先画纵向泳道写清列名；单方法算法可不画泳道。',
      '2. 起点画实心黑圆 ●，按执行顺序把每个动作画成圆角矩形（动宾短语），实线箭头串联。',
      '3. 遇「如果…否则…（多选一）」画空心菱形，所有出边标 [互斥条件]。',
      '4. 遇「同时 / 并行做几件事，全做完再汇合」画粗黑条 Fork 分叉，并发结束后必画粗黑条 Join 汇合！',
      '5. 所有结束出口收口到双层牛眼圆 ◉。',
    ],
    templateBox: '起点 ● → 圆角活动框 → 条件分岔 ◇ [条件] → 并行粗黑条 ━━━ (Fork/Join 成对) → 终态 ◉',
    watchouts: [
      '【注意】二选一用菱形 ◇，同时做用粗黑条 ━━━，绝对不能混画！',
      '【注意】画了分叉粗黑条 Fork 必须配对画汇合粗黑条 Join，不能漏汇合！',
    ],
  },
  blackbox: {
    triggers: [
      '题干不给程序源码，只给「输入条件范围 / 分段函数 / 表单规则」，要求设计测试用例（等价类 + 边界值）',
    ],
    teacherCaseName: 'SE13.2 P52 & P54《分段函数 z = func(x, y)》',
    teacherCaseBreakdown: [
      { item: 'x 满足开区间 0 < x < 1024', mapTo: 'x 划 3 等价类：(0,1024)、(-∞,0]、[1024,+∞)；边界取 6 值：-1,0,1 与 1023,1024,1025' },
      { item: 'y 满足单值条件 y = 0', mapTo: 'y 划 3 等价类：{0}、(-∞,0)、(0,+∞)；边界取 3 值：-1,0,1' },
      { item: '组合测试用例数', mapTo: '等价类 3×3 = 9 例（P52）；边界值 6×3 = 18 例（P54）' },
      { item: '多字段表单题（如用户名+选课数）', mapTo: '有效类尽量合并最少用例；每个无效类单独占 1 条（其余字段保持合法！）' },
    ],
    standardSteps: [
      '1. 逐个参数划等价类并编号 (1)(2)(3)…：范围/单值一律拆 3 类（有效、小于、大于）；集合/布尔拆 2 类（属于、不属于）。',
      '2. 找边界值：每个边界端点 b 取紧挨 3 个数 b-1、b、b+1（若是列表长度 N，测第 1、2、N-1、N 项）。',
      '3. 写测试用例表（必含 4 列：用例编号 ｜ 输入数据 ｜ 预期输出 ｜ 覆盖等价类编号）。',
      '4. 表单多参数题：先用最少条数合并覆盖所有有效类；再为每个无效类各写 1 条独立用例（仅让这 1 项非法，其余全合法）！',
    ],
    templateBox: '范围 (a, b)：有效(a,b) / 无效(-∞,a] / 无效[b,+∞) ｜ 边界取 a-1,a,a+1,b-1,b,b+1\n表单组合铁律：有效类合并覆盖；无效类必须“一条只错一个”防错误屏蔽！',
    watchouts: [
      '【注意】开区间 (0,1024) 的端点 0 和 1024 属于两侧闭区间 (-∞,0] 和 [1024,+∞)，别写错括号！',
      '【注意】表单题严禁把两个非法输入塞进同一条无效用例，直接扣一半分！',
    ],
  },
  whitebox: {
    triggers: [
      '题干给出「C/Java 源码片段」，要求画控制流图 CFG、算环路复杂度 V(G)、写基本路径集并设计测试用例',
    ],
    teacherCaseName: 'SE13.2 P59–P64《Func(int nPosX, int nPosY)》& P62《复合条件拆点》',
    teacherCaseBreakdown: [
      { item: '顺序无分支语句（如 2,3 或 4,5）', mapTo: '合并为 1 个圆圈过程块' },
      { item: '单条件判断（while/if）与复合条件（if a or b / a and b）', mapTo: '单条件=1个出度为2的判定圆圈；复合条件必须拆成 2 个独立判定圆圈（P62！）' },
      { item: 'while 循环体末尾节点 10', mapTo: '必须画回边 10 → 1 指回循环入口判定点！' },
      { item: 'V(G) 互验与 4 条基本路径（P63）', mapTo: 'E=11, N=9 ⇒ 11-9+2=4；P=3 ⇒ 3+1=4；区域=4，列出 4 条路径并反推 (nPosX, nPosY)' },
    ],
    standardSteps: [
      '1. 给源码逐行编数字号 1, 2, 3…，先看有没有 && 或 || —— 只要有复合条件，立刻拆成 2 个独立单条件节点！',
      '2. 画控制流图 CFG：全用圆圈和有向箭头，合并连续顺序语句，连上 if 分支和 while 回边，检查每个判定点出度严格为 2。',
      '3. 用 3 个公式互验环路复杂度：V(G) = E - N + 2 = 判定点 P + 1 = 平面区域数 R（三个数必须完全相等！）。',
      '4. 写 V(G) 条线性独立基本路径：先写一条最简主干（如不进循环 1-11），后面每条新路径至少走 1 条前面没走过的新边。',
      '5. 为每条路径反推具体输入参数与预期输出，手算跑一遍确认变量被前面语句修改后仍能走到目标分支！',
    ],
    templateBox: 'V(G) = E - N + 2 = 判定节点数 P + 1 = 封闭区域数 + 1\n复合拆点：if (A && B) → 节点A(T→B, F→外) + 节点B(T→内, F→外)\n复合拆点：if (A || B) → 节点A(T→内, F→B) + 节点B(T→内, F→外)',
    watchouts: [
      '【注意】遇到 && 或 || 不拆点直接画成 1 个圆圈，V(G) 算小 1~2 个，整道大题大面积扣分！',
      '【注意】循环语句别漏画回边（10→1）；反推测试数据时注意前面赋值语句（如 X=X/A）是否改了变量值！',
    ],
  },
  design: {
    triggers: [
      '题干给「DFD 图要求转为模块结构图 SC 图（变换型/事务型）」、或问「内聚耦合等级判定 / 体系结构风格选型 / 设计模式重构 if-else」',
    ],
    teacherCaseName: 'SE10补充 P24–P28《监控传感器/工控系统 SC 图》& SE7/SE8/SE10 原例',
    teacherCaseBreakdown: [
      { item: '线性 输入流→核心加工→输出流（监控传感器 P26）', mapTo: '变换型 DFD → 顶层总控挂三叉（左取输入 / 中变换中心 / 右给输出）' },
      { item: '单输入按命令类型分发多路动作（工控系统 P28）', mapTo: '事务型 DFD → 顶层主控挂左输入 + 右调度中心（菱形分发多条动作路径）' },
      { item: '大量 if-else 切换制作咖啡/支付算法（SE10 P38）', mapTo: '违反开闭原则（OCP）→ 用策略模式（Strategy）封装算法接口' },
      { item: '状态变化自动通知多个模块更新（SE10 P39）', mapTo: '观察者模式（Observer）一对多解耦' },
    ],
    standardSteps: [
      '1. 先判 DFD 类型：一条主流进出=变换型；一个路口按类型派发多支=事务型。',
      '2. 变换型第一级：在 DFD 上用弧线切出逻辑输入/输出边界，建顶层主控模块，下挂左/中/右 3 个一级控制模块。',
      '3. 变换型第二级细化口诀「入逆出顺」：左输入分支逆着 DFD 方向往源头拆子模块，右输出分支顺着 DFD 方向往终点拆子模块。',
      '4. 补耦合箭头：实线箭头=上调下，空心圆小箭头(○→)=数据耦合（优），实心圆小箭头(●→)=控制耦合（尽量少）。',
      '5. 架构/内聚耦合/模式问答题直接套背诵口诀作答，点出原则名 + 改进方案。',
    ],
    templateBox: '高内聚 7 级（劣→优）：偶 逻 时 过 通 顺 功（功能内聚最佳）\n低耦合 7 级（优→劣）：非 数 特 控 外 公 内（数据耦合最理想）\n架构秒选：多视图同步=MVC ｜ 流水线批处理=管道过滤器 ｜ 多专家共享数据=黑板 ｜ 逐层调用=分层',
    watchouts: [
      '【注意】SC 图是直角矩形构成的树形调用图（上调下），绝不能画成 DFD 圆形数据流图！',
      '【注意】变换型第二级细化左右顺序最易反，死记「入逆出顺」四个字！',
    ],
  },
};

export interface TeacherSlideExample {
  deckId: string;
  deckLabel: string;
  page: number;
  imgUrl: string;
  title: string;
  badge: string;
  /** Plain-Chinese walkthrough anchored directly to THIS teacher slide */
  walkthrough: string[];
  /** One-line exam key rule visible on this slide */
  examTip: string;
}

export const SE_TEACHER_SLIDE_EXAMPLES: Record<SeTopicKey, TeacherSlideExample[]> = {
  dfd: [
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 11,
      imgUrl: '/slide-images/se/deck-se-14_p11.jpg',
      title: '原例题干 · 教材购销系统（销售 + 采购）',
      badge: '例题题干',
      walkthrough: [
        '先看题干怎么拆：系统分为「销售子系统」和「采购子系统」，外部角色只有「学生」和「书库保管员」。',
        '画出顶层 DFD：整个系统先画成 1 个大圆/大加工「教材购销系统」，左边连学生（进：购书单；出：领书单），右边连书库保管员（出：缺书单；进：进书通知）。',
      ],
      examTip: '顶层图只有 1 个总加工，先把“谁进什么单据、出什么单据”定死，后面分解绝对不能丢！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 12,
      imgUrl: '/slide-images/se/deck-se-14_p12.jpg',
      title: '第 0 层 DFD 原图 · 教材购销系统分解',
      badge: '0层原例',
      walkthrough: [
        '把顶层 1 个大加工拆成「1 销售」和「2 采购」两个带编号的加工。',
        '引入两个双横线数据存储：「F1: 教材存量表」（销售读库存、采购更新库存）和「F2: 缺书登记表」（销售写入缺书、采购读取缺书）。',
        '对照检查父子图平衡：左侧学生进「购书单」出「领书单」，右侧书库保管员出「缺书单」进「进书通知」——与顶层边界 100% 一致！',
      ],
      examTip: '注意老师图符：红色矩形=外部实体、青色圆=加工（带编号）、双横线=数据存储、箭头上写纯名词单据！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 13,
      imgUrl: '/slide-images/se/deck-se-14_p13.jpg',
      title: '第 1 层 DFD 原图 · 分解「1 销售子系统」',
      badge: '1层细化',
      walkthrough: [
        '把 0 层的「1 销售」细化成 5 个带层级编号的子加工：1.1 审查有效性 → 1.2 缴费开发票 → 1.3 开领书单 / 1.4 登记缺书 / 1.5 补售教材。',
        '注意条件分支在 DFD 里不用菱形！而是 1.1 输出两条不同名字的数据流：「有效购书单」和「无效书单」。',
        '新增内部存储「F3: 各班学生用书表」「F4: 售书登记表」，同时保留 0 层传进来的「购书单」「进书通知」和传出的「领书单」。',
      ],
      examTip: '子加工编号必须继承父加工编号（1 → 1.1, 1.2, 1.3…），绝不能乱编！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 14,
      imgUrl: '/slide-images/se/deck-se-14_p14.jpg',
      title: '第 1 层 DFD 原图 · 分解「2 采购子系统」',
      badge: '1层细化',
      walkthrough: [
        '把 0 层的「2 采购」细化成 2.1 按书号汇总缺书 → 2.2 按出版社统计缺书 → 2.3 修改教材库存和待购量。',
        '仔细看 2.3：收到书库保管员发来的「进书通知」后，既修改 F1 库存与 F5 待购量，又向销售子系统转发「进书通知」触发补售。',
      ],
      examTip: '每个子加工都要检查：有输入也有输出（不出现黑洞/奇迹）。',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 5,
      imgUrl: '/slide-images/se/deck-se-14_p05.jpg',
      title: '图符规范 · DFD 四大标准图符与连线规则',
      badge: '图符规范',
      walkthrough: [
        '看清四个符号：外部实体（矩形）、加工（圆/圆角矩形）、数据流（实线箭头）、数据存储（双横线）。',
        '牢记数据流只能存在于：外部实体↔加工、加工↔加工、加工↔数据存储之间！',
      ],
      examTip: '绝不允许外部实体直接连数据存储，也不允许两个数据存储直连！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 9,
      imgUrl: '/slide-images/se/deck-se-14_p09.jpg',
      title: '必考找错题 · 右边 DFD 图中有哪些错误？',
      badge: '课堂找错',
      walkthrough: [
        '老师专门放的排错图：逐条对照左侧 3 条铁律找毛病——① 加工漏编号；② 出现只有输入没输出的“黑洞”或只有输出没输入的“奇迹”；③ 出现存储↔存储或存储↔外部实体直连！',
      ],
      examTip: '期末选择题/简答题高频考法：给一张错误 DFD 让你指出 3~4 处违规。',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 10,
      imgUrl: '/slide-images/se/deck-se-14_p10.jpg',
      title: '核心考点 · 父图与子图平衡示意图',
      badge: '父子平衡',
      walkthrough: [
        '对照左右两张图：父图加工 P 的输入是 a, b、输出是 x, y；展开成 level 1 子图后，整个子图边界进来的必须仍是 a, b，出去的必须仍是 x, y！',
      ],
      examTip: '子图内部可以新增中间数据流 c, d, e, f, g，但对外边界的输入输出必须和父图一模一样。',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 16,
      imgUrl: '/slide-images/se/deck-se-14_p16.jpg',
      title: '配套加分点 · 数据字典（DD）标准写法',
      badge: '数据字典',
      walkthrough: [
        '看老师示范的领书单定义：`=` 表示定义为，`+` 表示顺序组合，`{ }` 表示重复多次，`[ ]` 或 `|` 表示可选/多选一。',
      ],
      examTip: '记住 4 个符号：`=` 定义、`+` 与、`{}` 重复、`[a|b]` 或，写数据字典秒拿满分。',
    },
  ],

  usecase: [
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 47,
      imgUrl: '/slide-images/se/deck-se-9_p47.jpg',
      title: '完整原例 · 「空巢老人看护软件」用例图',
      badge: '完整原例',
      walkthrough: [
        '先看边界框与两侧火柴人：主动使用系统的人放左边（家属、医生、老人），被动的外部设备/定时器和后台管理员放右边（机器人、时钟 Timer、系统管理员）。',
        '看核心用例「监视老人」：拉出 5 条虚线箭头 `<<包含>>` 指向「控制机器人」「自主跟随老人」「获取老人信息」「检测异常状况」「通知异常状况」——全都是执行「监视老人」时的公共子功能！',
        '再看「语音/视频交互」也复用并 `<<包含>>` 了「获取老人信息」，体现提取公共子功能的思想。',
      ],
      examTip: '所有用例必须在边界矩形框内，所有执行者（火柴人）必须在边界框外面，关联线无箭头！',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 42,
      imgUrl: '/slide-images/se/deck-se-9_p42.jpg',
      title: '铁律对照 · 包含 / 扩展 / 继承三种箭头方向',
      badge: '必背图符',
      walkthrough: [
        '一张图看清所有区别：① `<<include>>` 包含：虚线开放箭头（基用例 → 被包含子用例）；② `<<extend>>` 扩展：虚线开放箭头（扩展补丁用例 → 反向指向基用例！）；③ `<<inherit>>` 继承：实线空心三角箭头（子用例 → 指向父用例）。',
      ],
      examTip: '最容易丢分就是把 `<<extend>>` 箭头画反！记住：扩展是“外挂补丁”，箭头必须从补丁扎回主用例！',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 43,
      imgUrl: '/slide-images/se/deck-se-9_p43.jpg',
      title: '包含关系原例 · 监视老人 / 还书',
      badge: 'include',
      walkthrough: [
        '看老师两个真实例子：「监视老人状况」`--<<include>>-->`「自主跟随老人」；「还书」`--<<include>>-->`「调取借阅记录」。',
        '判断技巧：只要问自己“做 A 时是不是每次都必须做 B？”——是，就从 A 画虚线箭头指向 B！',
      ],
      examTip: '口诀：主调指被调，必经子步骤用 `<<include>>`。',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 44,
      imgUrl: '/slide-images/se/deck-se-9_p44.jpg',
      title: '扩展关系原例 · 特别注意箭头方向！',
      badge: 'extend',
      walkthrough: [
        '老师特意标红提示「注意：扩展关系的箭头方向」！扩展用例是异常/可选分支，平时不执行，仅满足特定条件才触发，所以箭头从扩展用例反向指向基础用例。',
      ],
      examTip: '判断技巧：去掉扩展用例后，主用例依然完整能跑通 → 必为 `<<extend>>`，箭头指回主用例！',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 45,
      imgUrl: '/slide-images/se/deck-se-9_p45.jpg',
      title: '继承关系原例 · 父用例与子用例',
      badge: 'inherit',
      walkthrough: [
        '子用例 A 改写或特化了父用例 B 的部分行为（例如「微信支付」「支付宝支付」继承「在线支付」），用实线空心三角箭头从子用例指向父用例。',
      ],
      examTip: '画继承时千万别画成虚线，也别用开放箭头，必须是实线 + 空心三角形！',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 48,
      imgUrl: '/slide-images/se/deck-se-9_p48.jpg',
      title: '课堂真题练习 · 自助咖啡机系统用例图题干',
      badge: '课堂原题',
      walkthrough: [
        '拿老师这道真题练手：① 找执行者：主动=顾客、运营人员；被动外部系统=第三方支付平台、咖啡机硬件；② 找用例：注册登录、浏览饮品、定制下单、扫码支付、制作出杯、管理配料与订单。',
      ],
      examTip: '看到“系统调用第三方支付平台 / 驱动硬件设备”，别忘把外部平台和硬件也画成右侧执行者！',
    },
    {
      deckId: 'deck-se-9',
      deckLabel: 'SE5 获取软件需求',
      page: 36,
      imgUrl: '/slide-images/se/deck-se-9_p36.jpg',
      title: '概念速览 · 用例图用途与基本构成',
      badge: '基础概念',
      walkthrough: [
        '用例图回答的是“从外部使用者看，系统要做什么功能”，不关心内部类怎么写、也不表达先后时间顺序。',
      ],
      examTip: '用例名用动宾短语（如“定制下单”），绝不要把系统内部步骤（如“连接数据库”）画成用例。',
    },
  ],

  sequence: [
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 12,
      imgUrl: '/slide-images/se/deck-se-10_p12.jpg',
      title: '核心规范原图 · 老师红字「特别注意图符的画法和要求」',
      badge: '头尾同起点',
      walkthrough: [
        '盯紧老师这张最关键的示范图！看相邻两条消息的衔接：① 外部用户发「登录请求(用户名,密码)」落到 StudentUI 激活条顶部 → 紧接着从 StudentUI 激活条发出「验证用户身份」到 LoginManager 激活条顶部！',
        '② LoginManager 处理完后，从自身激活条底沿发虚线开放箭头「用户身份验证结果」回到 StudentUI → 每一条消息的终点就是下一条消息控制权的起点（相邻头尾同起点），绝不断链、绝不跳空！',
        '③ 看三个硬细节：左上角有折角框写用例名「用户登录」；对象框里的对象名加下划线；实线实心三角是同步调用，虚线开放箭头是返回。',
      ],
      examTip: '严格遵守「相邻消息头尾同起点」：谁刚接到箭头，下一条消息就从谁的激活条上发出去！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 40,
      imgUrl: '/slide-images/se/deck-se-10_p40.jpg',
      title: '分析阶段完整原例 · 用户登录顺序图（含 alt 分支）',
      badge: '分析原例',
      walkthrough: [
        '横向站位严格按 SE6 P46 铁律：执行者(左) → `«boundary» LoginUI` → `«controller» LoginManager` → `«entity» UserLibrary` → `«boundary» MonitoringUI`。',
        '看中间的自消息和返回：UserLibrary 自己校验身份后，发虚线箭头把结果返回给 LoginManager，再由 LoginManager 进入 `alt` 框：失败返回 `LoginResult(FAILED)`，成功则跳转 `MonitoringUI`。',
      ],
      examTip: '记住“边-控-实”站位口诀：先放 UI 边界类，再放 Manager 控制类，最后放实体类！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 47,
      imgUrl: '/slide-images/se/deck-se-10_p47.jpg',
      title: '完整交互图 · 用户登录全链路消息编号与职责映射',
      badge: '全链路对照',
      walkthrough: [
        '这张图把每条消息都落到了明确的分析类职责上：谁收到消息，下一步画类图时那个方法就写在谁的类框里！',
        '对比每一条实线调用和虚线返回，检查每根激活条是否严格夹在“进入箭头”和“离开/返回箭头”之间。',
      ],
      examTip: '画完顺序图可以顺手推类图：每个接收消息的对象，其类的方法列表就是它收到的所有消息名！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 12,
      imgUrl: '/slide-images/se/deck-se-15_p12.jpg',
      title: '对比 1（分析阶段）· 「用户登录」分析顺序图',
      badge: '分析 vs 设计',
      walkthrough: [
        '先看分析阶段：只画业务概念层的 `LoginUI`、`LoginManager`、`UserLibrary`，不涉及具体加密/数据库技术类。',
      ],
      examTip: '分析阶段关注“业务协作”，对象少而精。',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 13,
      imgUrl: '/slide-images/se/deck-se-15_p13.jpg',
      title: '对比 2（详细设计）· 「用户登录」设计顺序图',
      badge: '详细设计原例',
      walkthrough: [
        '和上一页（P12）对比着看！进入详细设计后，为了落地编码，新增了技术细节类（如加密/数据库访问/会话组件），并把粗粒度消息拆成带参数和返回值的具体方法调用。',
        '注意即便对象变多，依然 100% 遵守「相邻消息头尾同起点」和「调用→返回归还控制权」！',
      ],
      examTip: '如果大题问“分析顺序图和设计顺序图的区别”，直接答：设计顺序图细化了框架/安全/数据库等技术设计类与具体方法签名！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 14,
      imgUrl: '/slide-images/se/deck-se-15_p14.jpg',
      title: '示例 2（需求阶段）· 「查询订单」需求顺序图',
      badge: '订单原例',
      walkthrough: [
        '需求分析阶段只提取一个概念实体类「订单」即可完成整个查询交互。',
      ],
      examTip: '先看懂需求版的简单交互，再看下一页怎么裂变成 SSM 设计类！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 15,
      imgUrl: '/slide-images/se/deck-se-15_p15.jpg',
      title: '示例 2（详细设计）· 「查询订单」SSM 裂变设计顺序图',
      badge: 'SSM 必考',
      walkthrough: [
        '超级实用的真题模板！采用 SSM 框架做详细设计时，分析类「订单」裂变为 3 个设计类：`OrderService`（业务逻辑）+ `OrderMapper`（数据库操作）+ `Order`（数据载体对象），配合 `OrderController` 完成调用链！',
      ],
      examTip: '考试如果让你画某功能的“详细设计顺序图”，直接套 Controller → Service → Mapper → POJO 模板稳拿高分！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 11,
      imgUrl: '/slide-images/se/deck-se-10_p11.jpg',
      title: '箭头速查表 · 同步 / 异步 / 返回 / 时延消息画法',
      badge: '图符速查',
      walkthrough: [
        '一眼分辨最常考的 3 种箭头：同步消息=实线+实心三角箭头；异步消息=实线+开放 V 形箭头；返回消息=虚线+开放 V 形箭头。',
      ],
      examTip: '同步实心三角、返回虚线开放，千万别混画！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 8,
      imgUrl: '/slide-images/se/deck-se-10_p08.jpg',
      title: '结构图解 · 生命线、活跃期与监护条件',
      badge: '基础图解',
      walkthrough: [
        '纵向是时间轴（从上到下递增），垂直虚线是生命线，套在虚线上的细长矩形条是活跃期（控制焦点），方括号 `[Time event occurs]` 是监护条件。',
      ],
      examTip: '没有在执行操作的时间段不要画活跃期长条。',
    },
  ],

  class: [
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 58,
      imgUrl: '/slide-images/se/deck-se-10_p58.jpg',
      title: '完整原例 · 「空巢老人看护软件」分析类图',
      badge: '分析类图原例',
      walkthrough: [
        '看老师怎么按层次排版（从上到下超清晰）：最上面一排是 5 个 UI 边界类（LoginUI / SettingUI / MotionCtrlUI / MonitoringUI / BiCallUI）；中间一排是对应的 5 个控制类（LoginManager / MonitorManager 等）；下面放核心实体类（UserLibrary / User）。',
        '看最底部的继承树：`Administrator`、`Elder`、`Doctor`、`FamilyMember` 四条线合并，用「实线空心三角箭头」统一指向父类 `User`！',
      ],
      examTip: '画大系统类图时，按「上 UI 边界 — 中控制 — 下实体与继承树」三层排布，卷面又整洁又不交叉！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 18,
      imgUrl: '/slide-images/se/deck-se-15_p18.jpg',
      title: '设计类图原例 · 从「查询订单」顺序图重构设计类图',
      badge: '设计类图原例',
      walkthrough: [
        '对照专题三的 SE10 P15 顺序图看：顺序图里出现的所有设计类（Controller / Service / Mapper / Order）直接搬进类图，顺序图里谁给谁发了消息，类图里就在这两个类之间连上依赖/关联线！',
      ],
      examTip: '顺序图和类图是严格对应的：顺序图里的消息名 → 接收类框底部的 `+方法名()`！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 24,
      imgUrl: '/slide-images/se/deck-se-15_p24.jpg',
      title: '类精化原例 · Order 与 OrderService 属性和方法写法',
      badge: '属性方法精化',
      walkthrough: [
        '看清详细设计阶段的规范写法：属性写 `- 属性名: 类型`（如 `- orderId: String`），方法写 `+ 方法名(参数: 类型): 返回类型`，`Order` 作为纯数据对象在各层传递。',
      ],
      examTip: '可见性符号必背：`+` public、`-` private、`#` protected。',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 27,
      imgUrl: '/slide-images/se/deck-se-10_p27.jpg',
      title: '综合原例 · 选课/教学系统类图（含多重性与多关系）',
      badge: '综合原例',
      walkthrough: [
        '逐条核对这张标准示范图里的多重性（`1`、`*`、`0..1`、`1..*`）和关联角色名，看看关联线两端怎么标数量。',
      ],
      examTip: '考试画类图如果漏标多重性（1 对多、多对多），通常会被扣 1~2 分，务必随手补上！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 17,
      imgUrl: '/slide-images/se/deck-se-10_p17.jpg',
      title: '图符规范 · 类的三格表示（类名 / 属性 / 操作）',
      badge: '三格图符',
      walkthrough: [
        '上格居中写类名，中格写 `-attr` 属性，下格写 `+op()` 操作；红字再次提醒严格按 UML 图符规范绘制。',
      ],
      examTip: '属性尽量全私有 `-` 体现信息隐藏，对外方法标 `+`。',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 19,
      imgUrl: '/slide-images/se/deck-se-10_p19.jpg',
      title: '六大关系 ① · 关联关系（实线 + 多重性 + 角色名）',
      badge: '关联',
      walkthrough: [
        '对应代码里“类 A 持有类 B 的成员变量（长期存在）”，画一条实线，两端写清多重性（如 `*`、`1`）和角色名。',
      ],
      examTip: '成员变量 = 关联（实线）；方法参数/局部变量 = 依赖（虚线箭头）！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 21,
      imgUrl: '/slide-images/se/deck-se-10_p21.jpg',
      title: '六大关系 ②③ · 聚合（空心菱）vs 组合（实心菱）',
      badge: '聚合/组合',
      walkthrough: [
        '菱形永远画在“整体”那一端！聚合（空心菱形 ◇）：整体没了部分还在（如汽车与轮胎）；组合（实心菱形 ◆）：整体销毁部分跟着销毁（如订单与订单项、人与心脏）。',
      ],
      examTip: '记住口诀：“空聚可拆，实组同死”，菱形贴着整体画！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 23,
      imgUrl: '/slide-images/se/deck-se-10_p23.jpg',
      title: '六大关系 ④ · 依赖关系（虚线开放箭头）',
      badge: '依赖',
      walkthrough: [
        'A 临时用到 B（作为参数、局部变量或调用静态方法），画虚线开放箭头从 A 指向 B，是六大关系里耦合最弱的。',
      ],
      examTip: '六大关系语义/耦合由强到弱：继承 > 实现 > 组合 > 聚合 > 关联 > 依赖！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 25,
      imgUrl: '/slide-images/se/deck-se-10_p25.jpg',
      title: '六大关系 ⑤ · 实现关系（虚线空心三角指向接口）',
      badge: '实现',
      walkthrough: [
        '类实现 `«Interface»` 接口，用「虚线 + 空心三角箭头」从实现类指向接口！',
      ],
      examTip: '虚线空心三角 = 实现接口；实线空心三角 = 继承父类，看清虚实线！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 26,
      imgUrl: '/slide-images/se/deck-se-10_p26.jpg',
      title: '六大关系 ⑥ · 继承关系（实线空心三角指向父类）',
      badge: '继承',
      walkthrough: [
        '子类继承父类全部可继承属性与方法，画「实线 + 空心三角箭头」从子类指向父类。',
      ],
      examTip: '箭头永远指向父类（上面/抽象端），千万别指反！',
    },
  ],

  state: [
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 33,
      imgUrl: '/slide-images/se/deck-se-10_p33.jpg',
      title: '课件核心原例 1 · 「机器人对象」复合状态图',
      badge: '复合状态原例',
      walkthrough: [
        '看清这张经典原图：主角只有 1 个——「机器人对象」。最左是唯一实心黑圆初态 ●，进入大复合状态 `Autonomous（自动）`，最右指向双层牛眼圆终态 ◉。',
        '在 `Autonomous（自动）` 内部嵌套了两个子状态 `Safe（安全）` 和 `Unsafe（不安全）`，根据“机器人与老人间的距离少于/大于安全距离”互相切换！',
        '当发生事件「老人家属或医生要控制机器人运动」时，从 `Autonomous` 跳出进入 `Manual（手动）`；结束后再跳回 `Autonomous`。',
      ],
      examTip: '状态图里每个圆角框都必须是形容词/稳态（自动、手动、安全、不安全），绝不写动词动作！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 60,
      imgUrl: '/slide-images/se/deck-se-10_p60.jpg',
      title: '课件核心原例 2 · 「自助咖啡机系统订单」状态图',
      badge: '订单状态原例',
      walkthrough: [
        '盯紧老师右边这张非常贴近期末大题的订单状态图！它精确规定了系统边界：只有在「已支付」状态下才能下发制作指令，进入「已取消」时才调用取消订单方法，防止非法越界操作。',
        '对比每一条转移箭头上的触发事件，检查正常路径（下单→支付→制作→完成）和异常取消路径是否都闭环到达终态。',
      ],
      examTip: '期末画订单/图书/房间状态图，先画主干正向状态链，再补“超时/取消/退货”异常分支，最后收口到终态 ◉！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 30,
      imgUrl: '/slide-images/se/deck-se-10_p30.jpg',
      title: '语法规范 · 状态框内部（entry / do / exit）与转移三要素',
      badge: '标准语法',
      walkthrough: [
        '记住圆角状态框里的三个保留字：`entry/`（进入该状态瞬间做一次）、`do/`（停留在状态期间持续做）、`exit/`（离开状态瞬间做一次）。',
        '转移箭头标注格式：`事件 [监护条件] / 动作`，顺序和符号（中括号、斜杠）一定写标准。',
      ],
      examTip: '同一状态下同一个事件引出的多条转移，必须用互斥的 `[监护条件]` 区分！',
    },
    {
      deckId: 'deck-se-10',
      deckLabel: 'SE6 分析软件需求',
      page: 32,
      imgUrl: '/slide-images/se/deck-se-10_p32.jpg',
      title: '特殊状态 · 初态 / 多终态 / 复合状态',
      badge: '特殊状态',
      walkthrough: [
        '一张图记住三个规则：起始状态 ● 只能有 1 个（只出不进）；终止状态 ◉ 可以有多个（比如正常完成、异常取消各收口到终态）；大状态里套子状态叫复合状态。',
      ],
      examTip: '千万别给状态图画两个实心黑圆起点！',
    },
  ],

  activity: [
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 26,
      imgUrl: '/slide-images/se/deck-se-15_p26.jpg',
      title: '课件核心原例 1 · 泳道活动图（老师红字逐项标注！）',
      badge: '泳道原例',
      walkthrough: [
        '老师亲手用红字标出了全部 5 个采分点：① 顶部列头 `RegistrarUI` / `LoginManager` / `CurriculumManager` 是三条泳道（对应三个对象）；② 实心黑圆 ● 起步；③ 圆角框是「活动」（获取用户名密码、验证、报错等）；④ 空心菱形是「决策点」，出边标互斥方括号条件 `[验证通过]` / `[验证未通过但次数>=3]`；⑤ 底部牛眼圆 ◉ 结束！',
        '看下半部分的循环和分支：验证通过后获取用户命令，再进第二个菱形决策点分出 4 条路（添加课程 / 修改课程 / 发布课表 → 回到获取命令循环；`[用户要求退出]` → 走向终态 ◉）。',
      ],
      examTip: '看到跨角色/跨部门业务流程，一定要画纵向泳道（Swimlane），每个活动摆在对应责任人的那一列里！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 27,
      imgUrl: '/slide-images/se/deck-se-15_p27.jpg',
      title: '课件核心原例 2 · 精化 `detectFallDown()` 检测老人摔倒算法',
      badge: '并行分叉原例',
      walkthrough: [
        '重点看老师这张算法细化原图！获取骨骼图数据之后，遇到**粗黑横条（分叉 Fork）**——同时并行计算 3 项指标（人体中心点速度 SpineV、两髋中心点高度 Height、持续时间 Time）！',
        '等 3 项指标全部算完后，经下方**粗黑横条（汇合 Join）**同步汇合，再依次过菱形判断 `SpineV > 1.37m/s?`、`Height < 0.22m?`、`Time > 5s?`，全满足则输出「检测到老人摔倒」！',
      ],
      examTip: '只要出现“同时做两件/三件事，全部完成后再继续”，必须成对画粗黑分叉条（Fork）和粗黑汇合条（Join），绝不能用菱形代替！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 25,
      imgUrl: '/slide-images/se/deck-se-15_p25.jpg',
      title: '定位区分 · 活动图的两大考场用途',
      badge: '两大用途',
      walkthrough: [
        '活动图考两大题型：① 跨角色业务工作流（对应 P26，必画泳道）；② 单个类方法的内部算法细化（对应 P27，重点考决策菱形和并行分叉/汇合）。',
      ],
      examTip: '活动图框内写动宾动作（如“验证密码”），状态图框内写稳态形容词（如“已支付”），别把两种图画串了！',
    },
  ],

  blackbox: [
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 52,
      imgUrl: '/slide-images/se/deck-se-18_p52.jpg',
      title: '课件核心原例 1 · 分段函数 `z = func(x, y)` 等价类划分（9 例）',
      badge: '等价类原例',
      walkthrough: [
        '看老师怎么拆题目：`z = func(x, y)` 当 `0 < x < 1024 且 y = 0` 时 `z = -1`，否则 `z = x * lg(y)`。',
        '第一步拆 x（开区间范围）→ 3 个等价类：`(0, 1024)`、`(-∞, 0]`、`[1024, +∞)`；第二步拆 y（单值 0）→ 3 个等价类：`{0}`、`(-∞, 0)`、`(0, +∞)`。',
        '第三步组合：3 × 3 = 9 个测试用例（右侧深蓝框 ①~⑨），每个等价类挑 1 个代表值，写出输入 `(x, y)` 与预期结果 `z`！',
      ],
      examTip: '开区间 `(0, 1024)` 的端点 `0` 和 `1024` 属于两侧区间 `(-∞, 0]` 和 `[1024, +∞)`，别把中括号和小括号写反！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 54,
      imgUrl: '/slide-images/se/deck-se-18_p54.jpg',
      title: '课件核心原例 2 · 同题 `z = func(x, y)` 边界值分析（18 例）',
      badge: '边界值原例',
      walkthrough: [
        '紧接上一页，用边界值法细化同一道题：x 的边界是 `0` 和 `1024`，把端点本身和紧挨左右的整数全部取出来 → x 取 6 个值：`-1, 0, 1` 和 `1023, 1024, 1025`！',
        'y 的边界是 `0`，同样取本身和紧挨左右 → y 取 3 个值：`-1, 0, 1`。',
        '组合总用例数 = 6 × 3 = 18 个（如右侧浅蓝框 ①~⑱ 列出每一组输入与预期输出）。',
      ],
      examTip: '记住老师边界取值法：每个边界点 `b` 取三个数 `b-1, b, b+1`（端点本身 + 紧挨左右各 1 个）！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 51,
      imgUrl: '/slide-images/se/deck-se-18_p51.jpg',
      title: '划分铁律 · 范围 / 单值 / 集合 / 布尔四大等价类原则',
      badge: '划分原则',
      walkthrough: [
        '背熟老师列出的划分规则：① 范围 `(a, b)` → 拆 3 类（有效、小于最小、大于最大）；② 特定单值 `c` → 拆 3 类（等于、小于、大于）；③ 集合/枚举 → 拆 2 类（属于、不属于）；④ 布尔/必选条件 → 拆 2 类（满足、不满足）。',
      ],
      examTip: '写表格时给每个等价类统一编号 (1)(2)(3)…，设计综合表单题时记住“有效合并覆盖、无效单独一条防屏蔽”！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 53,
      imgUrl: '/slide-images/se/deck-se-18_p53.jpg',
      title: '边界值规则 · 范围 / 一组数（首尾与次首尾）',
      badge: '边界规则',
      walkthrough: [
        '不仅要会数值范围 `(a, b)` 取 `a-1, a, a+1, b-1, b, b+1`，还要记老师给的列表题例子：10 件购物车商品删边界时，测第 `1, 2, 9, 10` 位置！',
      ],
      examTip: '边界值永远是等价类划分的补充，大题经常两问连考“先划等价类，再补边界值”。',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 50,
      imgUrl: '/slide-images/se/deck-se-18_p50.jpg',
      title: '核心思想 · 为什么等价类能用最少用例抓全缺陷',
      badge: '核心思想',
      walkthrough: [
        '同一个等价类里的任意数据具有相同的检错能力，所以每类挑 1 个代表值即可大幅减少无效重复测试。',
      ],
      examTip: '黑盒测试只看外部功能说明书和输入输出接口，完全不看程序内部代码！',
    },
  ],

  whitebox: [
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 59,
      imgUrl: '/slide-images/se/deck-se-18_p59.jpg',
      title: '步骤 1 原例 · 给 `Func(int nPosX, int nPosY)` 源码编行号画流程图',
      badge: '步骤1 · 源码',
      walkthrough: [
        '照着老师示范做第一步：先把 `Func(int nPosX, int nPosY)` 的每一条语句/判断按 1~11 编上行号（1 是 `while(nPosX > 0)`、3 是 `if(nSum > 1)`、6 是 `else if`…、11 是出口），再把源码翻译成带编号的程序流程图！',
      ],
      examTip: '先给源码逐行编号再画图，评卷老师一眼就能对上你的节点编号！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 60,
      imgUrl: '/slide-images/se/deck-se-18_p60.jpg',
      title: '步骤 2(1/2) 原例 · 流程图压缩转为控制流图（CFG）',
      badge: '步骤2 · 转流图',
      walkthrough: [
        '看左右对照：把顺序执行、中间没有分支的连续语句合并成一个圆圈过程块（比如 `2,3` 合并、`4,5` 合并）；菱形判定直接变成出度为 2 的圆圈判定点；汇合处标出结合点（如 9、10）。',
      ],
      examTip: '控制流图里全都是圆圈和有向箭头，不再区分矩形框和菱形框！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 61,
      imgUrl: '/slide-images/se/deck-se-18_p61.jpg',
      title: '步骤 2(2/2) 原例 · 完整流图节点对照（判定点 / 过程块 / 结合点）',
      badge: '节点核对',
      walkthrough: [
        '核对右图最终精简后的 9 个节点：`1`、`2,3`、`4,5`、`6`、`7`、`8`、`9`、`10`、`11`，以及 11 条有向边（特别注意底部 `10 → 1` 的 while 循环回边不能漏！）。',
      ],
      examTip: '遇到 `while` / `for` 循环一定有一条从循环体末尾指回循环条件节点的回边！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 62,
      imgUrl: '/slide-images/se/deck-se-18_p62.jpg',
      title: '头号扣分陷阱 · 复合条件 `a or b` / `a and b` 必须拆点！',
      badge: '复合条件拆点',
      walkthrough: [
        '考试最容易栽跟头的一页！如果源码出现 `if (a or b)` 或 `if (a and b)`，**绝对不能画成 1 个判定节点**！必须照老师这张图拆成 2 个独立圆圈 `a` 和 `b`（每个判定节点出度严格为 2）！',
      ],
      examTip: '每多一个 `&&` 或 `||`，判定节点数 P 就多 1，环路复杂度 V(G) 也就多 1！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 63,
      imgUrl: '/slide-images/se/deck-se-18_p63.jpg',
      title: '步骤 3 原例 · 算 `V(G) = 11 - 9 + 2 = 4` 并写 4 条基本路径',
      badge: '步骤3 · V(G)',
      walkthrough: [
        '两种公式互验：边数 `E = 11`、节点数 `N = 9` ⇒ `V(G) = 11 - 9 + 2 = 4`；判定节点（出度=2 的点：1、`2,3`、6）共 3 个 ⇒ `P + 1 = 3 + 1 = 4`；封闭区域 3 个 + 外部区域 1 个 = 4，三个公式完全一致！',
        '照深蓝框写出 4 条线性独立的基本路径（每条新路径至少引入 1 条新边）：① `1-11`；② `1-(2,3)-6-7-9-10-1-11`；③ `1-(2,3)-(4,5)-10-1-11`；④ `1-(2,3)-6-8-9-10-1-11`。',
      ],
      examTip: '写完基本路径后数一下条数：必须刚好等于 V(G)，且有循环时通常只走 0 次或 1 次循环！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 64,
      imgUrl: '/slide-images/se/deck-se-18_p64.jpg',
      title: '步骤 4 原例 · 为 4 条基本路径配真实输入 `(nPosX, nPosY)`',
      badge: '步骤4 · 用例',
      walkthrough: [
        '给每条路径反推一组能让程序真实沿该路径跑通的输入：比如路径 ① `1-11` 直接不进 while 循环，取 `nPosX = -1, nPosY = 任意值`；路径 ③ 进循环且让 `nSum > 1`，取 `nPosX = 1, nPosY = 1`！',
      ],
      examTip: '每配完一组数据，手算跑一遍确认循环真的能退出到节点 11（避免死循环或路径不可达）！',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 57,
      imgUrl: '/slide-images/se/deck-se-18_p57.jpg',
      title: '覆盖对比原例 · `A>1 AND B=0` 语句覆盖 vs 分支覆盖',
      badge: '覆盖准则',
      walkthrough: [
        '经典老题原图：仅用 1 组数据 `(A=2, B=0, X=4)` 就能走过红线经过全部语句（100% 语句覆盖），但假分支一条没测到——说明语句覆盖最弱！',
      ],
      examTip: '覆盖强度排序：语句覆盖 < 分支（判定）覆盖 < 条件覆盖/判定-条件覆盖 < 条件组合覆盖 < 路径覆盖。',
    },
    {
      deckId: 'deck-se-18',
      deckLabel: 'SE13.2 软件测试',
      page: 56,
      imgUrl: '/slide-images/se/deck-se-18_p56.jpg',
      title: '总览 · 白盒测试四大覆盖准则一览',
      badge: '覆盖总览',
      walkthrough: [
        '快速回忆白盒测试的两大核心问题：如何设计用例（看内部控制流）+ 设计多少用例（按覆盖准则，大题主考基本路径覆盖）。',
      ],
      examTip: '遇到“基本路径测试”，严格走完“流程图→控制流图→V(G)→基本路径集→测试用例”五步拿满分！',
    },
  ],

  design: [
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 24,
      imgUrl: '/slide-images/se/deck-se-14_p24.jpg',
      title: '变换型映射规则 · 输入流 / 变换中心 / 输出流 → SC 三叉树',
      badge: '变换型规则',
      walkthrough: [
        '一眼看懂 DFD 怎么变 SC 模块图：在 DFD 上切出输入边界 C 和输出边界 D，中间就是变换中心。',
        '映射成 SC 图：顶层建「主模块」，第一层固定挂 3 个模块——左「取得 C」、中「C 变换成 D」、右「给出 D」，连线旁标明传入传出的数据 C、D！',
      ],
      examTip: '变换型口诀：顶层总控挂三叉（左取、中变、右出），下层细化“入逆出顺”！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 26,
      imgUrl: '/slide-images/se/deck-se-14_p26.jpg',
      title: '变换型实战原例（步骤 1-2）· 监控传感器 DFD → 第一级分解',
      badge: '变换型原例',
      walkthrough: [
        '看左图灰色弧线怎么切边界：`Read sensors → Acquire response info` 是输入流；`Establish alarm conditions → Select phone number` 是变换中心；右侧显示与拨号输出分支是输出流。',
        '看右图第一级分解：顶层建 `Monitor sensors executive`，下面挂 `Sensor input controller`、`Alarm conditions controller`、`Alarm output controller` 三个一级控制模块！',
      ],
      examTip: '先在题目给的 DFD 上拿铅笔画出左右两条弧线标清流边界，后面的三叉树瞬间就出来了！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 27,
      imgUrl: '/slide-images/se/deck-se-14_p27.jpg',
      title: '变换型实战原例（步骤 3-4）· 细化输入 / 变换 / 输出子模块',
      badge: '变换型细化',
      walkthrough: [
        '把左中右三个一级模块往下一层拆：左输入支逆着 DFD 流向拆子模块，右输出支顺着 DFD 流向把格式化显示、生成告警、拨号推送拆到叶子模块！',
      ],
      examTip: 'SC 图里矩形是程序模块，箭线是“上层调用下层”，不再是 DFD 的数据流！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 25,
      imgUrl: '/slide-images/se/deck-se-14_p25.jpg',
      title: '事务型映射规则 · 单输入按类型分发多路动作',
      badge: '事务型规则',
      walkthrough: [
        '和变换型对比：当一个核心加工（如节点 3）像“十字路口/路由器”一样，按输入类型分发到多条互不相同的动作路径（4、5、6）时，就是**事务型 DFD**！',
        '映射 SC 图：顶层主模块 MT 下面挂左「逻辑输入」+ 右「调度中心（带菱形分发多条动作路径 4, 5, 6）」。',
      ],
      examTip: '识别关键：看到菜单命令/指令类型分发（A命令干这个、B命令干那个）→ 必选事务型分析！',
    },
    {
      deckId: 'deck-se-14',
      deckLabel: 'SE10 补充--结构化分析与设计方法',
      page: 28,
      imgUrl: '/slide-images/se/deck-se-14_p28.jpg',
      title: '事务型实战原例 · 某工控系统命令分发 DFD → SC 图',
      badge: '事务型原例',
      walkthrough: [
        '看老师这套经典工控系统原例：读入用户命令后，事务中心「命令处理」按命令种类分发给「密码处理」「控制器」「系统设置」等多条事务分支！',
      ],
      examTip: '复杂系统往往“主干事务型 + 局部变换型”，先找最明显的事务分发中心再对各分支细分。',
    },
    {
      deckId: 'deck-se-11',
      deckLabel: 'SE7 软件设计基础',
      page: 24,
      imgUrl: '/slide-images/se/deck-se-11_p24.jpg',
      title: '模块质量对比 · 低耦合 vs 高耦合实例原图',
      badge: '低耦合',
      walkthrough: [
        '结合老师对比图牢记 7 级耦合（从优/低到劣/高）：非直接耦合 < 数据耦合 < 标记(特征)耦合 < 控制耦合 < 外部耦合 < 公共耦合 < 内容耦合（口诀：非数特控外公内）。',
      ],
      examTip: '只传必要基本数据参数 = 数据耦合（最理想）；传布尔控制标志让对方决定走哪分支 = 控制耦合（尽量改掉）！',
    },
    {
      deckId: 'deck-se-11',
      deckLabel: 'SE7 软件设计基础',
      page: 26,
      imgUrl: '/slide-images/se/deck-se-11_p26.jpg',
      title: '模块质量对比 · 高内聚 vs 低内聚实例原图',
      badge: '高内聚',
      walkthrough: [
        '结合老师对比图牢记 7 级内聚（从劣/低到优/高）：偶然 < 逻辑 < 时间 < 过程 < 通信 < 顺序 < 功能内聚（口诀：偶逻时过通顺功）。',
      ],
      examTip: '模块只专心干好一件事 = 功能内聚（最高）；把不相干的工具函数塞一块 = 偶然内聚（最差）。',
    },
    {
      deckId: 'deck-se-12',
      deckLabel: 'SE8 软件体系结构设计',
      page: 20,
      imgUrl: '/slide-images/se/deck-se-12_p20.jpg',
      title: '架构风格 ① · 分层体系结构原图',
      badge: '分层架构',
      walkthrough: [
        '界面层 → 业务层 → 服务/数据层逐层调用，严格约束“每层只使用紧邻下层提供的服务”，替换某一层不影响其他层。',
      ],
      examTip: '典型案例：OSI 七层网络、TCP/IP 协议栈、Web 三层架构（Controller-Service-DAO）。',
    },
    {
      deckId: 'deck-se-12',
      deckLabel: 'SE8 软件体系结构设计',
      page: 24,
      imgUrl: '/slide-images/se/deck-se-12_p24.jpg',
      title: '架构风格 ② · 管道-过滤器原图（编译器实例）',
      badge: '管道过滤器',
      walkthrough: [
        '源代码 → 词法分析 → 语法分析 → 中间码生成 → 代码优化 → 可执行代码，每个处理步骤是独立过滤器，靠管道传递数据流。',
      ],
      examTip: '适用场景：编译器、图像处理流水线、网络爬虫、Linux Shell 管道（不适合交互式 GUI！）。',
    },
    {
      deckId: 'deck-se-12',
      deckLabel: 'SE8 软件体系结构设计',
      page: 30,
      imgUrl: '/slide-images/se/deck-se-12_p30.jpg',
      title: '架构风格 ③ · MVC 体系结构原图（含观察者接口）',
      badge: 'MVC 架构',
      walkthrough: [
        'Model 管数据与业务、View 管展示、Controller 管请求调度；Model 变化时通过 `Observer` 通知多个 View 自动刷新！',
      ],
      examTip: '同一份数据需要多种视图同步刷新（如表格 + 柱状图 + 折线图）→ 必答 MVC 风格！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 38,
      imgUrl: '/slide-images/se/deck-se-15_p38.jpg',
      title: '设计模式 ① · 咖啡机重构：策略模式（消除 if-else，满足 OCP）',
      badge: '策略模式',
      walkthrough: [
        '原本在 `executeBrewing()` 里写死大量 `if-else` 做不同咖啡（违反开闭原则）；引入策略接口后，新增咖啡品种只需加一个新策略子类，完全不用改旧代码！',
      ],
      examTip: '看到“大量 if-else 切换算法/计费/折扣方式，要求扩展新规则不改原代码”→ 必答策略模式 + 开闭原则（OCP）！',
    },
    {
      deckId: 'deck-se-15',
      deckLabel: 'SE10 软件详细设计',
      page: 39,
      imgUrl: '/slide-images/se/deck-se-15_p39.jpg',
      title: '设计模式 ② · 咖啡机重构：观察者模式（一对多状态通知）',
      badge: '观察者模式',
      walkthrough: [
        '咖啡机状态一变，自动通知屏幕、库存、订单、监控等多个观察者模块联动更新，主题与观察者彻底松耦合！',
      ],
      examTip: '看到“一个对象状态改变，自动通知多个依赖对象更新”→ 必答观察者模式（Observer）！',
    },
  ],
};
