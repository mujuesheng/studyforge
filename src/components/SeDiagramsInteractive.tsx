import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  PenTool,
  ShieldAlert,
} from 'lucide-react';

type DiagramKey = 'dfd' | 'usecase' | 'sequence' | 'class' | 'state' | 'cfg';

interface StepGuide {
  step: number;
  shortLabel: string;
  title: string;
  howToDraw: string;
  examRule: string;
}

interface DiagramMeta {
  key: DiagramKey;
  tabLabel: string;
  scenario: string;
  subtitle: string;
  steps: StepGuide[];
}

const DIAGRAMS: DiagramMeta[] = [
  {
    key: 'dfd',
    tabLabel: 'DFD 数据流图',
    scenario: '医院住院管理系统',
    subtitle: '结构化分析必考：外部实体、加工编号、数据存储与父子图平衡',
    steps: [
      {
        step: 1,
        shortLabel: '顶层边界与实体',
        title: '第 1 步：定系统边界，圈出所有外部实体（顶层图）',
        howToDraw:
          '先画中心虚线边界框代表“医院住院管理系统”，再从题干中提取人、部门或外部系统（患者、医生、医保中心），用矩形框摆在边界两侧。',
        examRule:
          '外部实体必须是系统之外的数据源/宿，切忌把系统内部模块画成外部实体；顶层图只画 1 个总加工，不画数据存储。',
      },
      {
        step: 2,
        shortLabel: '0层加工编号',
        title: '第 2 步：拆解核心业务为 0 层加工并统一编号 1 / 2 / 3',
        howToDraw:
          '按业务主线将系统拆分为“1 办理入院登记”“2 医嘱与诊疗”“3 费用结算”，使用带编号栏的圆角矩形，名称一律用动宾短语。',
        examRule:
          '加工编号必须严格遵循层次规范（0 层用 1、2、3；1 层分解用 1.1、1.2），漏写编号或用名词命名加工必扣步骤分。',
      },
      {
        step: 3,
        shortLabel: '存储与名词流',
        title: '第 3 步：补齐数据存储 D1/D2 与带名词标注的数据流',
        howToDraw:
          '用开口双横线矩形画出“D1 患者信息表”“D2 医嘱与费用库”，用带箭头的实线连接各要素，每条箭线上方标注数据名称。',
        examRule:
          '数据流名称必须是名词/名词短语（如“入院申请”“费用明细”），绝不能写“去查询”“提交”等动词；数据存储读写方向箭头勿画反。',
      },
      {
        step: 4,
        shortLabel: '四大防错铁律',
        title: '第 4 步：执行考场四大防错铁律自检（满分封口）',
        howToDraw:
          '逐条核对：① 外部实体与数据存储之间绝无直连线；② 0 层图总输入/输出流与顶层图完全一致；③ 每个加工至少 1 入 1 出。',
        examRule:
          '阅卷头号红线：外部实体直连数据存储（如患者直连 D1）、存储直连存储、加工只有输入没有输出（黑洞）或只有输出没有输入（奇迹）直接扣 3~5 分！',
      },
    ],
  },
  {
    key: 'usecase',
    tabLabel: 'UML 用例图',
    scenario: '医院住院管理系统 · 办理入院',
    subtitle: '面向对象需求必考：参与者、动宾用例与 include / extend 箭头方向',
    steps: [
      {
        step: 1,
        shortLabel: '参与者与边界',
        title: '第 1 步：识别参与者（小人）并框出系统边界',
        howToDraw:
          '画出系统边界矩形“医院住院管理系统”；左侧放主要发起者（患者、住院部护士），右侧放协作外部系统（医保系统）。',
        examRule:
          '参与者必须在系统边界之外！外部系统也是参与者（可画小人或带 <<actor>> 的矩形），绝不能把参与者画进系统框里。',
      },
      {
        step: 2,
        shortLabel: '核心用例椭圆',
        title: '第 2 步：在框内绘制核心用例椭圆并用实线关联参与者',
        howToDraw:
          '用椭圆画出“办理入院”“缴纳押金”等独立功能目标，再用无箭头实线连接对应参与者与用例。',
        examRule:
          '用例名称必须是动宾短语且粒度适中（代表完整业务价值），切忌把“点击确定按钮”“输入密码”这类界面操作画成独立用例。',
      },
      {
        step: 3,
        shortLabel: '<<include>>包含',
        title: '第 3 步：抽出必经公共子步骤，画 <<include>> 指向子用例',
        howToDraw:
          '每次“办理入院”都必然执行“核验身份”和“分配病房”，从基础用例出发画虚线开放箭头指向两个子用例，并标 <<include>>。',
        examRule:
          '口诀：“包含必执行，基础指向子”。<<include>> 箭头起点是基础用例，终点是被包含的公共子用例，实线画成虚线外还必须写双尖括号构造型！',
      },
      {
        step: 4,
        shortLabel: '<<extend>>扩展',
        title: '第 4 步：识别条件触发的异常分支，反向画 <<extend>>',
        howToDraw:
          '仅当“无医疗卡”时才触发“补办医疗卡”，从扩展用例出发画虚线开放箭头反向指向基础用例“办理入院”，标 <<extend>> 及扩展点。',
        examRule:
          '全年最易画反扣分点！口诀：“扩展按条件，扩展反指基”。<<extend>> 箭头必须从扩展用例指回基础用例，并注明触发条件 [无医疗卡]。',
      },
    ],
  },
  {
    key: 'sequence',
    tabLabel: 'UML 顺序图',
    scenario: '定制与下单支付流程',
    subtitle: '动态交互必考：生命线、同步实心箭头、虚线返回与 alt 组合片段',
    steps: [
      {
        step: 1,
        shortLabel: '对象与生命线',
        title: '第 1 步：顶部横向排列参与者与三类对象，垂下虚线生命线',
        howToDraw:
          '从左到右按“参与者 → 边界类 → 控制类 → 实体类”依次排列对象框（用户、:下单页面、:订单控制器、:账户实体），下方画出垂直虚线生命线。',
        examRule:
          '对象名需带冒号或下划线（如 :订单控制器），体现“实例”而非“类”；时间轴自上而下严格单调递增，不可倒流。',
      },
      {
        step: 2,
        shortLabel: '同步调用与激活',
        title: '第 2 步：画同步消息（实线实心三角箭头）与执行激活条',
        howToDraw:
          '自上而下依次画出 1: 提交定制下单() → 2: createOrder() → 3: checkAndDeduct()，并在接收对象生命线上套上窄矩形激活条。',
        examRule:
          '同步调用必须用「实线 + 实心三角箭头」，异步消息才是开放箭头；消息编号（1: 2: 3:）与方法括号 () 能大幅提升阅卷清晰度。',
      },
      {
        step: 3,
        shortLabel: '虚线返回消息',
        title: '第 3 步：补齐由右向左的虚线返回消息',
        howToDraw:
          '当账户实体完成余额校验后，用「虚线 + 开放箭头」从右向左返回结果“4: 返回余额状态”给订单控制器。',
        examRule:
          '返回消息严禁画成实线实心箭头！必须是虚线开放箭头，且终点落回调用方对应的激活条上。',
      },
      {
        step: 4,
        shortLabel: 'alt 组合片段',
        title: '第 4 步：套上 alt 组合片段框表达条件分支',
        howToDraw:
          '绘制大矩形框并在左上角画五边形标签 alt，用水平虚线将框分为 [余额充足] 与 [余额不足] 两个区域，分别画出确认扣款与余额不足回滚消息。',
        examRule:
          '常考组合片段区分：alt=多选一(if-else)、opt=可选(if)、loop=循环(for/while)。分支条件必须用英文方括号 [ ] 括起，分隔线必须是虚线！',
      },
    ],
  },
  {
    key: 'class',
    tabLabel: 'UML 类图(六大关系)',
    scenario: '住院病历 / 病程 / 医生 / 科室',
    subtitle: '静态建模必考：三格类框 + 泛化/实现/组合/聚合/关联/依赖一图全清',
    steps: [
      {
        step: 1,
        shortLabel: '三格类框规范',
        title: '第 1 步：绘制标准三格类框（类名 / 属性 / 方法）',
        howToDraw:
          '每个类分为三格：顶格写类名（接口加 <<interface>>），中格写可见性与属性（- 表示 private），底格写操作方法（+ 表示 public）。',
        examRule:
          '可见性符号常考：+ public、- private、# protected；属性格式为“可见性 名称: 类型”，不要遗漏中格与底格的分隔横线。',
      },
      {
        step: 2,
        shortLabel: '泛化与实现',
        title: '第 2 步：画泛化（空心三角实线）与实现（空心三角虚线）',
        howToDraw:
          '“住院医生”继承自“医务人员”，用实线+空心三角指向父类；实现“诊疗规范”接口，用虚线+空心三角指向接口。',
        examRule:
          '箭头必须指向父类/接口，且三角形必须为空心！把泛化画成实心箭头或画反方向是最常见的硬伤。',
      },
      {
        step: 3,
        shortLabel: '组合 vs 聚合',
        title: '第 3 步：严格区分组合（实心菱形◆）与聚合（空心菱形◇）',
        howToDraw:
          '病历销毁则病程记录随之销毁，用实心菱形◆在“住院病历”侧连向“病程记录”；医生离开科室仍独立存在，用空心菱形◇在“科室”侧连向“住院医生”。',
        examRule:
          '铁律口诀：“菱形永远画在整体那一端！实心共存亡（组合），空心可分离（聚合）”。菱形画到部分端直接零分！',
      },
      {
        step: 4,
        shortLabel: '多重度与依赖',
        title: '第 4 步：标注关联多重度 1..* 与临时依赖虚线箭头',
        howToDraw:
          '1 名住院医生负责 1 到多份住院病历，在实线两端标 `1` 与 `1..*`；病历临时调用打印工具输出，用虚线开放箭头指向“打印工具”。',
        examRule:
          '关系强度排序记忆：依赖 < 关联 < 聚合 < 组合 < 泛化/实现。多重度读法为“对端数量”，`1..*` 表示至少 1 个。',
      },
    ],
  },
  {
    key: 'state',
    tabLabel: 'UML 状态图',
    scenario: '订单 / 住院单生命周期',
    subtitle: '单对象状态演化必考：实心初态、圆角状态、事件[条件]/动作与牛眼终态',
    steps: [
      {
        step: 1,
        shortLabel: '实心黑点初态',
        title: '第 1 步：画实心黑点初态并引出初始迁移',
        howToDraw:
          '在画布左侧画出唯一实心黑圆点 ● 作为初始伪状态，引出带箭头实线指向对象诞生后的第一个稳定状态。',
        examRule:
          '一张状态图只能有 1 个初态，且初态只能有出边、不能有入边；不要把初态错画成空心圆。',
      },
      {
        step: 2,
        shortLabel: '圆角矩形状态',
        title: '第 2 步：用圆角矩形标出对象全部核心状态',
        howToDraw:
          '梳理住院单/订单全生命周期：待支付、已支付/住院中、已取消、已完成，一律使用圆角矩形表示状态节点。',
        examRule:
          '状态必须是“静止/持续的形容词或状态短语”（如待支付、住院中），切忌把“点击支付”这类瞬时动作画成状态框！',
      },
      {
        step: 3,
        shortLabel: '事件[条件]/动作',
        title: '第 3 步：按“事件[监护条件]/动作”严格标注迁移箭头',
        howToDraw:
          '连接各状态转移箭头，并严格按三段式书写：触发事件 + [方括号监护条件] + /斜杠后置动作，如 `支付[余额足]/扣款`。',
        examRule:
          '考场给分核心！三要素格式绝不可混用：条件必须用 `[ ]` 包裹，动作前必须加 `/`；缺少监护条件会导致同一状态二义性分支扣分。',
      },
      {
        step: 4,
        shortLabel: '牛眼终态收口',
        title: '第 4 步：画牛眼终态 ◉ 并汇总所有终止路径',
        howToDraw:
          '在右侧画外圈空心圆套内圈实心圆（牛眼 ◉），分别由“已完成”和“已取消”引出箭头指向终态。',
        examRule:
          '终态可有多条入边，但严禁有任何出边！不要忘记“已取消”等异常终结状态也要连向终态，否则出现悬挂死状态。',
      },
    ],
  },
  {
    key: 'cfg',
    tabLabel: '白盒测试 CFG',
    scenario: '含复合条件 if(A>1 && B==0)',
    subtitle: '软件测试大题必考：复合条件拆分、控制流图、环形复杂度 V(G) 与基本路径',
    steps: [
      {
        step: 1,
        shortLabel: '拆分复合条件',
        title: '第 1 步：将 && / || 复合条件拆分为独立原子判定节点',
        howToDraw:
          '把 `if(A>1 && B==0)` 拆成节点 1(A>1?) 与 2(B==0?)；把 `if(A==2 || X>1)` 拆成节点 4(A==2?) 与 5(X>1?)，顺序语句编为 3、6、7。',
        examRule:
          '头号失分坑！若不拆解复合条件，会把判定数 P 少算 2 个，导致后续 V(G) 和基本路径数全错！每个 && / || 都必须独立拆点。',
      },
      {
        step: 2,
        shortLabel: '连有向控制流边',
        title: '第 2 步：按短路求值逻辑绘制控制流图有向边（标 T/F）',
        howToDraw:
          '按 && 短路逻辑：1 为 F 直接跳 4，1 为 T 才进 2；按 || 短路逻辑：4 为 T 直接跳 6，4 为 F 才进 5。共画出 10 条有向边。',
        examRule:
          '注意 &&（一假即跳出）与 ||（一真即进入）的短路跳转方向！每条判定边务必标注 T / F，避免阅卷老师看不清分支。',
      },
      {
        step: 3,
        shortLabel: '三公式算 V(G)',
        title: '第 3 步：用三大公式交叉验算环形复杂度 V(G) = 5',
        howToDraw:
          '清点节点 N=7、有向边 E=10、二分支判定节点 P=4、平面区域 R=4内+1外=5，代入三套公式交叉核验。',
        examRule:
          '考场必做三重互验：`V(G) = E - N + 2 = 10 - 7 + 2 = 5`，`V(G) = P + 1 = 4 + 1 = 5`，`V(G) = 区域数 R = 5`！三值不相等立刻回头查边！',
      },
      {
        step: 4,
        shortLabel: '写 5 条独立路径',
        title: '第 4 步：写出与 V(G) 等量的 5 条线性独立基本路径',
        howToDraw:
          '从最简主干路径 `1→4→5→7` 出发，每次翻转一个判定条件，确保每条新路径至少引入 1 条前面未走过的新边（下方可点击高亮）。',
        examRule:
          '基本路径条数必须严格等于 V(G)=5！所有路径都必须从入口节点 1 出发、到达出口节点 7，且尽量保证逻辑上可达。',
      },
    ],
  },
];

interface CfgPathItem {
  id: number;
  label: string;
  nodes: number[];
  edges: [number, number][];
  newEdgeNote: string;
}

const CFG_PATHS: CfgPathItem[] = [
  {
    id: 1,
    label: '路径 1：1 → 4 → 5 → 7',
    nodes: [1, 4, 5, 7],
    edges: [
      [1, 4],
      [4, 5],
      [5, 7],
    ],
    newEdgeNote: '基准主干路径（全 F）',
  },
  {
    id: 2,
    label: '路径 2：1 → 2 → 4 → 5 → 7',
    nodes: [1, 2, 4, 5, 7],
    edges: [
      [1, 2],
      [2, 4],
      [4, 5],
      [5, 7],
    ],
    newEdgeNote: '新增边 1→2, 2→4',
  },
  {
    id: 3,
    label: '路径 3：1 → 2 → 3 → 4 → 5 → 7',
    nodes: [1, 2, 3, 4, 5, 7],
    edges: [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 7],
    ],
    newEdgeNote: '新增边 2→3, 3→4',
  },
  {
    id: 4,
    label: '路径 4：1 → 4 → 6 → 7',
    nodes: [1, 4, 6, 7],
    edges: [
      [1, 4],
      [4, 6],
      [6, 7],
    ],
    newEdgeNote: '新增边 4→6, 6→7',
  },
  {
    id: 5,
    label: '路径 5：1 → 4 → 5 → 6 → 7',
    nodes: [1, 4, 5, 6, 7],
    edges: [
      [1, 4],
      [4, 5],
      [5, 6],
      [6, 7],
    ],
    newEdgeNote: '新增边 5→6',
  },
];

// Reusable Actor Stick Figure helper
const ActorIcon: React.FC<{
  x: number;
  y: number;
  label: string;
  highlight?: boolean;
}> = ({ x, y, label, highlight }) => {
  const stroke = highlight ? '#4f46e5' : '#334155';
  return (
    <g>
      <circle cx={x} cy={y} r="9" fill="#ffffff" stroke={stroke} strokeWidth="2" />
      <line x1={x} y1={y + 9} x2={x} y2={y + 29} stroke={stroke} strokeWidth="2" />
      <line x1={x - 13} y1={y + 16} x2={x + 13} y2={y + 16} stroke={stroke} strokeWidth="2" />
      <line x1={x} y1={y + 29} x2={x - 10} y2={y + 42} stroke={stroke} strokeWidth="2" />
      <line x1={x} y1={y + 29} x2={x + 10} y2={y + 42} stroke={stroke} strokeWidth="2" />
      <text
        x={x}
        y={y + 56}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="600"
        fill={highlight ? '#4338ca' : '#1e293b'}
      >
        {label}
      </text>
    </g>
  );
};

// Pill text helper inside SVG to keep labels super clean over arrows
const SvgPill: React.FC<{
  cx: number;
  cy: number;
  text: string;
  width?: number;
  bg?: string;
  border?: string;
  color?: string;
  fontSize?: number;
}> = ({
  cx,
  cy,
  text,
  width = 66,
  bg = '#ffffff',
  border = '#cbd5e1',
  color = '#334155',
  fontSize = 9,
}) => (
  <g>
    <rect
      x={cx - width / 2}
      y={cy - 8.5}
      width={width}
      height={17}
      rx="4"
      fill={bg}
      stroke={border}
      strokeWidth="1"
    />
    <text
      x={cx}
      y={cy + 3.2}
      textAnchor="middle"
      fontSize={fontSize}
      fontWeight="600"
      fill={color}
    >
      {text}
    </text>
  </g>
);

export const SeDiagramsInteractive: React.FC = () => {
  const [activeKey, setActiveKey] = useState<DiagramKey>('dfd');
  const [step, setStep] = useState<number>(1);
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);
  const [selectedCfgPath, setSelectedCfgPath] = useState<number>(1);

  const diagram = DIAGRAMS.find((d) => d.key === activeKey) ?? DIAGRAMS[0];
  const currentStepInfo = diagram.steps[step - 1] ?? diagram.steps[0];

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= 4) {
          setAutoPlaying(false);
          return 4;
        }
        return prev + 1;
      });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [autoPlaying]);

  const handleSelectDiagram = (key: DiagramKey) => {
    setActiveKey(key);
    setStep(1);
    setAutoPlaying(false);
    setSelectedCfgPath(1);
  };

  const handleToggleAuto = () => {
    if (autoPlaying) {
      setAutoPlaying(false);
    } else {
      if (step >= 4) setStep(1);
      setAutoPlaying(true);
    }
  };

  const handleReset = () => {
    setAutoPlaying(false);
    setStep(1);
    setSelectedCfgPath(1);
  };

  // ---------------- SVG RENDERERS ----------------

  const renderDfdSvg = () => (
    <svg
      viewBox="0 0 640 280"
      className="w-full h-auto select-none"
      role="img"
      aria-label="DFD 数据流图分步演练：医院住院管理系统"
    >
      <defs>
        <marker
          id="se-arrow-slate"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#475569" />
        </marker>
        <marker
          id="se-arrow-indigo"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#4f46e5" />
        </marker>
        <marker
          id="se-arrow-rose"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#f43f5e" />
        </marker>
      </defs>

      {/* Step 1: Boundary + External Entities */}
      <g>
        <rect
          x="148"
          y="18"
          width="344"
          height="244"
          rx="12"
          fill={step === 1 ? '#eef2ff' : '#f8fafc'}
          fillOpacity={step === 1 ? 0.5 : 0.8}
          stroke={step === 1 ? '#4f46e5' : '#94a3b8'}
          strokeWidth={step === 1 ? 2 : 1.4}
          strokeDasharray="6 4"
        />
        <text
          x="320"
          y="36"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={step === 1 ? '#4338ca' : '#475569'}
        >
          {step === 1 ? '医院住院管理系统（顶层系统边界）' : '医院住院管理系统（0 层 DFD）'}
        </text>

        {/* External entity: 患者 */}
        <rect
          x="14"
          y="96"
          width="82"
          height="42"
          rx="4"
          fill={step === 1 ? '#eef2ff' : '#ffffff'}
          stroke={step === 1 ? '#4f46e5' : '#334155'}
          strokeWidth={step === 1 ? 2.2 : 1.6}
        />
        <text x="55" y="114" textAnchor="middle" fontSize="9" fill="#64748b">
          外部实体
        </text>
        <text x="55" y="129" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
          患 者
        </text>

        {/* External entity: 医生 */}
        <rect
          x="544"
          y="48"
          width="82"
          height="42"
          rx="4"
          fill={step === 1 ? '#eef2ff' : '#ffffff'}
          stroke={step === 1 ? '#4f46e5' : '#334155'}
          strokeWidth={step === 1 ? 2.2 : 1.6}
        />
        <text x="585" y="66" textAnchor="middle" fontSize="9" fill="#64748b">
          外部实体
        </text>
        <text x="585" y="81" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
          医 生
        </text>

        {/* External entity: 医保中心 */}
        <rect
          x="544"
          y="186"
          width="82"
          height="42"
          rx="4"
          fill={step === 1 ? '#eef2ff' : '#ffffff'}
          stroke={step === 1 ? '#4f46e5' : '#334155'}
          strokeWidth={step === 1 ? 2.2 : 1.6}
        />
        <text x="585" y="204" textAnchor="middle" fontSize="9" fill="#64748b">
          外部实体
        </text>
        <text x="585" y="219" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
          医保中心
        </text>

        {/* Top-level single process hint on step 1 only */}
        {step === 1 && (
          <g>
            <rect
              x="244"
              y="104"
              width="152"
              height="64"
              rx="14"
              fill="#ffffff"
              stroke="#4f46e5"
              strokeWidth="2"
            />
            <line x1="244" y1="125" x2="396" y2="125" stroke="#c7d2fe" strokeWidth="1.2" />
            <text x="320" y="119" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4f46e5">
              0（顶层总加工）
            </text>
            <text x="320" y="149" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1e293b">
              医院住院管理系统
            </text>
            <line
              x1="96"
              y1="117"
              x2="242"
              y2="128"
              stroke="#4f46e5"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              markerEnd="url(#se-arrow-indigo)"
            />
            <line
              x1="544"
              y1="69"
              x2="398"
              y2="122"
              stroke="#4f46e5"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              markerEnd="url(#se-arrow-indigo)"
            />
            <line
              x1="396"
              y1="152"
              x2="542"
              y2="202"
              stroke="#4f46e5"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              markerEnd="url(#se-arrow-indigo)"
            />
          </g>
        )}
      </g>

      {/* Step 2: 0-level processes 1 / 2 / 3 */}
      {step >= 2 && (
        <g>
          {/* Process 1 */}
          <rect
            x="166"
            y="88"
            width="106"
            height="54"
            rx="10"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#4338ca'}
            strokeWidth={step === 2 ? 2.4 : 1.7}
          />
          <line x1="166" y1="108" x2="272" y2="108" stroke="#c7d2fe" strokeWidth="1.2" />
          <text x="219" y="102" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4f46e5">
            1
          </text>
          <text x="219" y="129" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
            办理入院登记
          </text>

          {/* Process 2 */}
          <rect
            x="362"
            y="46"
            width="110"
            height="54"
            rx="10"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#4338ca'}
            strokeWidth={step === 2 ? 2.4 : 1.7}
          />
          <line x1="362" y1="66" x2="472" y2="66" stroke="#c7d2fe" strokeWidth="1.2" />
          <text x="417" y="60" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4f46e5">
            2
          </text>
          <text x="417" y="87" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
            医嘱与诊疗
          </text>

          {/* Process 3 */}
          <rect
            x="362"
            y="184"
            width="110"
            height="54"
            rx="10"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#4338ca'}
            strokeWidth={step === 2 ? 2.4 : 1.7}
          />
          <line x1="362" y1="204" x2="472" y2="204" stroke="#c7d2fe" strokeWidth="1.2" />
          <text x="417" y="198" textAnchor="middle" fontSize="10" fontWeight="700" fill="#4f46e5">
            3
          </text>
          <text x="417" y="225" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
            费用结算
          </text>
        </g>
      )}

      {/* Step 3: Data Stores D1/D2 + Noun Data Flows */}
      {step >= 3 && (
        <g>
          {/* D1 患者信息表 (open-right double-bar) */}
          <path
            d="M 284 202 L 166 202 L 166 232 L 284 232"
            fill={step === 3 ? '#fffbeb' : '#ffffff'}
            stroke={step === 3 ? '#d97706' : '#475569'}
            strokeWidth={step === 3 ? 2 : 1.6}
          />
          <line
            x1="192"
            y1="202"
            x2="192"
            y2="232"
            stroke={step === 3 ? '#d97706' : '#475569'}
            strokeWidth="1.4"
          />
          <text x="179" y="221" textAnchor="middle" fontSize="10" fontWeight="700" fill="#b45309">
            D1
          </text>
          <text x="238" y="221" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1e293b">
            患者信息表
          </text>

          {/* D2 医嘱与费用库 */}
          <path
            d="M 476 124 L 348 124 L 348 154 L 476 154"
            fill={step === 3 ? '#fffbeb' : '#ffffff'}
            stroke={step === 3 ? '#d97706' : '#475569'}
            strokeWidth={step === 3 ? 2 : 1.6}
          />
          <line
            x1="374"
            y1="124"
            x2="374"
            y2="154"
            stroke={step === 3 ? '#d97706' : '#475569'}
            strokeWidth="1.4"
          />
          <text x="361" y="143" textAnchor="middle" fontSize="10" fontWeight="700" fill="#b45309">
            D2
          </text>
          <text x="424" y="143" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1e293b">
            医嘱与费用库
          </text>

          {/* Flows */}
          {/* 患者 -> 1 */}
          <line
            x1="96"
            y1="106"
            x2="164"
            y2="106"
            stroke="#4f46e5"
            strokeWidth="1.6"
            markerEnd="url(#se-arrow-indigo)"
          />
          <text x="130" y="100" textAnchor="middle" fontSize="9" fontWeight="600" fill="#4338ca">
            入院申请
          </text>

          {/* 1 -> 患者 */}
          <line
            x1="166"
            y1="128"
            x2="98"
            y2="128"
            stroke="#475569"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-slate)"
          />
          <text x="131" y="141" textAnchor="middle" fontSize="9" fontWeight="600" fill="#475569">
            住院凭证
          </text>

          {/* 1 -> D1 */}
          <line
            x1="219"
            y1="142"
            x2="219"
            y2="200"
            stroke="#4f46e5"
            strokeWidth="1.6"
            markerEnd="url(#se-arrow-indigo)"
          />
          <SvgPill cx={219} cy={171} text="患者档案" width={54} bg="#eef2ff" border="#c7d2fe" color="#4338ca" />

          {/* D1 -> 3 */}
          <line
            x1="284"
            y1="217"
            x2="360"
            y2="217"
            stroke="#475569"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-slate)"
          />
          <text x="322" y="211" textAnchor="middle" fontSize="9" fontWeight="600" fill="#475569">
            身份信息
          </text>

          {/* 医生 -> 2 */}
          <line
            x1="544"
            y1="61"
            x2="474"
            y2="61"
            stroke="#4f46e5"
            strokeWidth="1.6"
            markerEnd="url(#se-arrow-indigo)"
          />
          <text x="509" y="55" textAnchor="middle" fontSize="9" fontWeight="600" fill="#4338ca">
            医嘱单
          </text>

          {/* 2 -> 医生 */}
          <line
            x1="472"
            y1="81"
            x2="542"
            y2="81"
            stroke="#475569"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-slate)"
          />
          <text x="509" y="94" textAnchor="middle" fontSize="9" fontWeight="600" fill="#475569">
            病历摘要
          </text>

          {/* 2 -> D2 */}
          <line
            x1="417"
            y1="100"
            x2="417"
            y2="122"
            stroke="#4f46e5"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-indigo)"
          />
          <text x="454" y="115" textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#4338ca">
            医嘱记录
          </text>

          {/* D2 -> 3 */}
          <line
            x1="417"
            y1="154"
            x2="417"
            y2="182"
            stroke="#4f46e5"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-indigo)"
          />
          <text x="454" y="172" textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#4338ca">
            费用明细
          </text>

          {/* 3 -> 医保中心 */}
          <line
            x1="472"
            y1="199"
            x2="542"
            y2="199"
            stroke="#4f46e5"
            strokeWidth="1.6"
            markerEnd="url(#se-arrow-indigo)"
          />
          <text x="508" y="193" textAnchor="middle" fontSize="9" fontWeight="600" fill="#4338ca">
            核销清单
          </text>

          {/* 医保中心 -> 3 */}
          <line
            x1="544"
            y1="219"
            x2="474"
            y2="219"
            stroke="#475569"
            strokeWidth="1.5"
            markerEnd="url(#se-arrow-slate)"
          />
          <text x="508" y="232" textAnchor="middle" fontSize="9" fontWeight="600" fill="#475569">
            报销回执
          </text>
        </g>
      )}

      {/* Step 4: Four Iron Rules Audit */}
      {step >= 4 && (
        <g>
          {/* Forbidden direct link from 患者 to D1 */}
          <path
            d="M 55 138 Q 55 217 162 217"
            fill="none"
            stroke="#f43f5e"
            strokeWidth="2.2"
            strokeDasharray="5 3"
            markerEnd="url(#se-arrow-rose)"
          />
          <SvgPill
            cx={82}
            cy={217}
            text="✕ 严禁直连存储!"
            width={98}
            bg="#fff1f2"
            border="#fda4af"
            color="#be123c"
          />
          {/* Pass badges */}
          <SvgPill
            cx={246}
            cy={56}
            text="✓ 父子图 I/O 平衡"
            width={106}
            bg="#ecfdf5"
            border="#6ee7b7"
            color="#047857"
          />
          <SvgPill
            cx={246}
            cy={254}
            text="✓ 全名词流 · 无黑洞/奇迹"
            width={136}
            bg="#ecfdf5"
            border="#6ee7b7"
            color="#047857"
          />
        </g>
      )}
    </svg>
  );

  const renderUseCaseSvg = () => (
    <svg
      viewBox="0 0 640 280"
      className="w-full h-auto select-none"
      role="img"
      aria-label="UML 用例图分步演练：医院住院管理系统办理入院"
    >
      <defs>
        <marker
          id="uc-open-indigo"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#4f46e5" strokeWidth="1.6" />
        </marker>
        <marker
          id="uc-open-rose"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#e11d48" strokeWidth="1.8" />
        </marker>
      </defs>

      {/* Step 1: System Boundary & Actors */}
      <rect
        x="140"
        y="16"
        width="360"
        height="248"
        rx="10"
        fill="#f8fafc"
        stroke={step === 1 ? '#4f46e5' : '#64748b'}
        strokeWidth={step === 1 ? 2.2 : 1.6}
      />
      <text
        x="320"
        y="35"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill={step === 1 ? '#4338ca' : '#1e293b'}
      >
        医院住院管理系统
      </text>

      <ActorIcon x={62} y={56} label="患 者" highlight={step === 1} />
      <ActorIcon x={62} y={178} label="住院部护士" highlight={step === 1} />
      <ActorIcon x={578} y={118} label="医保系统" highlight={step === 1} />

      {/* Step 2: Core Use Cases */}
      {step >= 2 && (
        <g>
          {/* Association lines */}
          <line x1="80" y1="80" x2="180" y2="114" stroke="#475569" strokeWidth="1.5" />
          <line x1="80" y1="92" x2="184" y2="210" stroke="#475569" strokeWidth="1.5" />
          <line x1="80" y1="196" x2="182" y2="126" stroke="#475569" strokeWidth="1.5" />
          <path
            d="M 560 138 Q 528 246 292 226"
            fill="none"
            stroke="#475569"
            strokeWidth="1.5"
          />

          {/* 办理入院 */}
          <ellipse
            cx="236"
            cy="118"
            rx="58"
            ry="24"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 2 ? 2.4 : 1.7}
          />
          <text x="236" y="122" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            办理入院
          </text>

          {/* 缴纳押金 */}
          <ellipse
            cx="236"
            cy="218"
            rx="56"
            ry="22"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 2 ? 2.4 : 1.7}
          />
          <text x="236" y="222" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            缴纳押金
          </text>
        </g>
      )}

      {/* Step 3: <<include>> */}
      {step >= 3 && (
        <g>
          {/* 核验身份 */}
          <ellipse
            cx="422"
            cy="70"
            rx="54"
            ry="21"
            fill={step === 3 ? '#eef2ff' : '#ffffff'}
            stroke="#4f46e5"
            strokeWidth={step === 3 ? 2.3 : 1.6}
          />
          <text x="422" y="74" textAnchor="middle" fontSize="11" fontWeight="700" fill="#312e81">
            核验身份
          </text>

          {/* 分配病房 */}
          <ellipse
            cx="422"
            cy="134"
            rx="54"
            ry="21"
            fill={step === 3 ? '#eef2ff' : '#ffffff'}
            stroke="#4f46e5"
            strokeWidth={step === 3 ? 2.3 : 1.6}
          />
          <text x="422" y="138" textAnchor="middle" fontSize="11" fontWeight="700" fill="#312e81">
            分配病房
          </text>

          {/* Dashed arrows from 基础用例 -> 子用例 */}
          <line
            x1="286"
            y1="104"
            x2="366"
            y2="75"
            stroke="#4f46e5"
            strokeWidth="1.8"
            strokeDasharray="5 3"
            markerEnd="url(#uc-open-indigo)"
          />
          <SvgPill
            cx={326}
            cy={76}
            text="«include»"
            width={62}
            bg="#eef2ff"
            border="#c7d2fe"
            color="#4338ca"
          />

          <line
            x1="294"
            y1="122"
            x2="366"
            y2="132"
            stroke="#4f46e5"
            strokeWidth="1.8"
            strokeDasharray="5 3"
            markerEnd="url(#uc-open-indigo)"
          />
          <SvgPill
            cx={330}
            cy={138}
            text="«include»"
            width={62}
            bg="#eef2ff"
            border="#c7d2fe"
            color="#4338ca"
          />
        </g>
      )}

      {/* Step 4: <<extend>> pointing BACK to base use case */}
      {step >= 4 && (
        <g>
          {/* 补办医疗卡 */}
          <ellipse
            cx="422"
            cy="210"
            rx="58"
            ry="22"
            fill="#fff1f2"
            stroke="#e11d48"
            strokeWidth="2.3"
          />
          <text x="422" y="214" textAnchor="middle" fontSize="11" fontWeight="700" fill="#9f1239">
            补办医疗卡
          </text>

          {/* Reverse dashed arrow: 补办医疗卡 ---> 办理入院 */}
          <line
            x1="378"
            y1="194"
            x2="282"
            y2="137"
            stroke="#e11d48"
            strokeWidth="2.2"
            strokeDasharray="5 3"
            markerEnd="url(#uc-open-rose)"
          />
          <SvgPill
            cx={346}
            cy={173}
            text="«extend» 反向指基!"
            width={108}
            bg="#fff1f2"
            border="#fda4af"
            color="#be123c"
          />
          <SvgPill
            cx={422}
            cy={246}
            text="扩展点：[无医疗卡]"
            width={116}
            bg="#fffbeb"
            border="#fcd34d"
            color="#b45309"
          />
        </g>
      )}
    </svg>
  );

  const renderSequenceSvg = () => (
    <svg
      viewBox="0 0 640 280"
      className="w-full h-auto select-none"
      role="img"
      aria-label="UML 顺序图分步演练：定制与下单支付流程"
    >
      <defs>
        <marker
          id="seq-sync"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f46e5" />
        </marker>
        <marker
          id="seq-sync-emerald"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
        </marker>
        <marker
          id="seq-ret"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#0f766e" strokeWidth="1.7" />
        </marker>
        <marker
          id="seq-ret-rose"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#e11d48" strokeWidth="1.7" />
        </marker>
      </defs>

      {/* Step 1: 4 Lifelines */}
      {[
        { x: 76, top: '«actor»', name: ':用 户', w: 86 },
        { x: 226, top: '«boundary»', name: ':下单页面', w: 106 },
        { x: 396, top: '«control»', name: ':订单控制器', w: 112 },
        { x: 560, top: '«entity»', name: ':账户实体', w: 104 },
      ].map((obj) => (
        <g key={obj.name}>
          <rect
            x={obj.x - obj.w / 2}
            y="12"
            width={obj.w}
            height="36"
            rx="6"
            fill={step === 1 ? '#eef2ff' : '#ffffff'}
            stroke={step === 1 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 1 ? 2 : 1.5}
          />
          <text x={obj.x} y="25" textAnchor="middle" fontSize="8.5" fill="#64748b">
            {obj.top}
          </text>
          <text
            x={obj.x}
            y="40"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            textDecoration="underline"
            fill="#0f172a"
          >
            {obj.name}
          </text>
          <line
            x1={obj.x}
            y1="48"
            x2={obj.x}
            y2="270"
            stroke={step === 1 ? '#6366f1' : '#94a3b8'}
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        </g>
      ))}

      {/* Step 2: Sync Calls & Activation Bars */}
      {step >= 2 && (
        <g>
          {/* Activation bars */}
          <rect x="70" y="64" width="12" height="192" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
          <rect x="220" y="70" width="12" height="184" rx="2" fill="#eef2ff" stroke="#4f46e5" strokeWidth="1.3" />
          <rect x="390" y="92" width="12" height="156" rx="2" fill="#eef2ff" stroke="#4f46e5" strokeWidth="1.3" />
          <rect x="554" y="114" width="12" height="90" rx="2" fill="#eef2ff" stroke="#4f46e5" strokeWidth="1.3" />

          {/* 1: 提交定制下单() */}
          <line x1="82" y1="74" x2="218" y2="74" stroke="#4f46e5" strokeWidth="2" markerEnd="url(#seq-sync)" />
          <text x="150" y="67" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">
            1: 提交定制下单()
          </text>

          {/* 2: createOrder() */}
          <line x1="232" y1="96" x2="388" y2="96" stroke="#4f46e5" strokeWidth="2" markerEnd="url(#seq-sync)" />
          <text x="310" y="89" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">
            2: createOrder(定制项)
          </text>

          {/* 3: checkBalance() */}
          <line x1="402" y1="118" x2="552" y2="118" stroke="#4f46e5" strokeWidth="2" markerEnd="url(#seq-sync)" />
          <text x="477" y="111" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">
            3: checkBalance()
          </text>
        </g>
      )}

      {/* Step 3: Dashed Return Message */}
      {step >= 3 && (
        <g>
          <line
            x1="554"
            y1="140"
            x2="404"
            y2="140"
            stroke="#0f766e"
            strokeWidth="1.9"
            strokeDasharray="5 3"
            markerEnd="url(#seq-ret)"
          />
          <SvgPill
            cx={478}
            cy={138}
            text="4: 返回余额结果"
            width={90}
            bg="#f0fdfa"
            border="#99f6e4"
            color="#0f766e"
          />
        </g>
      )}

      {/* Step 4: alt Combined Fragment */}
      {step >= 4 && (
        <g>
          <rect
            x="176"
            y="154"
            width="430"
            height="112"
            rx="6"
            fill="#fffbeb"
            fillOpacity="0.35"
            stroke="#d97706"
            strokeWidth="1.8"
          />
          {/* alt pentagon tag */}
          <polygon
            points="176,154 222,154 222,168 212,176 176,176"
            fill="#f59e0b"
            stroke="#d97706"
            strokeWidth="1"
          />
          <text x="196" y="169" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
            alt
          </text>

          {/* Upper branch: [余额充足] */}
          <text x="234" y="169" fontSize="9.5" fontWeight="700" fill="#047857">
            [余额充足]
          </text>
          <line
            x1="402"
            y1="184"
            x2="552"
            y2="184"
            stroke="#059669"
            strokeWidth="1.8"
            markerEnd="url(#seq-sync-emerald)"
          />
          <text x="477" y="178" textAnchor="middle" fontSize="9" fontWeight="600" fill="#047857">
            5a: deduct() 确认扣款
          </text>
          <line
            x1="390"
            y1="201"
            x2="234"
            y2="201"
            stroke="#0f766e"
            strokeWidth="1.7"
            strokeDasharray="5 3"
            markerEnd="url(#seq-ret)"
          />
          <text x="312" y="195" textAnchor="middle" fontSize="9" fontWeight="600" fill="#047857">
            6a: 支付成功 & 生成回执
          </text>

          {/* Dashed divider */}
          <line
            x1="176"
            y1="212"
            x2="606"
            y2="212"
            stroke="#d97706"
            strokeWidth="1.4"
            strokeDasharray="6 4"
          />

          {/* Lower branch: [余额不足] */}
          <text x="234" y="227" fontSize="9.5" fontWeight="700" fill="#be123c">
            [余额不足]
          </text>
          <line
            x1="390"
            y1="246"
            x2="234"
            y2="246"
            stroke="#e11d48"
            strokeWidth="1.8"
            strokeDasharray="5 3"
            markerEnd="url(#seq-ret-rose)"
          />
          <text x="312" y="240" textAnchor="middle" fontSize="9" fontWeight="600" fill="#be123c">
            6b: 提示余额不足并取消订单
          </text>
        </g>
      )}
    </svg>
  );

  const renderClassSvg = () => {
    const ClassBox: React.FC<{
      x: number;
      y: number;
      w: number;
      h: number;
      stereotype?: string;
      name: string;
      attr: string;
      method: string;
      highlight?: boolean;
    }> = ({ x, y, w, h, stereotype, name, attr, method, highlight }) => (
      <g>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx="4"
          fill={highlight ? '#eef2ff' : '#ffffff'}
          stroke={highlight ? '#4f46e5' : '#334155'}
          strokeWidth={highlight ? 2.1 : 1.5}
        />
        <line x1={x} y1={y + 26} x2={x + w} y2={y + 26} stroke="#cbd5e1" strokeWidth="1.2" />
        <line x1={x} y1={y + 50} x2={x + w} y2={y + 50} stroke="#cbd5e1" strokeWidth="1.2" />
        {stereotype ? (
          <>
            <text x={x + w / 2} y={y + 10} textAnchor="middle" fontSize="8" fill="#6366f1">
              {stereotype}
            </text>
            <text x={x + w / 2} y={y + 22} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
              {name}
            </text>
          </>
        ) : (
          <text x={x + w / 2} y={y + 17} textAnchor="middle" fontSize="10.8" fontWeight="700" fill="#0f172a">
            {name}
          </text>
        )}
        <text x={x + 6} y={y + 42} fontSize="8.8" fill="#475569">
          {attr}
        </text>
        <text x={x + 6} y={y + 66} fontSize="8.8" fill="#334155">
          {method}
        </text>
      </g>
    );

    return (
      <svg
        viewBox="0 0 640 280"
        className="w-full h-auto select-none"
        role="img"
        aria-label="UML 类图六大关系分步演练"
      >
        <defs>
          {/* Hollow triangle for Generalization / Realization */}
          <marker
            id="cls-hollow-tri"
            viewBox="0 0 12 12"
            refX="11"
            refY="6"
            markerWidth="9"
            markerHeight="9"
            orient="auto"
          >
            <polygon points="1,1 11,6 1,11" fill="#ffffff" stroke="#4f46e5" strokeWidth="1.5" />
          </marker>
          {/* Hollow diamond (Aggregation) at start */}
          <marker
            id="cls-hollow-dia"
            viewBox="0 0 14 10"
            refX="1"
            refY="5"
            markerWidth="11"
            markerHeight="8"
            orient="auto"
          >
            <polygon points="1,5 7,1 13,5 7,9" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
          </marker>
          {/* Filled diamond (Composition) at start */}
          <marker
            id="cls-solid-dia"
            viewBox="0 0 14 10"
            refX="1"
            refY="5"
            markerWidth="11"
            markerHeight="8"
            orient="auto"
          >
            <polygon points="1,5 7,1 13,5 7,9" fill="#e11d48" stroke="#e11d48" strokeWidth="1.2" />
          </marker>
          {/* Open arrow (Dependency) */}
          <marker
            id="cls-dep-arrow"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#059669" strokeWidth="1.7" />
          </marker>
        </defs>

        {/* Step 1: 7 Three-compartment Class Boxes */}
        <ClassBox
          x={14}
          y={14}
          w={120}
          h={76}
          name="医务人员"
          attr="- staffId: String"
          method="+ signIn(): void"
          highlight={step === 1}
        />
        <ClassBox
          x={168}
          y={14}
          w={124}
          h={76}
          stereotype="«interface»"
          name="诊疗规范"
          attr="# code: String"
          method="+ diagnose(): void"
          highlight={step === 1}
        />
        <ClassBox
          x={328}
          y={14}
          w={124}
          h={76}
          name="科 室"
          attr="- deptName: String"
          method="+ addDoctor()"
          highlight={step === 1}
        />
        <ClassBox
          x={504}
          y={14}
          w={120}
          h={76}
          name="打印工具"
          attr="- format: String"
          method="+ printPDF()"
          highlight={step === 1}
        />

        <ClassBox
          x={146}
          y={184}
          w={130}
          h={78}
          name="住院医生"
          attr="- title: String"
          method="+ writeOrder()"
          highlight={step === 1}
        />
        <ClassBox
          x={338}
          y={184}
          w={124}
          h={78}
          name="住院病历"
          attr="- recordNo: String"
          method="+ archive()"
          highlight={step === 1}
        />
        <ClassBox
          x={514}
          y={184}
          w={114}
          h={78}
          name="病程记录"
          attr="- dayIndex: int"
          method="+ appendNote()"
          highlight={step === 1}
        />

        {/* Step 2: Generalization & Realization */}
        {step >= 2 && (
          <g>
            {/* Generalization: 住院医生 -> 医务人员 */}
            <line
              x1="176"
              y1="184"
              x2="82"
              y2="92"
              stroke="#4f46e5"
              strokeWidth={step === 2 ? 2.2 : 1.7}
              markerEnd="url(#cls-hollow-tri)"
            />
            <SvgPill
              cx={112}
              cy={138}
              text="泛化(实线△)"
              width={74}
              bg="#eef2ff"
              border="#c7d2fe"
              color="#4338ca"
            />

            {/* Realization: 住院医生 --> 诊疗规范 */}
            <line
              x1="224"
              y1="184"
              x2="230"
              y2="92"
              stroke="#4f46e5"
              strokeWidth={step === 2 ? 2.2 : 1.7}
              strokeDasharray="5 3"
              markerEnd="url(#cls-hollow-tri)"
            />
            <SvgPill
              cx={227}
              cy={138}
              text="实现(虚线△)"
              width={74}
              bg="#eef2ff"
              border="#c7d2fe"
              color="#4338ca"
            />
          </g>
        )}

        {/* Step 3: Aggregation (hollow ◇) & Composition (solid ◆) */}
        {step >= 3 && (
          <g>
            {/* Aggregation: 科室 ◇─── 住院医生 */}
            <line
              x1="372"
              y1="91"
              x2="258"
              y2="184"
              stroke="#d97706"
              strokeWidth={step === 3 ? 2.3 : 1.8}
              markerStart="url(#cls-hollow-dia)"
            />
            <SvgPill
              cx={326}
              cy={136}
              text="聚合 ◇(可分离)"
              width={86}
              bg="#fffbeb"
              border="#fcd34d"
              color="#b45309"
            />

            {/* Composition: 住院病历 ◆─── 病程记录 */}
            <line
              x1="463"
              y1="224"
              x2="514"
              y2="224"
              stroke="#e11d48"
              strokeWidth={step === 3 ? 2.5 : 2}
              markerStart="url(#cls-solid-dia)"
            />
            <SvgPill
              cx={488}
              cy={170}
              text="组合 ◆(共存亡)"
              width={88}
              bg="#fff1f2"
              border="#fda4af"
              color="#be123c"
            />
          </g>
        )}

        {/* Step 4: Association 1..* & Dependency dashed arrow */}
        {step >= 4 && (
          <g>
            {/* Association: 住院医生 1 ─── 1..* 住院病历 */}
            <line x1="276" y1="224" x2="338" y2="224" stroke="#059669" strokeWidth="2.2" />
            <text x="284" y="218" fontSize="9.5" fontWeight="700" fill="#047857">
              1
            </text>
            <text x="315" y="218" fontSize="9.5" fontWeight="700" fill="#047857">
              1..*
            </text>
            <SvgPill
              cx={307}
              cy={246}
              text="关联(管理)"
              width={64}
              bg="#ecfdf5"
              border="#6ee7b7"
              color="#047857"
            />

            {/* Dependency: 住院病历 - - -> 打印工具 */}
            <line
              x1="436"
              y1="184"
              x2="548"
              y2="92"
              stroke="#059669"
              strokeWidth="2"
              strokeDasharray="5 3"
              markerEnd="url(#cls-dep-arrow)"
            />
            <SvgPill
              cx={498}
              cy={136}
              text="依赖(虚线箭头)"
              width={86}
              bg="#ecfdf5"
              border="#6ee7b7"
              color="#047857"
            />
          </g>
        )}
      </svg>
    );
  };

  const renderStateSvg = () => (
    <svg
      viewBox="0 0 640 280"
      className="w-full h-auto select-none"
      role="img"
      aria-label="UML 状态图分步演练：订单与住院单生命周期"
    >
      <defs>
        <marker
          id="st-arrow"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#4f46e5" />
        </marker>
        <marker
          id="st-arrow-rose"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#e11d48" />
        </marker>
        <marker
          id="st-arrow-emerald"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#059669" />
        </marker>
      </defs>

      {/* Step 1: Solid black initial pseudostate */}
      <g>
        <circle
          cx="38"
          cy="132"
          r={step === 1 ? 10 : 8.5}
          fill="#0f172a"
          stroke={step === 1 ? '#6366f1' : 'none'}
          strokeWidth={step === 1 ? 3 : 0}
        />
        <text x="38" y="158" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#334155">
          初态 ●
        </text>
        <line
          x1="48"
          y1="132"
          x2="96"
          y2="132"
          stroke="#4f46e5"
          strokeWidth="2"
          markerEnd="url(#st-arrow)"
        />
        {step === 1 && (
          <SvgPill
            cx={160}
            cy={132}
            text="指向首个稳定状态 →"
            width={118}
            bg="#eef2ff"
            border="#c7d2fe"
            color="#4338ca"
          />
        )}
      </g>

      {/* Step 2: Rounded-rect States */}
      {step >= 2 && (
        <g>
          {/* 待支付 */}
          <rect
            x="98"
            y="106"
            width="98"
            height="52"
            rx="14"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 2 ? 2.2 : 1.7}
          />
          <line x1="98" y1="132" x2="196" y2="132" stroke="#e2e8f0" strokeWidth="1" />
          <text x="147" y="124" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            待支付
          </text>
          <text x="147" y="148" textAnchor="middle" fontSize="8.8" fill="#64748b">
            do / 倒计时 30分
          </text>

          {/* 已支付/住院中 */}
          <rect
            x="278"
            y="34"
            width="124"
            height="52"
            rx="14"
            fill={step === 2 ? '#eef2ff' : '#ffffff'}
            stroke={step === 2 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 2 ? 2.2 : 1.7}
          />
          <line x1="278" y1="60" x2="402" y2="60" stroke="#e2e8f0" strokeWidth="1" />
          <text x="340" y="52" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            已支付 / 住院中
          </text>
          <text x="340" y="76" textAnchor="middle" fontSize="8.8" fill="#64748b">
            entry / 锁定床位
          </text>

          {/* 已取消 */}
          <rect
            x="278"
            y="206"
            width="116"
            height="50"
            rx="14"
            fill={step === 2 ? '#fff1f2' : '#ffffff'}
            stroke={step === 2 ? '#e11d48' : '#334155'}
            strokeWidth={step === 2 ? 2.2 : 1.7}
          />
          <line x1="278" y1="231" x2="394" y2="231" stroke="#e2e8f0" strokeWidth="1" />
          <text x="336" y="223" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            已取消
          </text>
          <text x="336" y="246" textAnchor="middle" fontSize="8.8" fill="#64748b">
            entry / 释放资源
          </text>

          {/* 已完成 */}
          <rect
            x="466"
            y="106"
            width="102"
            height="52"
            rx="14"
            fill={step === 2 ? '#ecfdf5' : '#ffffff'}
            stroke={step === 2 ? '#059669' : '#334155'}
            strokeWidth={step === 2 ? 2.2 : 1.7}
          />
          <line x1="466" y1="132" x2="568" y2="132" stroke="#e2e8f0" strokeWidth="1" />
          <text x="517" y="124" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
            已完成
          </text>
          <text x="517" y="148" textAnchor="middle" fontSize="8.8" fill="#64748b">
            entry / 归档病历
          </text>
        </g>
      )}

      {/* Step 3: Transitions strictly labeled Event[Guard]/Action */}
      {step >= 3 && (
        <g>
          {/* 待支付 -> 已支付 */}
          <path
            d="M 164 106 Q 198 62 276 60"
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2"
            markerEnd="url(#st-arrow)"
          />
          <SvgPill
            cx={196}
            cy={60}
            text="支付[余额足]/扣款"
            width={106}
            bg="#eef2ff"
            border="#c7d2fe"
            color="#4338ca"
          />

          {/* 待支付 -> 已取消 */}
          <path
            d="M 164 158 Q 196 226 276 230"
            fill="none"
            stroke="#e11d48"
            strokeWidth="2"
            markerEnd="url(#st-arrow-rose)"
          />
          <SvgPill
            cx={182}
            cy={226}
            text="超时[t>30分]/释床"
            width={108}
            bg="#fff1f2"
            border="#fda4af"
            color="#be123c"
          />

          {/* 已支付 -> 已取消 */}
          <line
            x1="340"
            y1="86"
            x2="340"
            y2="204"
            stroke="#e11d48"
            strokeWidth="1.9"
            markerEnd="url(#st-arrow-rose)"
          />
          <SvgPill
            cx={340}
            cy={146}
            text="申请退单[未入院]/退款"
            width={126}
            bg="#fffbeb"
            border="#fcd34d"
            color="#b45309"
          />

          {/* 已支付 -> 已完成 */}
          <path
            d="M 402 60 Q 476 62 504 104"
            fill="none"
            stroke="#059669"
            strokeWidth="2"
            markerEnd="url(#st-arrow-emerald)"
          />
          <SvgPill
            cx={486}
            cy={62}
            text="出院[已结清]/结算"
            width={110}
            bg="#ecfdf5"
            border="#6ee7b7"
            color="#047857"
          />
        </g>
      )}

      {/* Step 4: Bullseye Final Pseudostate */}
      {step >= 4 && (
        <g>
          {/* Bullseye */}
          <circle cx="604" cy="212" r="13" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="604" cy="212" r="7.5" fill="#0f172a" />
          <text x="604" y="242" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
            牛眼终态 ◉
          </text>

          {/* 已完成 -> 终态 */}
          <path
            d="M 556 158 Q 586 178 596 198"
            fill="none"
            stroke="#059669"
            strokeWidth="2"
            markerEnd="url(#st-arrow-emerald)"
          />

          {/* 已取消 -> 终态 */}
          <path
            d="M 394 231 Q 498 232 589 216"
            fill="none"
            stroke="#e11d48"
            strokeWidth="2"
            markerEnd="url(#st-arrow-rose)"
          />

          <SvgPill
            cx={496}
            cy={256}
            text="✓ 终态可多入边 · 严禁出边"
            width={142}
            bg="#ecfdf5"
            border="#6ee7b7"
            color="#047857"
          />
        </g>
      )}
    </svg>
  );

  const renderCfgSvg = () => {
    const nodes: { id: number; x: number; y: number; sub: string; isPred: boolean }[] = [
      { id: 1, x: 240, y: 140, sub: 'A>1?', isPred: true },
      { id: 2, x: 316, y: 68, sub: 'B==0?', isPred: true },
      { id: 3, x: 396, y: 36, sub: 'X=X/A', isPred: false },
      { id: 4, x: 396, y: 140, sub: 'A==2?', isPred: true },
      { id: 5, x: 478, y: 214, sub: 'X>1?', isPred: true },
      { id: 6, x: 526, y: 102, sub: 'X=X+1', isPred: false },
      { id: 7, x: 604, y: 150, sub: '结束', isPred: false },
    ];

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const activePath = CFG_PATHS.find((p) => p.id === selectedCfgPath) ?? CFG_PATHS[0];

    const edges: {
      from: number;
      to: number;
      label?: string;
      lx: number;
      ly: number;
    }[] = [
      { from: 1, to: 2, label: 'T', lx: 270, ly: 96 },
      { from: 1, to: 4, label: 'F', lx: 318, ly: 132 },
      { from: 2, to: 3, label: 'T', lx: 348, ly: 43 },
      { from: 2, to: 4, label: 'F', lx: 348, ly: 108 },
      { from: 3, to: 4, lx: 406, ly: 88 },
      { from: 4, to: 6, label: 'T', lx: 454, ly: 112 },
      { from: 4, to: 5, label: 'F', lx: 428, ly: 184 },
      { from: 5, to: 6, label: 'T', lx: 492, ly: 154 },
      { from: 5, to: 7, label: 'F', lx: 552, ly: 194 },
      { from: 6, to: 7, lx: 572, ly: 118 },
    ];

    const isEdgeHighlighted = (u: number, v: number) =>
      step === 4 && activePath.edges.some(([a, b]) => a === u && b === v);

    const isNodeHighlighted = (id: number) =>
      step === 4 && activePath.nodes.includes(id);

    const shortenedLine = (fromId: number, toId: number) => {
      const a = nodeMap.get(fromId)!;
      const b = nodeMap.get(toId)!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const rStart = 17;
      const rEnd = 20;
      return {
        x1: a.x + (dx / dist) * rStart,
        y1: a.y + (dy / dist) * rStart,
        x2: b.x - (dx / dist) * rEnd,
        y2: b.y - (dy / dist) * rEnd,
      };
    };

    return (
      <svg
        viewBox="0 0 640 280"
        className="w-full h-auto select-none"
        role="img"
        aria-label="白盒测试控制流图 CFG 分步演练"
      >
        <defs>
          <marker
            id="cfg-arrow"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#64748b" />
          </marker>
          <marker
            id="cfg-arrow-hi"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto"
          >
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#e11d48" />
          </marker>
        </defs>

        {/* Left Pseudocode Panel */}
        <rect
          x="10"
          y="16"
          width="184"
          height="248"
          rx="10"
          fill="#f8fafc"
          stroke={step === 1 ? '#4f46e5' : '#cbd5e1'}
          strokeWidth={step === 1 ? 2 : 1.4}
        />
        <text x="22" y="36" fontSize="10.5" fontWeight="700" fill="#1e293b">
          待测伪代码（含复合条件）
        </text>
        <line x1="20" y1="44" x2="184" y2="44" stroke="#e2e8f0" strokeWidth="1" />

        {/* Code lines with atomic node badges */}
        <g fontFamily="ui-monospace, Consolas, monospace" fontSize="9.5">
          <rect
            x="18"
            y="52"
            width="168"
            height="34"
            rx="5"
            fill={step === 1 ? '#eef2ff' : '#ffffff'}
            stroke="#e2e8f0"
          />
          <text x="24" y="66" fontWeight="700" fill="#4338ca">
            if (A&gt;1 &amp;&amp; B==0)
          </text>
          <text x="24" y="80" fontSize="8.5" fill="#d97706" fontWeight="600">
            → 拆为节点 ①A&gt;1 与 ②B==0
          </text>

          <text x="24" y="106" fill="#334155">
            ③  X = X / A;
          </text>

          <rect
            x="18"
            y="118"
            width="168"
            height="34"
            rx="5"
            fill={step === 1 ? '#eef2ff' : '#ffffff'}
            stroke="#e2e8f0"
          />
          <text x="24" y="132" fontWeight="700" fill="#4338ca">
            if (A==2 || X&gt;1)
          </text>
          <text x="24" y="146" fontSize="8.5" fill="#d97706" fontWeight="600">
            → 拆为节点 ④A==2 与 ⑤X&gt;1
          </text>

          <text x="24" y="172" fill="#334155">
            ⑥  X = X + 1;
          </text>
          <text x="24" y="192" fill="#64748b">
            ⑦  return X;
          </text>
        </g>

        {/* Step 3 V(G) Formula Summary Box inside left card */}
        {step >= 3 && (
          <g>
            <rect
              x="18"
              y="204"
              width="168"
              height="52"
              rx="6"
              fill="#ecfdf5"
              stroke="#6ee7b7"
              strokeWidth="1.3"
            />
            <text x="26" y="219" fontSize="9.2" fontWeight="700" fill="#047857">
              三公式验算：V(G) = 5
            </text>
            <text x="26" y="234" fontSize="8.5" fill="#065f46">
              E-N+2 = 10-7+2 = 5
            </text>
            <text x="26" y="248" fontSize="8.5" fill="#065f46">
              P+1 = 4+1 = 5 ｜ R = 5
            </text>
          </g>
        )}

        {/* Step 3: Planar Regions R1..R5 */}
        {step >= 3 && (
          <g>
            <text x="314" y="117" textAnchor="middle" fontSize="11" fontWeight="700" fill="#10b981" opacity="0.85">
              R1
            </text>
            <text x="366" y="84" textAnchor="middle" fontSize="11" fontWeight="700" fill="#10b981" opacity="0.85">
              R2
            </text>
            <text x="462" y="156" textAnchor="middle" fontSize="11" fontWeight="700" fill="#10b981" opacity="0.85">
              R3
            </text>
            <text x="536" y="156" textAnchor="middle" fontSize="11" fontWeight="700" fill="#10b981" opacity="0.85">
              R4
            </text>
            <SvgPill
              cx={576}
              cy={42}
              text="外部区域 R5"
              width={78}
              bg="#ecfdf5"
              border="#6ee7b7"
              color="#047857"
            />
          </g>
        )}

        {/* Step 2+: Directed Edges */}
        {step >= 2 && (
          <g>
            {edges.map((e) => {
              const pts = shortenedLine(e.from, e.to);
              const hi = isEdgeHighlighted(e.from, e.to);
              return (
                <g key={`${e.from}-${e.to}`}>
                  <line
                    x1={pts.x1}
                    y1={pts.y1}
                    x2={pts.x2}
                    y2={pts.y2}
                    stroke={hi ? '#e11d48' : step === 2 ? '#4f46e5' : '#64748b'}
                    strokeWidth={hi ? 2.8 : step === 2 ? 1.9 : 1.5}
                    markerEnd={hi ? 'url(#cfg-arrow-hi)' : 'url(#cfg-arrow)'}
                  />
                  {e.label && (
                    <text
                      x={e.lx}
                      y={e.ly}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill={hi ? '#be123c' : e.label === 'T' ? '#059669' : '#d97706'}
                    >
                      {e.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Step 1+: Nodes 1..7 */}
        {nodes.map((n) => {
          const hi = isNodeHighlighted(n.id);
          return (
            <g key={n.id}>
              <circle
                cx={n.x}
                cy={n.y}
                r="16"
                fill={
                  hi
                    ? '#fff1f2'
                    : n.isPred
                    ? step === 1 || step === 3
                      ? '#eef2ff'
                      : '#ffffff'
                    : '#f8fafc'
                }
                stroke={hi ? '#e11d48' : n.isPred ? '#4f46e5' : '#475569'}
                strokeWidth={hi ? 2.6 : n.isPred ? 2 : 1.6}
              />
              <text
                x={n.x}
                y={n.y + 4}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={hi ? '#be123c' : n.isPred ? '#312e81' : '#0f172a'}
              >
                {n.id}
              </text>
              <text
                x={n.x}
                y={n.id === 3 ? n.y - 20 : n.id === 5 ? n.y + 28 : n.y + 27}
                textAnchor="middle"
                fontSize="8.8"
                fontWeight="600"
                fill="#475569"
              >
                {n.sub}
              </text>
            </g>
          );
        })}

        {/* Legend at bottom-right */}
        <g>
          <circle cx="234" cy="260" r="5" fill="#eef2ff" stroke="#4f46e5" strokeWidth="1.5" />
          <text x="244" y="263" fontSize="9" fill="#475569">
            判定节点 P=4 (①②④⑤)
          </text>
          <circle cx="378" cy="260" r="5" fill="#f8fafc" stroke="#475569" strokeWidth="1.5" />
          <text x="388" y="263" fontSize="9" fill="#475569">
            顺序/汇合节点 (③⑥⑦)
          </text>
        </g>
      </svg>
    );
  };

  const renderActiveSvg = () => {
    switch (activeKey) {
      case 'dfd':
        return renderDfdSvg();
      case 'usecase':
        return renderUseCaseSvg();
      case 'sequence':
        return renderSequenceSvg();
      case 'class':
        return renderClassSvg();
      case 'state':
        return renderStateSvg();
      case 'cfg':
        return renderCfgSvg();
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 bg-gradient-to-r from-indigo-50/85 via-white to-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              软件工程 · 六大必考画图题分步手把手演练工坊
            </h3>
            <p className="text-xs text-slate-500">
              场景：{diagram.scenario} — {diagram.subtitle}
            </p>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setAutoPlaying(false);
              setStep((s) => Math.max(1, s - 1));
            }}
            disabled={step <= 1}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            上一步
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoPlaying(false);
              setStep((s) => Math.min(4, s + 1));
            }}
            disabled={step >= 4}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            下一步
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleAuto}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              autoPlaying
                ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            {autoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlaying ? '暂停演示' : '自动演示'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置
          </button>
        </div>
      </div>

      {/* 6-Diagram Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 bg-slate-50 border-b border-slate-200/80">
        {DIAGRAMS.map((d, idx) => {
          const isActive = d.key === activeKey;
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => handleSelectDiagram(d.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer border ${
                isActive
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {idx + 1}
              </span>
              {d.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Step Pills (Step 1..4) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-white border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-1.5">
          {diagram.steps.map((s) => {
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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer border ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-300 ring-1 ring-indigo-200'
                    : passed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center font-bold ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : passed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {s.step}
                </span>
                Step {s.step} · {s.shortLabel}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-slate-500">
          进度：第 <strong className="text-indigo-600">{step}</strong> / 4 步
        </span>
      </div>

      {/* Responsive SVG Canvas */}
      <div className="p-3 sm:p-4 bg-white">
        <div className="w-full rounded-xl border border-slate-200/80 bg-slate-50/40 p-2 sm:p-3">
          {renderActiveSvg()}
        </div>

        {/* Interactive 5-Basic-Path Picker for CFG Step 4 */}
        {activeKey === 'cfg' && step === 4 && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
              <span className="text-xs font-bold text-rose-800">
                点击下方 5 条线性独立基本路径，在控制流图中实时高亮轨迹：
              </span>
              <span className="text-[11px] text-rose-600 font-medium">
                条数 = V(G) = 5（每条均引入新边）
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CFG_PATHS.map((p) => {
                const active = p.id === selectedCfgPath;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedCfgPath(p.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-white text-slate-700 border-rose-200 hover:bg-rose-50'
                    }`}
                  >
                    <span>{p.label}</span>
                    <span
                      className={`ml-1.5 text-[10px] ${
                        active ? 'text-rose-100' : 'text-slate-400'
                      }`}
                    >
                      ({p.newEdgeNote})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Structured Bottom Card: 本步怎么画 + 考场防丢分铁律 */}
        <div className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Step {currentStepInfo.step}
              </span>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                {currentStepInfo.title}
              </h4>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* 本步怎么画 */}
            <div className="rounded-lg border border-indigo-100 bg-white p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 mb-1">
                <PenTool className="w-3.5 h-3.5" />
                本步怎么画
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                {currentStepInfo.howToDraw}
              </p>
            </div>

            {/* 考场防丢分铁律 */}
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 mb-1">
                {step === 4 ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                )}
                考场防丢分铁律
              </div>
              <p className="text-xs leading-relaxed text-amber-950/90">
                {currentStepInfo.examRule}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
