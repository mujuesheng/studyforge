import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Pause,
  PenTool,
  Play,
  PlayCircle,
  RotateCcw,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import { SE_TEACHER_EXAM_PLAYBOOK, SE_TEACHER_SLIDE_EXAMPLES } from '../data/seTeacherExamples';
import { assetUrl } from '../utils/assetUrl';
import { renderInlineRichText } from '../utils/readableText';

const SE_TOPIC_VIDEO_MAP: Record<SeTopicKey, { label: string; bilibiliQuery: string; douyinQuery: string }> = {
  dfd: {
    label: 'DFD 数据流图分层画法与父子图平衡',
    bilibiliQuery: '软件工程 数据流图 DFD 分层画法 父子图平衡 例题精讲',
    douyinQuery: '软件工程 DFD数据流图 怎么画 例题',
  },
  usecase: {
    label: 'UML 用例图（include vs extend 箭头方向）',
    bilibiliQuery: '软件工程 UML用例图 include extend 箭头方向 画法例题',
    douyinQuery: '软件工程 UML用例图 include extend 区别',
  },
  sequence: {
    label: 'UML 顺序图（边界控制实体类与激活条规范）',
    bilibiliQuery: '软件工程 UML顺序图 时序图 边界控制实体类 激活条 画法例题',
    douyinQuery: '软件工程 UML顺序图 激活条 怎么画',
  },
  class: {
    label: 'UML 类图（六大关系与数据库映射）',
    bilibiliQuery: '软件工程 UML类图 六大关系 聚合组合 继承实现 画法例题',
    douyinQuery: '软件工程 UML类图 组合 聚合 依赖 区别',
  },
  state: {
    label: 'UML 状态图（复合状态与转移三要素）',
    bilibiliQuery: '软件工程 UML状态图 复合状态 监护条件 画法例题',
    douyinQuery: '软件工程 UML状态图 怎么画 例题',
  },
  activity: {
    label: 'UML 活动图（泳道与并行分叉汇合）',
    bilibiliQuery: '软件工程 UML活动图 泳道 并行分叉汇合 画法例题',
    douyinQuery: '软件工程 UML活动图 泳道 分叉汇合',
  },
  blackbox: {
    label: '黑盒测试（等价类划分与边界值分析）',
    bilibiliQuery: '软件工程 黑盒测试 等价类划分 边界值分析 测试用例表 例题',
    douyinQuery: '软件工程 黑盒测试 等价类 边界值 例题',
  },
  whitebox: {
    label: '白盒测试（复合条件拆点、CFG 控制流图与基本路径）',
    bilibiliQuery: '软件工程 白盒测试 控制流图 环形复杂度 基本路径测试 例题精讲',
    douyinQuery: '软件工程 白盒测试 控制流图 环形复杂度 基本路径',
  },
  design: {
    label: '变换型/事务型 DFD→SC 图、高内聚低耦合与设计模式',
    bilibiliQuery: '软件工程 变换型 事务型 DFD转SC图 高内聚低耦合 设计模式 精讲',
    douyinQuery: '软件工程 变换型 事务型 SC图 策略模式 观察者模式',
  },
};

export type SeTopicKey =
  | 'dfd'
  | 'usecase'
  | 'sequence'
  | 'class'
  | 'state'
  | 'activity'
  | 'blackbox'
  | 'whitebox'
  | 'design';

export interface SeTopicMeta {
  key: SeTopicKey;
  indexLabel: string;
  shortTitle: string;
  fullTitle: string;
  pptRef: string;
  problemTitle: string;
  problemStem: string;
  analysisBreakdown: { clause: string; mapping: string }[];
  steps: { title: string; detail: string; keyRule: string }[];
  pitfalls: string[];
}

export const SE_NINE_TOPICS: SeTopicMeta[] = [
  {
    key: 'dfd',
    indexLabel: '专题一',
    shortTitle: 'DFD 数据流图',
    fullTitle: '专题一 · DFD 数据流图（含父子图平衡与数据字典）',
    pptRef: 'SE10补充 P1–P17',
    problemTitle: '经典真题 · 高校教材购销与医院住院管理系统（0层→1层分解）',
    problemStem:
      '学生持购书单向教材购销系统申请购书。系统先审查购书单有效性（核对学生名册与书库库存）：若无效则返回无效书单；若有效则开具领书单，并更新库存记录与账目；学生凭领书单到书库领书，书库保管员定期根据缺书记录生成采购单交采购部门采购。请按 0 层顶层图 → 1 层细化图画出数据流图，并检查父子图平衡。',
    analysisBreakdown: [
      { clause: '学生、书库保管员、采购部门', mapping: '系统边界外的角色 → 外部实体（矩形框）' },
      { clause: '审查有效性、开具领书单、更新库存、生成采购单', mapping: '对数据做变换的动词短语 → 加工（编号 + 圆角矩形）' },
      { clause: '购书单、无效书单、领书单、缺书记录、采购单', mapping: '流动的单据名词 → 数据流（实线箭头，严禁写动词）' },
      { clause: '学生名册、库存表、缺书记录表', mapping: '持久化静态表 → 数据存储（双横线/开口矩形）' },
    ],
    steps: [
      {
        title: '定顶层边界（外部实体）',
        detail: '先找系统边界外的源点与终点：左侧放「学生」，右侧放「书库保管员 / 采购部门」，用直角矩形框表示。',
        keyRule: '外部实体只能连接「加工」，严禁外部实体之间或外部实体与数据库直连！',
      },
      {
        title: '画核心加工（编号 + 动宾短语）',
        detail: '按业务流向依次画出 1.1 审查购书单、1.2 开具领书单与记账、1.3 生成缺书采购单（圆角矩形，顶栏写编号）。',
        keyRule: '每个加工必须既有输入又有输出（杜绝“黑洞”和“奇迹”），DFD 里绝对不画菱形判断框！',
      },
      {
        title: '补数据存储（持久化文件/表）',
        detail: '引入 D1 库存表、D2 缺书记录表（双横线/开口框），供加工读取核验与写回更新。',
        keyRule: '读数据：箭头从存储指向加工；写数据：箭头从加工指向存储；严禁两个数据存储直连。',
      },
      {
        title: '连数据流并核对父子图平衡',
        detail: '用带名词标签的箭头连接全部路径；条件分支表现为不同名字的输出流（有效购书单 / 无效书单），核对边界输入输出与顶层图一致。',
        keyRule: '父子图平衡铁律：子图进出边界的数据流名称与方向必须和父图对应加工完全一致！',
      },
    ],
    pitfalls: [
      '红线 1（黑洞/奇迹）：任何加工只有输入无输出（黑洞）或只有输出无输入（奇迹）必扣分。',
      '红线 2（绕过加工直连）：外部实体↔外部实体、外部实体↔数据存储、数据存储↔数据存储全部违法！',
      '红线 3（画成流程图）：DFD 没有开始/结束圆点，没有菱形判断框，数据流名必须是名词。',
    ],
  },
  {
    key: 'usecase',
    indexLabel: '专题二',
    shortTitle: 'UML 用例图',
    fullTitle: '专题二 · UML 用例图（包含/扩展/泛化箭头方向铁律）',
    pptRef: 'SE5 P34–P52',
    problemTitle: '实验一真题 · 医院住院管理系统（办理入院核心用例）',
    problemStem:
      '患者持住院单到医院住院部办理入院，由住院部护士在系统中操作「办理入院手续」。每次办理入院必须核验患者身份并分配空闲病房，同时对接外部「医保系统」完成押金与医保登记；若患者首次来院尚无医疗卡，则需按条件触发「补办医疗卡」建立个人档案。请画出该场景的 UML 用例图。',
    analysisBreakdown: [
      { clause: '住院部护士（主动触发）、医保系统（被动协作）', mapping: '系统边界外的执行者（火柴人，主动放左、被动外部系统放右）' },
      { clause: '办理入院手续、核验身份、分配病房、补办医疗卡', mapping: '系统内提供的业务功能 → 用例（椭圆，动宾短语）' },
      { clause: '“每次办理入院必须核验身份并分配病房”', mapping: '必经公共子步骤 → <<include>> 包含（主用例 ⇢ 子用例）' },
      { clause: '“若无医疗卡则按条件触发补办医疗卡”', mapping: '可选/异常补丁 → <<extend>> 扩展（补丁用例 ⇢ 反向指回主用例！）' },
    ],
    steps: [
      {
        title: '划系统边界框 + 摆两侧执行者',
        detail: '画大矩形框顶部写《医院住院管理系统》；左侧画主动执行者「住院部护士」，右侧画被动外部系统「医保系统」。',
        keyRule: '执行者必须画在系统边界框外部，代表一类角色而非具体某个人名。',
      },
      {
        title: '填核心基础用例（动宾短语椭圆）',
        detail: '在系统框内画出核心用例「办理入院手续」，并用实线关联连接左边的护士和右边的医保系统。',
        keyRule: '用例名必须是动宾短语（如“办理入院”），不能写成纯名词或界面按钮。',
      },
      {
        title: '画 «include» 包含关系（主 → 子）',
        detail: '从「办理入院手续」拉虚线开放箭头指向「核验身份」和「分配病房」，线上标 «include»。',
        keyRule: '口诀：主调指被调，必经之路——每次执行主用例都必然执行被包含用例。',
      },
      {
        title: '画 «extend» 扩展关系（反向指回主用例！）',
        detail: '画「补办医疗卡」，从「补办医疗卡」拉虚线开放箭头**反向指向**「办理入院手续」，标 «extend» 与扩展点 [无医疗卡]。',
        keyRule: '期末头号扣分点：«extend» 箭头由扩展补丁反向指向基础用例，千万别画反！',
      },
    ],
    pitfalls: [
      '«extend» 箭头画反（90% 丢分点）：一定是「扩展用例 --«extend»--> 基用例」，并注明扩展点 [条件]。',
      '把系统内部子步骤写成执行者，或者把执行者画进系统边界矩形框里面。',
      '在用例图里画先后时间箭头：用例图不表达时间顺序（时序交给顺序图/活动图）。',
    ],
  },
  {
    key: 'sequence',
    indexLabel: '专题三',
    shortTitle: 'UML 顺序图',
    fullTitle: '专题三 · UML 顺序图（严格对齐老师 PPT：相邻消息头尾同起点）',
    pptRef: 'SE6 P7–P14, P36–P47 & SE10 P7–P18',
    problemTitle: '课件核心例题 · 用户登录与验证（SE6 P12 / P40 / SE10 P13 规范对照）',
    problemStem:
      '用户在登录界面（«boundary» LoginUI）输入账号与密码发起登录请求。LoginUI 将登录请求 login(account, password) 发给控制类（«controller» LoginManager）；LoginManager 调用实体类（«entity» UserLibrary）的 verifyUserValidity(account, password) 校验身份，UserLibrary 执行自调用 isUserValid() 核对数据库并返回验证结果 VerificationResult；若验证通过（[有效]）则 LoginManager 返回成功结果，LoginUI 跳转到主界面（«boundary» MonitoringUI）；若验证失败（[无效]）则返回失败结果，LoginUI 自调用 showError() 提示错误。请按老师 PPT 规范绘制顺序图。',
    analysisBreakdown: [
      { clause: '横向站位（SE6 P46 黄金顺序）', mapping: '执行者 User → «boundary» LoginUI → «controller» LoginManager → «entity» UserLibrary → «boundary» MonitoringUI' },
      { clause: '图符硬规矩（SE6 P12 红色警示）', mapping: '① 顶部外框左上角折角写用例名；② 对象名必须加下划线；③ 同步消息=实线实心三角，返回消息=虚线开放箭头' },
      { clause: '相邻消息「头尾同起点」铁律', mapping: '上一条消息的箭头终点（落在目标激活条上）就是下一条消息发出的控制权起点！绝不跳空对象、绝不漏画返回箭头再凭空从原对象发消息' },
      { clause: '条件分支与自消息', mapping: '用 alt 组合片段区分 [验证通过] / [验证失败]；对象内部校验用折线自消息回到自身激活条' },
    ],
    steps: [
      {
        title: '画外框折角 + 按边界→控制→实体排生命线',
        detail: '外框左上角画折角标签写「用户登录」；横轴按 User → «boundary» LoginUI → «controller» LoginManager → «entity» UserLibrary → «boundary» MonitoringUI 排列，对象名一律加下划线，下方拉垂直虚线生命线。',
        keyRule: '对象框名必须带下划线（如 LoginUI），站位严格遵循“边界→控制→实体”（SE6 P46）。',
      },
      {
        title: '画前向同步调用链（严格相邻头尾同起点！）',
        detail: '① User→LoginUI 发 goto/提交登录，箭头落点开启 LoginUI 激活条；② 从该激活条紧接发 login()→LoginManager，落点开启 LoginManager 激活条；③ 从该激活条发 verifyUserValidity()→UserLibrary，落点开启 UserLibrary 激活条。',
        keyRule: '头尾同起点：每条调用箭头的落点精确对齐接收方激活条顶沿，下一条调用必须从当前持有控制权的激活条发出！',
      },
      {
        title: '画自消息 + 逐级虚线返回（归还控制权）',
        detail: '④ UserLibrary 在自身激活条上画自消息 isUserValid()（头尾同在自身激活条）；⑤ 校验完毕后，从激活条底沿发虚线开放箭头 VerificationResult 返回给 LoginManager（归还控制权！）。',
        keyRule: '返回消息用「虚线 + 开放 V 形箭头」，返回起点精确对齐被调方激活条底沿，把控制权交回调用方！',
      },
      {
        title: '画 alt 分支片段（保持头尾接力不断链）',
        detail: '控制权已回到 LoginManager：在 alt 框内——[有效] 分支：LoginManager ⇢ LoginUI 返回 LoginResult(OK)，紧接着 LoginUI→MonitoringUI 发 redirect()；[无效] 分支：LoginManager ⇢ LoginUI 返回 LoginResult(FAILED)，紧接着 LoginUI 自调用 showError()。',
        keyRule: '每条分支内部依然严格满足“谁刚收到消息，下一条就从谁的激活条发出”，绝不断链！',
      },
    ],
    pitfalls: [
      '致命错 1（违反相邻头尾同起点）：A 调 B 后，B 还没返回给 A，就突然从 A 又发一条消息给 C，或者激活条悬浮没贴住箭头起止点！',
      '致命错 2（混用箭头）：把同步调用画成开放箭头，或把返回消息画成实线实心三角箭头。',
      '致命错 3（漏下划线与构造型）：对象名漏画下划线，或漏标 «boundary» / «controller» / «entity»。',
    ],
  },
  {
    key: 'class',
    indexLabel: '专题四',
    shortTitle: 'UML 类图',
    fullTitle: '专题四 · UML 类图（六大关系耦合排序 + 数据库映射铁律）',
    pptRef: 'SE6 P15–P28, P48–P58 & SE10 P46–P57',
    problemTitle: '综合实战 · 电商订单与支付系统（六大关系全景 + 关系表映射）',
    problemStem:
      '某在线商城系统中，顾客（含普通顾客与 VIP 会员子类）可下多个订单，每个订单由 1 到多个订单明细组成（订单删除时明细随之销毁）；商城商品独立于购物车存在（聚合）；结算模块通过统一「支付接口」调用微信/支付宝支付实现类，订单服务在结算方法内临时依赖优惠券计算器。请画出类图并写出 1:n 与 n:m 数据库表映射规则。',
    analysisBreakdown: [
      { clause: '三格类框与可见性', mapping: '顶部类名 / 中栏属性（- 私有）/ 底栏方法（+ 公开）；抽象类斜体，接口加 «interface»' },
      { clause: 'VIP 会员是顾客的子类；微信支付实现支付接口', mapping: '继承（实线+空心三角指向父类）；实现（虚线+空心三角指向接口）' },
      { clause: '订单删则明细毁 vs 购物车含商品', mapping: '组合（实心菱形在整体端，同生共死） vs 聚合（空心菱形在整体端，可分离）' },
      { clause: '顾客下订单（成员变量） vs 临时传参调用计算器', mapping: '关联（实线 + 多重性 1..*） vs 依赖（虚线开放箭头，耦合最弱）' },
    ],
    steps: [
      {
        title: '抠名词定类 + 三格框标属性方法',
        detail: '先画出核心类：顾客、VIP会员、订单、订单明细、商品、支付接口(«interface»)、微信支付、优惠券计算器，属性标 `-`、方法标 `+`。',
        keyRule: '属性默认私有（-）体现信息隐藏，方法对外提供服务标公开（+）。',
      },
      {
        title: '画强关系：继承（实线三角）与实现（虚线三角）',
        detail: 'VIP会员 ──▷ 顾客（继承）；微信支付 ┈▷ 支付接口（实现）。三角箭头永远指向父类/接口！',
        keyRule: '六大关系耦合从强到弱：继承 > 实现 > 组合 > 聚合 > 关联 > 依赖（SE10 P22 必背）。',
      },
      {
        title: '画整体-部分：组合（实心菱）与聚合（空心菱）',
        detail: '订单 ◆── 订单明细（组合，1 对 1..*，同生共死）；订单 ◇── 商品（聚合，部分可独立存在）。菱形永远画在“整体”那一端！',
        keyRule: '一眼区分：组合=人和心脏（实心菱）；聚合=学院和老师（空心菱）。',
      },
      {
        title: '补关联/依赖 + 标多重性与数据库映射',
        detail: '顾客 1 ── 0..* 订单（关联）；订单 ┈> 优惠券计算器（依赖）。数据库映射口诀：「1:n 把 1 端主键放进 n 端作外键；n:m 必须新建第三张关联表！」',
        keyRule: '千万别漏标多重性（1、0..*、1..*），数据库映射题写清主外键即拿满分。',
      },
    ],
    pitfalls: [
      '把实心菱形（组合）和空心菱形（聚合）画反，或把菱形画到了“部分”端而非“整体”端！',
      '把实现（虚线空心三角）画成实线，或把关联（成员变量）和依赖（局部参数）混为一谈。',
      '1:n 映射数据库表时把多端主键放进 1 端表（严重违反第一范式）。',
    ],
  },
  {
    key: 'state',
    indexLabel: '专题五',
    shortTitle: 'UML 状态图',
    fullTitle: '专题五 · UML 状态图（单对象生命周期 + 事件[监护条件]/动作）',
    pptRef: 'SE6 P29–P33, P59–P60',
    problemTitle: '高频真题 · 电商平台「订单」对象全生命周期状态图',
    problemStem:
      '电商平台的「订单」对象在用户提交下单后创建，初始进入「待支付」状态。若用户在 30 分钟内支付成功且库存充足，则转为「待发货」并扣减库存；若超时 30 分钟未支付或用户主动取消，则转为「已关闭」并释放锁定库存；商家发货后进入「待收货」；用户确认收货后进入「已完成」并到达终态。请绘制订单对象的状态图。',
    analysisBreakdown: [
      { clause: '唯一主角：订单对象', mapping: '状态图只盯住“单个核心对象的一生”，不画多个角色的交互！' },
      { clause: '待支付、待发货、待收货、已完成、已关闭', mapping: '形容词/稳态名词 → 状态节点（圆角矩形）' },
      { clause: '支付成功 [库存充足] / 扣减库存', mapping: '转换箭头标准三要素：事件 [监护条件] / 动作（顺序和符号绝对不能错）' },
      { clause: '订单创建 → 已完成 / 已关闭', mapping: '初态实心黑圆 ●（唯一）→ 终态双层牛眼圆 ◉（可 0/1/多个）' },
    ],
    steps: [
      {
        title: '锁定唯一主角 + 画初态 ● 与稳态圆角框',
        detail: '标题写明《订单对象状态图》；左侧画唯一初态实心黑圆 ●，依次画出「待支付」「待发货」「待收货」「已完成」「已关闭」圆角矩形。',
        keyRule: '状态名必须是形容词或“待某某 / 已某某”，绝不能写成动词短语！',
      },
      {
        title: '连主干正向转换（写清 事件[条件]/动作）',
        detail: '● → 待支付(提交下单) → 待发货(支付成功 [库存充足] / 扣减库存) → 待收货(商家发货 / 推送物流) → 已完成(确认收货)。',
        keyRule: '三要素格式：事件名放最前无括号，监护条件放 [中括号]，动作紧跟斜杠 / 后。',
      },
      {
        title: '补异常与超时分支（确保条件完备互斥）',
        detail: '从「待支付」拉出异常转换到「已关闭」：超时30分钟 / 释放库存，以及 用户取消 / 释放库存。',
        keyRule: '同一事件引出多条边时，各 [监护条件] 必须互斥且完备。',
      },
      {
        title: '收口画终态牛眼圆 ◉ 并自检孤立状态',
        detail: '「已完成」与「已关闭」均指向终态牛眼圆 ◉，检查没有既无入口又无出口的死胡同状态。',
        keyRule: '初态只有 1 个（只出不进）；终态可以有 0 个（如循环复用的病床）、1 个或多个。',
      },
    ],
    pitfalls: [
      '把状态图画成流程图（圆角框里写“检查库存”“计算总价”等动作，而不是“待支付”等状态）。',
      '漏写 [监护条件] 的中括号或漏写 / 动作的斜杠，导致语法不规范扣分。',
      '把多个对象的状态混在一张图里（正确做法是每个核心对象单独画一张状态图）。',
    ],
  },
  {
    key: 'activity',
    indexLabel: '专题六',
    shortTitle: 'UML 活动图',
    fullTitle: '专题六 · UML 活动图（泳道分工 + 菱形判断 + 粗黑条并行分叉/汇合）',
    pptRef: 'SE10 P25–P27',
    problemTitle: '考前样题原题 · 在线订单泳道并行活动图（客户 / 订单系统 / 仓储与财务）',
    problemStem:
      '客户在线提交订单后，系统先校验库存与账户状态：若校验不通过则提示失败并结束；若校验通过则进入并行处理——仓储部门执行「配货与打包」，同时财务系统执行「扣款与开具电子发票」；待配货完成且扣款开票全部完成后，汇合并执行「安排快递发货」，最后客户「确认收货」流程结束。请用带泳道的 UML 活动图建模。',
    analysisBreakdown: [
      { clause: '客户、订单系统、仓储、财务（多角色分工）', mapping: '纵向划分 3 条泳道（Swimlane），每个活动放在对应责任角色列内' },
      { clause: '“若校验不通过…若通过…”', mapping: '条件分支 → 空心菱形决策节点，出边标互斥监护条件 [通过] / [不通过]' },
      { clause: '“同时配货打包 与 扣款开票，全部完成后发货”', mapping: '并发控制 → 粗黑横条分叉（Fork，1进多出）+ 粗黑横条汇合（Join，多进1出，等全完成再往下走！）' },
      { clause: '起止节点', mapping: '实心黑圆 ●（唯一入口）→ 双层牛眼圆 ◉（流程终止）' },
    ],
    steps: [
      {
        title: '划泳道定责任角色 + 放起始黑圆 ●',
        detail: '纵向划出「客户」「订单与财务系统」「仓储与物流」三条泳道；在「客户」泳道顶部画起始节点 ● 与圆角活动「提交订单」。',
        keyRule: '多角色业务流程必画泳道（Swimlane），每个活动必须归属明确执行者！',
      },
      {
        title: '画菱形决策分支（互斥监护条件）',
        detail: '流转到订单系统执行「校验库存与余额」，下方画空心菱形判断节点：[不通过] → 「提示失败」→ 终态 ◉；[通过] 进入主干。',
        keyRule: '条件判断用空心菱形，所有出边必须标注互斥的 [条件]（如 [通过]/[不通过]）。',
      },
      {
        title: '画并行分叉粗黑条（Fork）+ 两条并发活动',
        detail: '校验通过后画粗黑水平分叉条（1 条入边、2 条出边）：左侧财务执行「扣款与开票」，右侧仓储同时执行「配货与打包」。',
        keyRule: '只要题干出现“同时 / 并行 / 一边…一边…”，必须画粗黑同步条（Fork），绝不能画成菱形！',
      },
      {
        title: '画并行汇合粗黑条（Join）→ 发货 → 终态 ◉',
        detail: '两条并发分支同时汇入下方粗黑汇合条（2 进 1 出），汇合后流向「安排发货」→ 客户泳道「确认收货」→ 终态牛眼圆 ◉。',
        keyRule: 'Fork 和 Join 必须成对出现！菱形是“二选一”，粗黑条是“同时做且全做完再汇合”。',
      },
    ],
    pitfalls: [
      '致命混淆：把并行（Fork/Join 粗黑条）画成菱形分支，或者分叉了却忘画汇合粗黑条！',
      '活动框画成直角矩形（直角是类/模块，活动必须是圆角矩形，内写动宾短语）。',
      '把实心黑圆 ●（开始）和双层牛眼圆 ◉（结束）画混，或漏标分支 [条件]。',
    ],
  },
  {
    key: 'blackbox',
    indexLabel: '专题七',
    shortTitle: '黑盒测试',
    fullTitle: '专题七 · 黑盒测试（等价类划分 + 边界值分析 + 有效合并/无效单一铁律）',
    pptRef: 'SE13.2 P45–P54',
    problemTitle: '高频大题 · 高校在线选课注册接口（等价类 + 边界值完整用例表）',
    problemStem:
      '某高校选课注册接口接收 2 个输入参数：① 用户名：长度须为 6～12 位英文字母或数字；② 选课门数 n：必须为整数且满足 1 ≤ n ≤ 5。请分别进行等价类划分（编号）与边界值分析，并按规范设计最精简的测试用例表。',
    analysisBreakdown: [
      { clause: '范围条件 6 ≤ 长度 ≤ 12 与 1 ≤ n ≤ 5', mapping: '每个闭区间范围 → 划分 3 类：1 个有效类 + 2 个无效类（低于下界、高于上界）' },
      { clause: '字符集约束（仅字母或数字）', mapping: '集合条件 → 1 个有效类（纯字母/数字）+ 1 个无效类（含特殊符号/中文/空串）' },
      { clause: '边界值（闭区间 [a, b]）', mapping: '必测 5 点：下界上点 a、外离点 a-1、内点、上界上点 b、外离点 b+1（如 n 取 0, 1, 3, 5, 6）' },
      { clause: '用例组合双铁律', mapping: '有效等价类尽量合并用最少用例全覆盖；每个无效等价类必须单独占 1 条用例（其余参数全部合法，防止错误屏蔽！）' },
    ],
    steps: [
      {
        title: '拆输入条件，列等价类编号表（有效 + 无效）',
        detail: '用户名拆出有效类 (1)6~12位字母数字，无效类 (2)<6位、(3)>12位、(4)含非法字符；选课门数拆出有效类 (5)1≤n≤5整数，无效类 (6)n<1、(7)n>5、(8)非整数。',
        keyRule: '每个等价类必须统一编号（如 (1)~(8)），方便后面在测试用例表里标明“覆盖了哪些编号”。',
      },
      {
        title: '画数轴标出边界点（上点 / 离点 / 内点）',
        detail: '对闭区间 [1, 5]：上点 1, 5（有效），外侧离点 0, 6（无效），内点 3（有效）；对用户名长度 [6, 12]：测 5(无效)、6(有效)、12(有效)、13(无效)。',
        keyRule: '闭区间 [a,b] 上点有效、a-1/b+1 无效；开区间 (a,b) 上点无效、a+1/b-1 有效！',
      },
      {
        title: '有效等价类合并覆盖（最少正常用例）',
        detail: '构造 T1：用户名="stu2026"（覆盖(1)）、门数=3（覆盖(5)）→ 预期「注册成功」；再补边界有效用例 T2(长度6, 门数1)、T3(长度12, 门数5)。',
        keyRule: '有效类尽量合并覆盖，用最少条数扫完所有正常条件。',
      },
      {
        title: '无效等价类严格“单一覆盖”（防错误屏蔽！）',
        detail: '为每个无效类单独写 1 条用例：T4(长度5, 门数3) 仅测(2)；T5(长度13, 门数3) 仅测(3)；T6("stu@#1", 门数3) 仅测(4)；T7("stu2026", 门数0) 仅测(6)；T8("stu2026", 门数6) 仅测(7)。',
        keyRule: '绝对红线：严禁把两个非法参数塞进同一条无效用例，否则第一个报错会屏蔽第二个缺陷！',
      },
    ],
    pitfalls: [
      '致命错（无效类合并写）：一条用例同时填“用户名长度 3 + 选课门数 0”，直接扣掉一半分数！',
      '漏掉「预期输出」或漏写「覆盖等价类编号」列。',
      '把闭区间 [1, 5] 和开区间 (1, 5) 的上点有效性搞混。',
    ],
  },
  {
    key: 'whitebox',
    indexLabel: '专题八',
    shortTitle: '白盒测试 CFG',
    fullTitle: '专题八 · 白盒测试（复合条件拆点 + 控制流图 CFG + V(G) + 基本路径）',
    pptRef: 'SE13.2 P55–P66',
    problemTitle: '压轴高频原题 · 含复合条件 && 与 || 的基本路径测试',
    problemStem:
      '给出待测程序片段：\n1: if (A > 1 && B == 0)\n2:     X = X / A;\n3: if (A == 2 || X > 1)\n4:     X = X + 1;\n5: return X;\n请画出严格拆分复合条件后的控制流图（CFG），用三种等价公式计算环形复杂度 V(G)，并写出全部基本独立路径及对应测试用例。',
    analysisBreakdown: [
      { clause: 'if (A > 1 && B == 0) —— 复合 AND', mapping: '必须拆成节点 1(A>1) 与节点 2(B==0)：1 为真才走 2，1 为假短路直接跳节点 4！' },
      { clause: 'if (A == 2 || X > 1) —— 复合 OR', mapping: '必须拆成节点 4(A==2) 与节点 5(X>1)：4 为真短路直达节点 6，4 为假才判 5！' },
      { clause: '三大等价公式互验 V(G)', mapping: 'E=10 边、N=7 点、P=4 单条件判定点、R=5 区域 ⇒ E-N+2 = 10-7+2 = 5；P+1 = 4+1 = 5；R = 5！' },
      { clause: '5 条线性独立基本路径', mapping: '先选一条主干路径，后面每条新路径至少引入 1 条此前未走过的新边，并配具体 (A, B, X) 输入与预期输出' },
    ],
    steps: [
      {
        title: '第一步先拆复合条件（不拆必错！）',
        detail: '把 `A>1 && B==0` 拆成原子判定圆圈 1(A>1) 和 2(B==0)；把 `A==2 || X>1` 拆成原子判定圆圈 4(A==2) 和 5(X>1)；语句 X=X/A 为节点 3，X=X+1 为节点 6，return X 为节点 7。',
        keyRule: 'SE13.2 P62 铁律：遇到 && 或 || 必须拆成多个出度为 2 的独立单条件判定节点！',
      },
      {
        title: '连有向边画出平面控制流图 CFG',
        detail: '连出全部 10 条边（1→2(T), 1→4(F), 2→3(T), 2→4(F), 3→4, 4→6(T), 4→5(F), 5→6(T), 5→7(F), 6→7），核对每个判定点出度严格为 2。',
        keyRule: '顺序执行的无分支语句可以合并成 1 个过程块圆圈，保持图平面无交叉边。',
      },
      {
        title: '三公式交叉互验环形复杂度 V(G) = 5',
        detail: '① 边点公式：V(G) = E - N + 2 = 10 - 7 + 2 = 5；② 判定点公式：V(G) = P + 1 = 4 + 1 = 5；③ 区域公式：4 个封闭区域 + 1 个外部区域 = 5。',
        keyRule: '三个公式算出来必须完全相等，只要有一个对不上就说明流图漏边或漏拆点！',
      },
      {
        title: '依次写出 5 条基本独立路径并配 (A,B,X) 数据',
        detail: '点击下方 5 条路径按钮高亮验证每条路径新增的边，并为每条路径设计能真实触发该分支的 (A, B, X) 输入值与预期返回值。',
        keyRule: '注意路径可行性：经过 3(X=X/A) 时 X 的值已被改变，给后面节点 5(X>1) 赋值时要算更新后的 X！',
      },
    ],
    pitfalls: [
      '头号陷阱（复合条件不拆点）：直接把 `if(A>1 && B==0)` 画成 1 个节点，算成 P=2、V(G)=3，整题大面积丢分！',
      '路径测试用例不可达：没注意前面 `X = X / A` 已经修改了 X，导致配的测试数据根本走不到目标分支。',
      '只写路径编号（1→4→5→7）不写具体输入参数与预期输出。',
    ],
  },
  {
    key: 'design',
    indexLabel: '专题九',
    shortTitle: '软件设计（SC图与模式）',
    fullTitle: '专题九 · 软件设计综合（DFD→SC 系统结构图 + SOLID + 设计模式）',
    pptRef: 'SE7 / SE8 / SE10 / SE10补充 P18–P31',
    problemTitle: '课件核心题型 · 变换型 DFD 转系统结构图（SC 图）+ 高内聚低耦合重构',
    problemStem:
      '某智能传感器监控系统的数据流图呈典型「变换型」结构：原始传感器信号经「采集信号 → 滤波校准 → 格式转换」形成合法逻辑输入；经核心加工「异常阈值分析与告警决策」生成逻辑输出；再经「格式化报文 → 推送大屏与短信」输出。请画出映射后的系统结构图（SC 图，标清数据耦合箭头），并说明违反开闭原则（OCP）时的策略模式重构方案。',
    analysisBreakdown: [
      { clause: '识别变换型 DFD 三段边界', mapping: '输入流边界（格式转换后）｜ 变换中心（异常分析与决策）｜ 输出流边界（格式化报文前）' },
      { clause: 'SC 图第一级分解（顶层三叉树）', mapping: '顶层建主控模块「监控系统主控」，下方固定挂 3 个分支：左「取得合法数据」｜ 中「异常分析决策」｜ 右「输出告警结果」' },
      { clause: '第二级细化口诀：“入逆出顺”', mapping: '左侧输入分支逆着 DFD 方向往源头拆子模块；右侧输出分支顺着 DFD 方向往终点拆子模块' },
      { clause: '模块间调用与通信标注 + OCP 重构', mapping: '实线箭头=调用关系，空心圆小箭头=数据耦合（优良），实心圆小箭头=控制耦合（尽量少）；多分支 if-else 用策略模式重构' },
    ],
    steps: [
      {
        title: '在 DFD 上划定逻辑输入/输出边界',
        detail: '沿输入流向内找到即将进入核心加工的最后一点（合法监测数据）；沿输出流向外找到核心结果刚诞生的最早一点（告警决策结果），夹在中间的就是「变换中心」。',
        keyRule: '先判类型：线性输入→核心加工→输出用「变换型」；单输入按类型分发多路动作用「事务型（菱形分发）」！',
      },
      {
        title: '第一级分解：建总控模块 + 挂左中右三分支',
        detail: '顶层画直角矩形「监控系统主控」，向下连 3 个一级模块：左「取得逻辑输入」、中「异常分析与决策」、右「输出告警信息」。',
        keyRule: 'SC 图用直角矩形代表程序模块，连线代表模块间的「调用关系」（上调下），不再是数据流！',
      },
      {
        title: '第二级细化：严格执行「入逆出顺」拆子模块',
        detail: '左分支逆 DFD 拆出「格式转换」「滤波校准」「采集信号」；右分支顺 DFD 拆出「格式化报文」「推送大屏与短信」，并在连线旁画空心圆小箭头标清传入/传出数据。',
        keyRule: '数据耦合（空心圆箭头，仅传数据参数）优于控制耦合（实心圆箭头，传控制标志）。',
      },
      {
        title: '质量诊断与 SOLID / 设计模式加分收尾',
        detail: '检查模块扇出适中（3~5）、内聚排序（偶逻时过通顺功）与耦合排序（非数特控外公内）；若告警渠道（短信/微信/邮件）靠 if-else 写死，用「策略模式（Strategy）」解耦满足开闭原则（OCP）！',
        keyRule: '口诀：高内聚 7 级「偶逻时过通顺功」；低耦合 7 级「非数特控外公内」。',
      },
    ],
    pitfalls: [
      '把 SC 系统结构图画成 DFD：SC 图是自顶向下的树形调用层次（直角矩形），不是数据流加工厂！',
      '第二级细化把左右顺序搞反：记住「入逆出顺」（输入逆着 DFD、输出顺着 DFD）。',
      '数据耦合符号（空心圆尾箭头 ○→）与控制耦合符号（实心圆尾箭头 ●→）画混。',
    ],
  },
];

const CFG_PATHS = [
  { id: 1, label: '路径 1：1→4→5→7', nodes: [1, 4, 5, 7], edges: [[1, 4], [4, 5], [5, 7]], sample: 'A=0, B=1, X=0 → 返回 0', note: '主干全 F 路径' },
  { id: 2, label: '路径 2：1→2→4→5→7', nodes: [1, 2, 4, 5, 7], edges: [[1, 2], [2, 4], [4, 5], [5, 7]], sample: 'A=3, B=1, X=0 → 返回 0', note: '新增边 1→2, 2→4' },
  { id: 3, label: '路径 3：1→2→3→4→5→7', nodes: [1, 2, 3, 4, 5, 7], edges: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 7]], sample: 'A=3, B=0, X=3 → X=1 → 返回 1', note: '新增边 2→3, 3→4' },
  { id: 4, label: '路径 4：1→4→6→7', nodes: [1, 4, 6, 7], edges: [[1, 4], [4, 6], [6, 7]], sample: 'A=2, B=1, X=0 → 返回 1', note: '新增边 4→6, 6→7（注意 A=2 且 B≠0 才会走 1→2→4，故完整可行路径为 1→2→4→6→7！）' },
  { id: 5, label: '路径 5：1→4→5→6→7', nodes: [1, 4, 5, 6, 7], edges: [[1, 4], [4, 5], [5, 6], [6, 7]], sample: 'A=0, B=1, X=2 → 返回 3', note: '新增边 5→6' },
];

export interface SeNineTopicsStudioProps {
  activeTopic?: SeTopicKey;
  onChangeTopic?: (key: SeTopicKey) => void;
  onJumpToSlide?: (deckId: string, page: number, label?: string) => void;
  hideTopicTabs?: boolean;
}

export const SeNineTopicsStudio: React.FC<SeNineTopicsStudioProps> = ({
  activeTopic,
  onChangeTopic,
  onJumpToSlide,
  hideTopicTabs = false,
}) => {
  const [internalKey, setInternalKey] = useState<SeTopicKey>('sequence');
  const currentKey = activeTopic ?? internalKey;
  const setCurrentKey = (k: SeTopicKey) => {
    if (onChangeTopic) onChangeTopic(k);
    else setInternalKey(k);
  };

  const [visualMode, setVisualMode] = useState<'slides' | 'interactive'>('slides');
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [step, setStep] = useState<number>(1);
  const [autoPlaying, setAutoPlaying] = useState<boolean>(false);
  const [selectedCfgPath, setSelectedCfgPath] = useState<number>(1);

  useEffect(() => {
    setActiveSlideIdx(0);
    setLightboxOpen(false);
    setStep(1);
    setAutoPlaying(false);
    setSelectedCfgPath(1);
  }, [currentKey]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  useEffect(() => {
    if (!autoPlaying) return;
    const t = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= 4) {
          setAutoPlaying(false);
          return 4;
        }
        return prev + 1;
      });
    }, 1800);
    return () => window.clearInterval(t);
  }, [autoPlaying]);

  const topic = SE_NINE_TOPICS.find((t) => t.key === currentKey) || SE_NINE_TOPICS[0];
  const currentStep = topic.steps[step - 1] || topic.steps[0];
  const teacherSlides = SE_TEACHER_SLIDE_EXAMPLES[topic.key] || [];
  const activeSlide = teacherSlides[activeSlideIdx] || teacherSlides[0];
  const topicVideo = SE_TOPIC_VIDEO_MAP[topic.key];
  const teacherPlaybook = SE_TEACHER_EXAM_PLAYBOOK[topic.key];

  /* -------------------- 9 BESPOKE TEACHER-ALIGNED SVG / VISUALS -------------------- */

  const renderSequenceSvg = () => (
    <svg viewBox="0 0 680 376" className="w-full h-auto select-none" role="img" aria-label="UML 顺序图：严格遵循相邻消息头尾同起点">
      <defs>
        <marker id="s-sync" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#4338ca" />
        </marker>
        <marker id="s-sync-green" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
        </marker>
        <marker id="s-sync-rose" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
        </marker>
        <marker id="s-ret" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#0f766e" strokeWidth="1.8" />
        </marker>
        <marker id="s-ret-rose" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#e11d48" strokeWidth="1.8" />
        </marker>
      </defs>

      {/* Outer Frame with Pentagonal Corner Tag (SE6 P12 Standard!) */}
      <rect x="8" y="6" width="664" height="364" rx="4" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
      <polygon points="8,6 138,6 138,24 126,32 8,32" fill="#eef2ff" stroke="#334155" strokeWidth="1.3" />
      <text x="66" y="23" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">sd 用户登录</text>

      {/* Step 1: 5 Objects (Actor -> Boundary -> Controller -> Entity -> Boundary) with Underlined Names */}
      {[
        { x: 60, stereo: '«actor»', name: 'User', w: 66 },
        { x: 204, stereo: '«boundary»', name: 'LoginUI', w: 94 },
        { x: 356, stereo: '«controller»', name: 'LoginManager', w: 108 },
        { x: 496, stereo: '«entity»', name: 'UserLibrary', w: 96 },
        { x: 616, stereo: '«boundary»', name: 'MonitorUI', w: 90 },
      ].map((obj) => (
        <g key={obj.name}>
          <rect
            x={obj.x - obj.w / 2}
            y="40"
            width={obj.w}
            height="36"
            rx="3"
            fill={step === 1 ? '#eef2ff' : '#f8fafc'}
            stroke={step === 1 ? '#4f46e5' : '#334155'}
            strokeWidth={step === 1 ? 2 : 1.4}
          />
          <text x={obj.x} y="53" textAnchor="middle" fontSize="8.5" fill="#64748b">{obj.stereo}</text>
          <text x={obj.x} y="69" textAnchor="middle" fontSize="10.5" fontWeight="700" textDecoration="underline" fill="#0f172a">
            {obj.name}
          </text>
          <line x1={obj.x} y1="76" x2={obj.x} y2="358" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="5 4" />
        </g>
      ))}

      {/* Step 2: Synchronous Call Chain (STRICT Head-to-Tail Alignment!) */}
      {step >= 2 && (
        <g>
          <rect x="55" y="94" width="10" height="252" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
          <rect x="199" y="98" width="10" height="248" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.3" />
          <rect x="351" y="124" width="10" height="194" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.3" />
          <rect x="491" y="150" width="10" height="56" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.3" />

          {/* Msg 1: User -> LoginUI */}
          <line x1="65" y1="98" x2="197" y2="98" stroke="#4338ca" strokeWidth="1.9" markerEnd="url(#s-sync)" />
          <text x="131" y="92" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#312e81">1: goto / 提交登录</text>
          <circle cx="199" cy="98" r="2.8" fill="#4338ca" />

          {/* Msg 2: LoginUI -> LoginManager */}
          <line x1="209" y1="124" x2="349" y2="124" stroke="#4338ca" strokeWidth="1.9" markerEnd="url(#s-sync)" />
          <text x="279" y="118" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#312e81">2: login(acc, pwd)</text>
          <circle cx="351" cy="124" r="2.8" fill="#4338ca" />

          {/* Msg 3: LoginManager -> UserLibrary */}
          <line x1="361" y1="150" x2="489" y2="150" stroke="#4338ca" strokeWidth="1.9" markerEnd="url(#s-sync)" />
          <text x="425" y="144" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#312e81">3: verifyUserValidity()</text>
          <circle cx="491" cy="150" r="2.8" fill="#4338ca" />
        </g>
      )}

      {/* Step 3: Self-Message on UserLibrary + Dashed Return Back to LoginManager */}
      {step >= 3 && (
        <g>
          <path d="M 501 164 L 532 164 L 532 184 L 503 184" fill="none" stroke="#4338ca" strokeWidth="1.7" markerEnd="url(#s-sync)" />
          <text x="537" y="177" fontSize="9" fontWeight="600" fill="#312e81">4: isUserValid()</text>

          <line x1="491" y1="206" x2="363" y2="206" stroke="#0f766e" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#s-ret)" />
          <text x="427" y="200" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#0f766e">5: VerificationResult</text>
          <circle cx="361" cy="206" r="2.8" fill="#0f766e" />
        </g>
      )}

      {/* Step 4: alt Combined Fragment — Zero Overlapping Labels & Strict Head-to-Tail */}
      {step >= 4 && (
        <g>
          <rect x="112" y="218" width="546" height="138" rx="4" fill="#fffbeb" fillOpacity="0.28" stroke="#d97706" strokeWidth="1.6" />
          <polygon points="112,218 154,218 154,232 145,239 112,239" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
          <text x="131" y="232" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">alt</text>

          {/* Branch A: [验证通过] */}
          <text x="122" y="256" fontSize="9.2" fontWeight="700" fill="#047857">[验证通过]</text>
          <line x1="351" y1="248" x2="211" y2="248" stroke="#0f766e" strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#s-ret)" />
          <text x="281" y="242" textAnchor="middle" fontSize="9" fontWeight="600" fill="#047857">6a: LoginResult(OK)</text>

          <rect x="611" y="268" width="10" height="16" fill="#ecfdf5" stroke="#059669" strokeWidth="1.3" />
          <line x1="209" y1="272" x2="609" y2="272" stroke="#059669" strokeWidth="1.8" markerEnd="url(#s-sync-green)" />
          <rect x="330" y="256" width="248" height="13" rx="3" fill="#ffffff" fillOpacity="0.92" />
          <text x="454" y="266" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#047857">
            7a: redirect() 跳转主界面（紧接 6a 落点发出）
          </text>

          {/* Clean Divider */}
          <line x1="112" y1="290" x2="658" y2="290" stroke="#d97706" strokeWidth="1.3" strokeDasharray="5 3" />

          {/* Branch B: [验证失败] */}
          <text x="122" y="310" fontSize="9.2" fontWeight="700" fill="#be123c">[验证失败]</text>
          <line x1="351" y1="312" x2="211" y2="312" stroke="#e11d48" strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#s-ret-rose)" />
          <text x="281" y="306" textAnchor="middle" fontSize="9" fontWeight="600" fill="#be123c">6b: LoginResult(FAILED)</text>

          <path d="M 209 326 L 244 326 L 244 344 L 211 344" fill="none" stroke="#e11d48" strokeWidth="1.6" markerEnd="url(#s-sync-rose)" />
          <text x="250" y="339" fontSize="9" fontWeight="600" fill="#be123c">7b: ShowIncorrectUserInfo()</text>
        </g>
      )}
    </svg>
  );

  const renderDfdSvg = () => (
    <svg viewBox="0 0 660 270" className="w-full h-auto select-none" role="img" aria-label="DFD 数据流图分步示范">
      <defs>
        <marker id="dfd-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#4338ca" />
        </marker>
        <marker id="dfd-arr-rose" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
        </marker>
      </defs>
      {/* Step 1: External Entities */}
      <rect x="18" y="96" width="84" height="44" rx="3" fill={step === 1 ? '#eef2ff' : '#ffffff'} stroke="#1e293b" strokeWidth="2" />
      <text x="60" y="122" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">学生</text>

      <rect x="556" y="42" width="88" height="44" rx="3" fill={step === 1 ? '#eef2ff' : '#ffffff'} stroke="#1e293b" strokeWidth="2" />
      <text x="600" y="68" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">书库保管员</text>

      <rect x="556" y="176" width="88" height="44" rx="3" fill={step === 1 ? '#eef2ff' : '#ffffff'} stroke="#1e293b" strokeWidth="2" />
      <text x="600" y="202" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">采购部门</text>

      {/* Step 2: Processes */}
      {step >= 2 && (
        <g>
          {[
            { x: 170, y: 92, id: '1.1', name: '审查购书单' },
            { x: 356, y: 40, id: '1.2', name: '开具领书单' },
            { x: 356, y: 172, id: '1.3', name: '生成采购单' },
          ].map((p) => (
            <g key={p.id}>
              <rect x={p.x} y={p.y} width="114" height="52" rx="14" fill="#eef2ff" stroke="#4338ca" strokeWidth="2" />
              <line x1={p.x} y1={p.y + 18} x2={p.x + 114} y2={p.y + 18} stroke="#4338ca" strokeWidth="1.2" />
              <text x={p.x + 57} y={p.y + 13} textAnchor="middle" fontSize="10" fontWeight="700" fill="#4338ca">{p.id}</text>
              <text x={p.x + 57} y={p.y + 39} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">{p.name}</text>
            </g>
          ))}
        </g>
      )}

      {/* Step 3: Data Stores (Open-ended parallel lines) */}
      {step >= 3 && (
        <g>
          {[
            { x: 184, y: 206, id: 'D1', name: '库存与名册表' },
            { x: 368, y: 112, id: 'D2', name: '缺书记录表' },
          ].map((ds) => (
            <g key={ds.id}>
              <path d={`M ${ds.x + 108} ${ds.y} L ${ds.x} ${ds.y} L ${ds.x} ${ds.y + 30} L ${ds.x + 108} ${ds.y + 30}`} fill="#ecfdf5" stroke="#059669" strokeWidth="1.8" />
              <line x1={ds.x + 26} y1={ds.y} x2={ds.x + 26} y2={ds.y + 30} stroke="#059669" strokeWidth="1.4" />
              <text x={ds.x + 13} y={ds.y + 19} textAnchor="middle" fontSize="10" fontWeight="700" fill="#047857">{ds.id}</text>
              <text x={ds.x + 67} y={ds.y + 19} textAnchor="middle" fontSize="10" fontWeight="600" fill="#065f46">{ds.name}</text>
            </g>
          ))}
        </g>
      )}

      {/* Step 4: Data Flows */}
      {step >= 4 && (
        <g>
          <line x1="102" y1="108" x2="168" y2="108" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#dfd-arr)" />
          <text x="135" y="102" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">购书单</text>

          <line x1="170" y1="130" x2="104" y2="130" stroke="#e11d48" strokeWidth="1.7" markerEnd="url(#dfd-arr-rose)" />
          <text x="137" y="144" textAnchor="middle" fontSize="9.2" fontWeight="600" fill="#be123c">无效书单</text>

          <line x1="227" y1="206" x2="227" y2="146" stroke="#059669" strokeWidth="1.6" markerEnd="url(#dfd-arr)" />
          <text x="266" y="180" fontSize="9" fontWeight="600" fill="#047857">库存信息</text>

          <line x1="284" y1="106" x2="354" y2="72" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#dfd-arr)" />
          <text x="312" y="80" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">有效购书单</text>

          <line x1="470" y1="64" x2="554" y2="64" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#dfd-arr)" />
          <text x="512" y="57" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">领书单</text>

          <line x1="413" y1="92" x2="413" y2="110" stroke="#059669" strokeWidth="1.6" markerEnd="url(#dfd-arr)" />
          <line x1="413" y1="142" x2="413" y2="170" stroke="#059669" strokeWidth="1.6" markerEnd="url(#dfd-arr)" />
          <text x="454" y="159" fontSize="9" fontWeight="600" fill="#047857">缺书明细</text>

          <line x1="470" y1="198" x2="554" y2="198" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#dfd-arr)" />
          <text x="512" y="191" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#312e81">采购单</text>
        </g>
      )}
    </svg>
  );

  const renderUseCaseSvg = () => (
    <svg viewBox="0 0 640 270" className="w-full h-auto select-none" role="img" aria-label="UML 用例图分步示范">
      <defs>
        <marker id="uc-open" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#4338ca" strokeWidth="1.8" />
        </marker>
        <marker id="uc-open-rose" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#e11d48" strokeWidth="1.8" />
        </marker>
      </defs>
      {/* Boundary + Actors */}
      <rect x="130" y="14" width="380" height="242" rx="10" fill="#f8fafc" stroke="#334155" strokeWidth="1.8" />
      <text x="320" y="34" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">医院住院管理系统</text>

      {/* Left Actor */}
      <circle cx="58" cy="108" r="10" fill="#fff" stroke="#334155" strokeWidth="2" />
      <line x1="58" y1="118" x2="58" y2="144" stroke="#334155" strokeWidth="2" />
      <line x1="42" y1="128" x2="74" y2="128" stroke="#334155" strokeWidth="2" />
      <line x1="58" y1="144" x2="46" y2="162" stroke="#334155" strokeWidth="2" />
      <line x1="58" y1="144" x2="70" y2="162" stroke="#334155" strokeWidth="2" />
      <text x="58" y="179" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">住院部护士</text>

      {/* Right Actor */}
      <rect x="536" y="114" width="88" height="40" rx="6" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.6" />
      <text x="580" y="130" textAnchor="middle" fontSize="8.5" fill="#4338ca">«external»</text>
      <text x="580" y="145" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">医保系统</text>

      {/* Step 2: Base Use Case */}
      {step >= 2 && (
        <g>
          <ellipse cx="230" cy="134" rx="66" ry="25" fill="#eef2ff" stroke="#4338ca" strokeWidth="2" />
          <text x="230" y="138" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1e293b">办理入院手续</text>
          <line x1="76" y1="134" x2="164" y2="134" stroke="#334155" strokeWidth="1.7" />
          <line x1="296" y1="134" x2="536" y2="134" stroke="#334155" strokeWidth="1.5" strokeDasharray="3 3" />
        </g>
      )}

      {/* Step 3: <<include>> */}
      {step >= 3 && (
        <g>
          <ellipse cx="430" cy="74" rx="54" ry="20" fill="#ffffff" stroke="#4338ca" strokeWidth="1.8" />
          <text x="430" y="78" textAnchor="middle" fontSize="11" fontWeight="700" fill="#312e81">核验身份</text>
          <line x1="286" y1="118" x2="378" y2="80" stroke="#4338ca" strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#uc-open)" />
          <text x="326" y="88" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#4338ca">«include»</text>

          <ellipse cx="430" cy="134" rx="54" ry="20" fill="#ffffff" stroke="#4338ca" strokeWidth="1.8" />
          <text x="430" y="138" textAnchor="middle" fontSize="11" fontWeight="700" fill="#312e81">分配病房</text>
          <line x1="296" y1="134" x2="374" y2="134" stroke="#4338ca" strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#uc-open)" />
          <text x="335" y="128" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#4338ca">«include»</text>
        </g>
      )}

      {/* Step 4: <<extend>> pointing BACK */}
      {step >= 4 && (
        <g>
          <ellipse cx="426" cy="208" rx="60" ry="22" fill="#fff1f2" stroke="#e11d48" strokeWidth="2" />
          <text x="426" y="212" textAnchor="middle" fontSize="11" fontWeight="700" fill="#9f1239">补办医疗卡</text>
          <line x1="376" y1="194" x2="278" y2="152" stroke="#e11d48" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#uc-open-rose)" />
          <rect x="242" y="182" width="114" height="16" rx="4" fill="#fff1f2" stroke="#fda4af" />
          <text x="299" y="193" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#be123c">«extend» (反向指主!)</text>
          <text x="426" y="244" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#b45309">扩展点：[患者无医疗卡]</text>
        </g>
      )}
    </svg>
  );

  const renderClassSvg = () => (
    <svg viewBox="0 0 700 286" className="w-full h-auto select-none" role="img" aria-label="UML 类图六大关系示范">
      <defs>
        <marker id="cls-tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto">
          <path d="M 1 1 L 11 6 L 1 11 z" fill="#ffffff" stroke="#4338ca" strokeWidth="1.5" />
        </marker>
        <marker id="cls-dep" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 1 1.5 L 9 5 L 1 8.5" fill="none" stroke="#64748b" strokeWidth="1.6" />
        </marker>
      </defs>
      {/* Classes */}
      {[
        { x: 14, y: 18, w: 112, title: '顾客', attr: '- userId: String', op: '+ 下单()' },
        { x: 14, y: 170, w: 112, title: 'VIP会员', attr: '- level: int', op: '+ 享折扣()' },
        { x: 186, y: 18, w: 120, title: '订单', attr: '- orderId: String', op: '+ calcTotal()' },
        { x: 186, y: 170, w: 120, title: '订单明细', attr: '- qty: int', op: '+ subTotal()' },
        { x: 374, y: 18, w: 122, title: '优惠券计算器', attr: '- rate: double', op: '+ discount()' },
        { x: 528, y: 18, w: 158, title: '«interface» 支付接口', attr: '', op: '+ pay(amt): bool' },
        { x: 528, y: 170, w: 158, title: '微信支付', attr: '- openId: String', op: '+ pay(amt): bool' },
      ].map((c) => (
        <g key={c.title}>
          <rect x={c.x} y={c.y} width={c.w} height="80" rx="4" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
          <rect x={c.x} y={c.y} width={c.w} height="24" rx="4" fill="#eef2ff" stroke="#334155" strokeWidth="1.5" />
          <text x={c.x + c.w / 2} y={c.y + 16} textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#1e293b">{c.title}</text>
          <line x1={c.x} y1={c.y + 52} x2={c.x + c.w} y2={c.y + 52} stroke="#cbd5e1" strokeWidth="1" />
          <text x={c.x + 7} y={c.y + 42} fontSize="9" fill="#475569">{c.attr || '（无属性）'}</text>
          <text x={c.x + 7} y={c.y + 69} fontSize="9" fill="#334155">{c.op}</text>
        </g>
      ))}

      {/* Step 2: Inheritance + Realization */}
      {step >= 2 && (
        <g>
          <line x1="70" y1="170" x2="70" y2="100" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#cls-tri)" />
          <text x="80" y="138" fontSize="9.5" fontWeight="700" fill="#4338ca">继承(实线)</text>

          <line x1="607" y1="170" x2="607" y2="100" stroke="#4338ca" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#cls-tri)" />
          <text x="617" y="138" fontSize="9.5" fontWeight="700" fill="#4338ca">实现(虚线)</text>
        </g>
      )}

      {/* Step 3: Composition (Filled Diamond) */}
      {step >= 3 && (
        <g>
          <polygon points="246,98 253,108 246,118 239,108" fill="#1e293b" stroke="#1e293b" strokeWidth="1.2" />
          <line x1="246" y1="118" x2="246" y2="170" stroke="#1e293b" strokeWidth="1.8" />
          <text x="235" y="114" textAnchor="end" fontSize="9" fontWeight="700" fill="#0f172a">1</text>
          <text x="235" y="164" textAnchor="end" fontSize="9" fontWeight="700" fill="#0f172a">1..*</text>
          <text x="256" y="138" fontSize="9.5" fontWeight="700" fill="#0f172a">组合(同生共死)</text>
        </g>
      )}

      {/* Step 4: Association + Dependency (订单 ┈> 优惠券计算器, matching Step 4 explanation!) */}
      {step >= 4 && (
        <g>
          <line x1="126" y1="58" x2="186" y2="58" stroke="#059669" strokeWidth="1.8" />
          <text x="133" y="50" fontSize="9" fontWeight="700" fill="#047857">1</text>
          <text x="166" y="50" fontSize="9" fontWeight="700" fill="#047857">0..*</text>
          <text x="156" y="73" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#047857">关联</text>

          <line x1="306" y1="58" x2="372" y2="58" stroke="#64748b" strokeWidth="1.7" strokeDasharray="5 3" markerEnd="url(#cls-dep)" />
          <text x="339" y="50" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#475569">依赖(最弱)</text>

          <rect x="14" y="258" width="672" height="22" rx="4" fill="#fffbeb" stroke="#fcd34d" />
          <text x="350" y="273" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400e">
            耦合强弱必背：继承 &gt; 实现 &gt; 组合(◆) &gt; 聚合(◇) &gt; 关联(—) &gt; 依赖(┈&gt;) ｜ 1:n 映射：1端主键入n端作外键
          </text>
        </g>
      )}
    </svg>
  );

  const renderStateSvg = () => (
    <svg viewBox="0 0 660 250" className="w-full h-auto select-none" role="img" aria-label="UML 状态图分步示范">
      <defs>
        <marker id="st-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#4338ca" />
        </marker>
        <marker id="st-arr-rose" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
        </marker>
      </defs>
      {/* Initial node */}
      <circle cx="34" cy="78" r="10" fill="#0f172a" />
      {[
        { x: 96, y: 54, label: '待支付', fill: '#eef2ff', stroke: '#4338ca' },
        { x: 274, y: 54, label: '待发货', fill: '#eef2ff', stroke: '#4338ca' },
        { x: 432, y: 54, label: '待收货', fill: '#eef2ff', stroke: '#4338ca' },
        { x: 432, y: 174, label: '已完成', fill: '#ecfdf5', stroke: '#059669' },
        { x: 96, y: 174, label: '已关闭', fill: '#fff1f2', stroke: '#e11d48' },
      ].map((s) => (
        <g key={s.label}>
          <rect x={s.x} y={s.y} width="96" height="46" rx="14" fill={s.fill} stroke={s.stroke} strokeWidth="2" />
          <text x={s.x + 48} y={s.y + 27} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">{s.label}</text>
        </g>
      ))}

      {/* Step 2: Main Flow */}
      {step >= 2 && (
        <g>
          <line x1="44" y1="78" x2="94" y2="78" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#st-arr)" />
          <line x1="192" y1="78" x2="272" y2="78" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#st-arr)" />
          <text x="232" y="64" textAnchor="middle" fontSize="9" fontWeight="700" fill="#312e81">支付成功 [库存足]</text>
          <text x="232" y="92" textAnchor="middle" fontSize="9" fill="#047857">/ 扣减库存</text>

          <line x1="370" y1="78" x2="430" y2="78" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#st-arr)" />
          <text x="400" y="69" textAnchor="middle" fontSize="9" fontWeight="700" fill="#312e81">商家发货</text>

          <line x1="480" y1="100" x2="480" y2="172" stroke="#4338ca" strokeWidth="1.8" markerEnd="url(#st-arr)" />
          <text x="518" y="140" fontSize="9" fontWeight="700" fill="#312e81">确认收货</text>
        </g>
      )}

      {/* Step 3: Exception / Timeout Branch */}
      {step >= 3 && (
        <g>
          <line x1="144" y1="100" x2="144" y2="172" stroke="#e11d48" strokeWidth="1.8" markerEnd="url(#st-arr-rose)" />
          <text x="218" y="138" textAnchor="middle" fontSize="9" fontWeight="700" fill="#be123c">超时30分或取消 / 释放库存</text>
        </g>
      )}

      {/* Step 4: Final Bullseye Node */}
      {step >= 4 && (
        <g>
          <circle cx="312" cy="197" r="12" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <circle cx="312" cy="197" r="6.5" fill="#0f172a" />
          <line x1="432" y1="197" x2="326" y2="197" stroke="#059669" strokeWidth="1.8" markerEnd="url(#st-arr)" />
          <line x1="192" y1="197" x2="298" y2="197" stroke="#e11d48" strokeWidth="1.8" markerEnd="url(#st-arr-rose)" />
        </g>
      )}
    </svg>
  );

  const renderActivitySvg = () => (
    <svg viewBox="0 0 660 310" className="w-full h-auto select-none" role="img" aria-label="UML 活动图：带泳道与并行分叉汇合">
      <defs>
        <marker id="act-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
        </marker>
      </defs>
      {/* Step 1: 3 Swimlanes */}
      {[
        { x: 14, w: 170, title: '泳道 1：客户' },
        { x: 184, w: 236, title: '泳道 2：订单与财务系统' },
        { x: 420, w: 226, title: '泳道 3：仓储与物流' },
      ].map((lane) => (
        <g key={lane.title}>
          <rect x={lane.x} y="10" width={lane.w} height="292" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x={lane.x} y="10" width={lane.w} height="26" fill="#eef2ff" stroke="#94a3b8" strokeWidth="1.4" />
          <text x={lane.x + lane.w / 2} y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">{lane.title}</text>
        </g>
      ))}
      <circle cx="99" cy="54" r="8" fill="#0f172a" />
      <line x1="99" y1="62" x2="99" y2="76" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
      <rect x="47" y="78" width="104" height="32" rx="14" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.8" />
      <text x="99" y="98" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">提交在线订单</text>

      {/* Step 2: Decision Diamond */}
      {step >= 2 && (
        <g>
          <line x1="151" y1="94" x2="236" y2="94" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <rect x="238" y="78" width="124" height="32" rx="14" fill="#ffffff" stroke="#4338ca" strokeWidth="1.8" />
          <text x="300" y="98" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">校验库存与余额</text>
          <line x1="300" y1="110" x2="300" y2="122" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          {/* Diamond */}
          <polygon points="300,124 316,138 300,152 284,138" fill="#fffbeb" stroke="#d97706" strokeWidth="1.8" />
          {/* [不通过] branch */}
          <line x1="284" y1="138" x2="152" y2="138" stroke="#e11d48" strokeWidth="1.5" markerEnd="url(#act-arr)" />
          <text x="220" y="133" textAnchor="middle" fontSize="9" fontWeight="700" fill="#be123c">[不通过]</text>
          <rect x="52" y="124" width="98" height="28" rx="12" fill="#fff1f2" stroke="#e11d48" strokeWidth="1.5" />
          <text x="101" y="142" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9f1239">提示下单失败</text>
        </g>
      )}

      {/* Step 3: Fork Bar + Concurrent Activities */}
      {step >= 3 && (
        <g>
          <line x1="316" y1="138" x2="412" y2="138" stroke="#059669" strokeWidth="1.6" />
          <text x="364" y="132" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">[校验通过]</text>
          <line x1="412" y1="138" x2="412" y2="156" stroke="#059669" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          {/* Thick Black FORK Bar */}
          <rect x="256" y="158" width="300" height="6" rx="2" fill="#0f172a" />
          <text x="562" y="164" fontSize="8.5" fontWeight="700" fill="#0f172a">分叉 Fork</text>

          {/* Left Parallel: 扣款与开票 */}
          <line x1="306" y1="164" x2="306" y2="182" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <rect x="242" y="184" width="128" height="32" rx="14" fill="#ecfdf5" stroke="#059669" strokeWidth="1.8" />
          <text x="306" y="204" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#065f46">扣款与开电子发票</text>

          {/* Right Parallel: 配货与打包 */}
          <line x1="518" y1="164" x2="518" y2="182" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <rect x="460" y="184" width="116" height="32" rx="14" fill="#ecfdf5" stroke="#059669" strokeWidth="1.8" />
          <text x="518" y="204" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#065f46">配货与打包出库</text>
        </g>
      )}

      {/* Step 4: Join Bar -> Ship -> Receive -> Final Bullseye */}
      {step >= 4 && (
        <g>
          <line x1="306" y1="216" x2="306" y2="232" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <line x1="518" y1="216" x2="518" y2="232" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          {/* Thick Black JOIN Bar */}
          <rect x="256" y="234" width="300" height="6" rx="2" fill="#0f172a" />
          <text x="562" y="240" fontSize="8.5" fontWeight="700" fill="#0f172a">汇合 Join</text>

          <line x1="518" y1="240" x2="518" y2="256" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <rect x="464" y="258" width="108" height="30" rx="14" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.8" />
          <text x="518" y="277" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">安排快递发货</text>

          <line x1="464" y1="273" x2="154" y2="273" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <rect x="52" y="258" width="100" height="30" rx="14" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.8" />
          <text x="102" y="277" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">确认收货</text>

          {/* Final bullseye */}
          <line x1="101" y1="152" x2="101" y2="198" stroke="#e11d48" strokeWidth="1.4" markerEnd="url(#act-arr)" />
          <line x1="101" y1="258" x2="101" y2="224" stroke="#334155" strokeWidth="1.6" markerEnd="url(#act-arr)" />
          <circle cx="101" cy="211" r="10" fill="#fff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="101" cy="211" r="5.5" fill="#0f172a" />
        </g>
      )}
    </svg>
  );

  const renderBlackboxVisual = () => (
    <div className="space-y-3">
      {/* Number line SVG for Boundary Value Analysis */}
      <svg viewBox="0 0 640 116" className="w-full h-auto select-none" role="img" aria-label="黑盒测试闭区间边界值数轴">
        <text x="16" y="22" fontSize="11" fontWeight="700" fill="#1e293b">选课门数 n ∈ [1, 5] 等价类与边界值数轴（闭区间上点有效、外离点无效）</text>
        <line x1="36" y1="64" x2="604" y2="64" stroke="#94a3b8" strokeWidth="2.2" />
        {/* Invalid Left */}
        <rect x="36" y="54" width="144" height="20" rx="4" fill="#ffe4e6" />
        <text x="108" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#be123c">无效类 (6): n &lt; 1</text>
        {/* Valid Middle */}
        <rect x="180" y="54" width="280" height="20" rx="4" fill="#d1fae5" />
        <text x="320" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#047857">有效类 (5): 1 ≤ n ≤ 5</text>
        {/* Invalid Right */}
        <rect x="460" y="54" width="144" height="20" rx="4" fill="#ffe4e6" />
        <text x="532" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#be123c">无效类 (7): n &gt; 5</text>

        {step >= 2 && [
          { x: 108, val: '0', tag: '外离点(无效)', color: '#e11d48' },
          { x: 184, val: '1', tag: '下上点(有效)', color: '#059669' },
          { x: 320, val: '3', tag: '内点(有效)', color: '#4338ca' },
          { x: 456, val: '5', tag: '上上点(有效)', color: '#059669' },
          { x: 532, val: '6', tag: '外离点(无效)', color: '#e11d48' },
        ].map((pt) => (
          <g key={pt.val}>
            <circle cx={pt.x} cy="64" r="6" fill={pt.color} stroke="#fff" strokeWidth="1.5" />
            <text x={pt.x} y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">{pt.val}</text>
            <text x={pt.x} y="103" textAnchor="middle" fontSize="8.8" fontWeight="600" fill={pt.color}>{pt.tag}</text>
          </g>
        ))}
      </svg>

      {/* Standard Test Case Table */}
      {step >= 3 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2">用例</th>
                <th className="px-3 py-2">用户名输入</th>
                <th className="px-3 py-2">选课门数 n</th>
                <th className="px-3 py-2">覆盖编号</th>
                <th className="px-3 py-2">预期输出（铁律检验）</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-emerald-50/40">
                <td className="px-3 py-1.5 font-bold text-emerald-700">T1</td>
                <td className="px-3 py-1.5 font-mono">stu2026 (7位)</td>
                <td className="px-3 py-1.5 font-mono">3</td>
                <td className="px-3 py-1.5">(1), (5)</td>
                <td className="px-3 py-1.5 text-emerald-700 font-semibold">成功（有效类合并覆盖）</td>
              </tr>
              <tr className="bg-emerald-50/40">
                <td className="px-3 py-1.5 font-bold text-emerald-700">T2 / T3</td>
                <td className="px-3 py-1.5 font-mono">abc123(6) / a1b2c3d4e5f6(12)</td>
                <td className="px-3 py-1.5 font-mono">1 / 5</td>
                <td className="px-3 py-1.5">上点边界</td>
                <td className="px-3 py-1.5 text-emerald-700 font-semibold">成功（双侧闭区间上点）</td>
              </tr>
              {step >= 4 && (
                <>
                  <tr className="bg-rose-50/30">
                    <td className="px-3 py-1.5 font-bold text-rose-700">T4</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">ab123 (5位)</td>
                    <td className="px-3 py-1.5 font-mono">3 (合法!)</td>
                    <td className="px-3 py-1.5">仅测 (2)</td>
                    <td className="px-3 py-1.5 text-rose-700">报错：用户名过短（单一覆盖！）</td>
                  </tr>
                  <tr className="bg-rose-50/30">
                    <td className="px-3 py-1.5 font-bold text-rose-700">T5</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">student202699 (13位)</td>
                    <td className="px-3 py-1.5 font-mono">3 (合法!)</td>
                    <td className="px-3 py-1.5">仅测 (3)</td>
                    <td className="px-3 py-1.5 text-rose-700">报错：用户名超长（单一覆盖！）</td>
                  </tr>
                  <tr className="bg-rose-50/30">
                    <td className="px-3 py-1.5 font-bold text-rose-700">T6</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">stu@#1 (含非法符)</td>
                    <td className="px-3 py-1.5 font-mono">3 (合法!)</td>
                    <td className="px-3 py-1.5">仅测 (4)</td>
                    <td className="px-3 py-1.5 text-rose-700">报错：含非法字符（单一覆盖！）</td>
                  </tr>
                  <tr className="bg-rose-50/30">
                    <td className="px-3 py-1.5 font-bold text-rose-700">T7</td>
                    <td className="px-3 py-1.5 font-mono">stu2026 (合法!)</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">0</td>
                    <td className="px-3 py-1.5">仅测 (6)</td>
                    <td className="px-3 py-1.5 text-rose-700">报错：门数低于下界（单一覆盖！）</td>
                  </tr>
                  <tr className="bg-rose-50/30">
                    <td className="px-3 py-1.5 font-bold text-rose-700">T8</td>
                    <td className="px-3 py-1.5 font-mono">stu2026 (合法!)</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">6</td>
                    <td className="px-3 py-1.5">仅测 (7)</td>
                    <td className="px-3 py-1.5 text-rose-700">报错：门数超过上界（单一覆盖！）</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderWhiteboxSvg = () => {
    const activeP = CFG_PATHS.find((p) => p.id === selectedCfgPath) || CFG_PATHS[0];
    const hasEdge = (u: number, v: number) =>
      step >= 4 && activeP.edges.some(([a, b]) => a === u && b === v);
    const hasNode = (n: number) => step >= 4 && activeP.nodes.includes(n);

    const nodes = [
      { id: 1, x: 95, y: 120, label: '1: A>1?', cond: true },
      { id: 2, x: 200, y: 56, label: '2: B==0?', cond: true },
      { id: 3, x: 300, y: 56, label: '3: X=X/A', cond: false },
      { id: 4, x: 325, y: 140, label: '4: A==2?', cond: true },
      { id: 5, x: 438, y: 196, label: '5: X>1?', cond: true },
      { id: 6, x: 492, y: 92, label: '6: X=X+1', cond: false },
      { id: 7, x: 590, y: 140, label: '7: return', cond: false },
    ];
    const edges: [number, number, string][] = [
      [1, 2, 'T'], [1, 4, 'F'], [2, 3, 'T'], [2, 4, 'F'], [3, 4, ''],
      [4, 6, 'T'], [4, 5, 'F'], [5, 6, 'T'], [5, 7, 'F'], [6, 7, ''],
    ];
    const nmap = Object.fromEntries(nodes.map((n) => [n.id, n]));

    return (
      <div className="space-y-3">
        <svg viewBox="0 0 650 245" className="w-full h-auto select-none" role="img" aria-label="白盒控制流图 CFG">
          <defs>
            <marker id="cfg-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
            </marker>
            <marker id="cfg-hi" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f46e5" />
            </marker>
          </defs>
          {step >= 2 && edges.map(([u, v, lbl]) => {
            const a = nmap[u];
            const b = nmap[v];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const x1 = a.x + (dx / len) * 24;
            const y1 = a.y + (dy / len) * 24;
            const x2 = b.x - (dx / len) * 26;
            const y2 = b.y - (dy / len) * 26;
            const hi = hasEdge(u, v);
            return (
              <g key={`${u}-${v}`}>
                <line
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={hi ? '#4f46e5' : '#94a3b8'}
                  strokeWidth={hi ? 2.6 : 1.5}
                  markerEnd={hi ? 'url(#cfg-hi)' : 'url(#cfg-a)'}
                />
                {lbl && (
                  <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 5} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={hi ? '#4338ca' : '#64748b'}>
                    {lbl}
                  </text>
                )}
              </g>
            );
          })}
          {nodes.map((nd) => {
            const hi = hasNode(nd.id);
            return (
              <g key={nd.id}>
                <ellipse
                  cx={nd.x} cy={nd.y} rx="32" ry="19"
                  fill={hi ? '#4f46e5' : nd.cond ? '#eef2ff' : '#ffffff'}
                  stroke={hi ? '#312e81' : nd.cond ? '#4338ca' : '#475569'}
                  strokeWidth={hi ? 2.4 : 1.7}
                />
                <text x={nd.x} y={nd.y + 3.5} textAnchor="middle" fontSize="9.2" fontWeight="700" fill={hi ? '#ffffff' : '#0f172a'}>
                  {nd.label}
                </text>
              </g>
            );
          })}
          {step >= 3 && (
            <g>
              <rect x="14" y="218" width="622" height="22" rx="5" fill="#ecfdf5" stroke="#6ee7b7" />
              <text x="325" y="233" textAnchor="middle" fontSize="10" fontWeight="700" fill="#065f46">
                三公式互验：E - N + 2 = 10 - 7 + 2 = 5 ｜ 判定点 P + 1 = 4 + 1 = 5 ｜ 区域数 R = 5（100% 吻合！）
              </text>
            </g>
          )}
        </svg>

        {step >= 4 && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {CFG_PATHS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedCfgPath(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    selectedCfgPath === p.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="rounded-lg bg-indigo-50/70 border border-indigo-200 px-3 py-2 text-xs text-indigo-950">
              <strong>当前高亮测试用例：</strong> {activeP.sample} · <span className="text-indigo-700">{activeP.note}</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderDesignSvg = () => (
    <svg viewBox="0 0 660 270" className="w-full h-auto select-none" role="img" aria-label="变换型 DFD 转 SC 系统结构图">
      <defs>
        <marker id="sc-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
        </marker>
      </defs>
      {/* Level 0: Root Controller */}
      <rect x="242" y="14" width="176" height="36" rx="4" fill="#4338ca" stroke="#312e81" strokeWidth="1.8" />
      <text x="330" y="36" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#ffffff">监控系统主控模块</text>

      {/* Step 2: Level 1 (Input / Transform / Output) */}
      {step >= 2 && (
        <g>
          {[
            { x: 46, y: 92, w: 132, title: '取得合法监测数据', sub: '输入分支主控' },
            { x: 264, y: 92, w: 132, title: '异常分析与决策', sub: '变换中心主控' },
            { x: 482, y: 92, w: 132, title: '输出告警信息', sub: '输出分支主控' },
          ].map((m) => (
            <g key={m.title}>
              <line x1="330" y1="50" x2={m.x + m.w / 2} y2={m.y} stroke="#334155" strokeWidth="1.6" />
              <rect x={m.x} y={m.y} width={m.w} height="40" rx="4" fill="#eef2ff" stroke="#4338ca" strokeWidth="1.8" />
              <text x={m.x + m.w / 2} y={m.y + 18} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1e293b">{m.title}</text>
              <text x={m.x + m.w / 2} y={m.y + 32} textAnchor="middle" fontSize="8.8" fill="#4338ca">{m.sub}</text>
            </g>
          ))}
        </g>
      )}

      {/* Step 3: Level 2 ("入逆出顺") + Data Coupling Open-Circle Arrows */}
      {step >= 3 && (
        <g>
          {[
            { px: 112, x: 18, y: 178, w: 88, title: '采集信号' },
            { px: 112, x: 118, y: 178, w: 88, title: '滤波与转换' },
            { px: 330, x: 274, y: 178, w: 112, title: '阈值判定规则' },
            { px: 548, x: 454, y: 178, w: 92, title: '格式化报文' },
            { px: 548, x: 556, y: 178, w: 92, title: '推送告警渠道' },
          ].map((c) => (
            <g key={c.title}>
              <line x1={c.px} y1="132" x2={c.x + c.w / 2} y2={c.y} stroke="#64748b" strokeWidth="1.5" />
              <rect x={c.x} y={c.y} width={c.w} height="34" rx="4" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
              <text x={c.x + c.w / 2} y={c.y + 21} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">{c.title}</text>
            </g>
          ))}
          {/* Data coupling badges cleanly positioned off the diagonal line */}
          <circle cx="174" cy="70" r="3.5" fill="#ffffff" stroke="#059669" strokeWidth="1.5" />
          <line x1="178" y1="68" x2="200" y2="57" stroke="#059669" strokeWidth="1.4" markerEnd="url(#sc-arr)" />
          <rect x="44" y="54" width="122" height="17" rx="4" fill="#ecfdf5" stroke="#a7f3d0" />
          <text x="105" y="66" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#047857">合法数据(○→数据耦合)</text>
        </g>
      )}

      {/* Step 4: SOLID & Strategy Pattern Note */}
      {step >= 4 && (
        <g>
          <rect x="18" y="232" width="628" height="28" rx="5" fill="#fffbeb" stroke="#fcd34d" />
          <text x="332" y="250" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#92400e">
            口诀：入逆出顺 ｜ 高内聚「偶逻时过通顺功」｜ 低耦合「非数特控外公内」｜ 多推送渠道用策略模式(Strategy)满足开闭原则(OCP)
          </text>
        </g>
      )}
    </svg>
  );

  const renderVisual = () => {
    switch (topic.key) {
      case 'dfd': return renderDfdSvg();
      case 'usecase': return renderUseCaseSvg();
      case 'sequence': return renderSequenceSvg();
      case 'class': return renderClassSvg();
      case 'state': return renderStateSvg();
      case 'activity': return renderActivitySvg();
      case 'blackbox': return renderBlackboxVisual();
      case 'whitebox': return renderWhiteboxSvg();
      case 'design': return renderDesignSvg();
    }
  };

  return (
    <div className="space-y-4">
      {/* Optional Top Topic Selector (hidden when driven by left sidebar) */}
      {!hideTopicTabs && (
        <div className="flex flex-wrap gap-1.5 bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
          {SE_NINE_TOPICS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setCurrentKey(t.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                t.key === topic.key
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t.indexLabel} · {t.shortTitle}
            </button>
          ))}
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-bold">
                {topic.indexLabel}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">{topic.fullTitle}</h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              老师原版课件：{topic.pptRef}（已提取 {teacherSlides.length} 页原版例题高清图）
            </p>
          </div>

          {/* Primary Mode Toggle: Teacher Original Slides vs Interactive Schematic */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => setVisualMode('slides')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                visualMode === 'slides'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              老师课件原图（{teacherSlides.length}页）
            </button>
            <button
              type="button"
              onClick={() => setVisualMode('interactive')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                visualMode === 'interactive'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              分步交互示意
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Dedicated 1-to-1 Video Tutorial Bar for THIS Diagram Type */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF9F6] border border-stone-200/90 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-stone-700 min-w-0">
              <Video className="w-3.5 h-3.5 text-stone-400 shrink-0" />
              <span className="font-medium shrink-0 text-stone-900">配套视频：</span>
              <span className="truncate text-stone-600">{topicVideo.label}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`https://search.bilibili.com/all?keyword=${encodeURIComponent(topicVideo.bilibiliQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                B 站画法
                <ExternalLink className="w-3 h-3 text-stone-400" />
              </a>
              <a
                href={`https://www.douyin.com/search/${encodeURIComponent(topicVideo.douyinQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-medium transition"
              >
                抖音速懂
                <ExternalLink className="w-3 h-3 text-stone-400" />
              </a>
            </div>
          </div>

          {/* PRIMARY MODE: Authentic Teacher PDF Example Slides + 1-Click Jump */}
          {visualMode === 'slides' && activeSlide && (
            <div className="rounded-xl border border-stone-200/90 bg-white p-4 space-y-3.5">
              {/* Top Slide Title + Jump-to-Deck Action */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[11px] font-medium shrink-0">
                    {activeSlide.badge}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-stone-900">
                    {renderInlineRichText(activeSlide.title)}
                  </span>
                  <span className="text-[11px] font-mono text-stone-600 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded tabular-nums">
                    {activeSlide.deckLabel} · P{activeSlide.page}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onJumpToSlide && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToSlide(
                          activeSlide.deckId,
                          activeSlide.page,
                          `${activeSlide.deckLabel} P${activeSlide.page}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium transition cursor-pointer tabular-nums"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      定位课件 P{activeSlide.page}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={activeSlideIdx <= 0}
                    onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                    className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
                    title="上一张课件例题"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium text-stone-500 px-1 tabular-nums">
                    {activeSlideIdx + 1}/{teacherSlides.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= teacherSlides.length - 1}
                    onClick={() =>
                      setActiveSlideIdx((i) => Math.min(teacherSlides.length - 1, i + 1))
                    }
                    className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 disabled:opacity-35 cursor-pointer"
                    title="下一张课件例题"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Teacher Original PDF Slide HD Image */}
              <div
                onClick={() => setLightboxOpen(true)}
                className="group relative rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm cursor-zoom-in"
              >
                <img
                  src={assetUrl(activeSlide.imgUrl)}
                  alt={`${activeSlide.deckLabel} 第 ${activeSlide.page} 页：${activeSlide.title}`}
                  className="w-full h-auto block"
                />
                <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold group-hover:bg-indigo-600 transition">
                  <ZoomIn className="w-3.5 h-3.5" />
                  点击全屏放大原图
                </div>
              </div>

              {/* Slide Thumbnail / Quick Switcher Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {teacherSlides.map((sl, idx) => {
                  const isSelected = idx === activeSlideIdx;
                  return (
                    <button
                      key={`${sl.deckId}-${sl.page}`}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`shrink-0 w-36 text-left rounded-xl border p-1.5 transition cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100 border border-slate-100">
                        <img
                          src={assetUrl(sl.imgUrl)}
                          alt={`P${sl.page}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-slate-900/80 text-white text-[9.5px] font-mono font-bold">
                          P{sl.page}
                        </span>
                      </div>
                      <div className="mt-1 text-[10.5px] font-semibold text-slate-800 line-clamp-1">
                        {sl.badge}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Plain-Chinese Dissection Anchored to THIS Exact Teacher Slide */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                  照着这张原版课件图怎么看 / 怎么画（P{activeSlide.page} 逐点拆解）：
                </div>
                <ul className="space-y-1.5 text-xs sm:text-[13px] text-slate-800 leading-relaxed">
                  {activeSlide.walkthrough.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-2 shrink-0" />
                      <span>{renderInlineRichText(line)}</span>
                    </li>
                  ))}
                </ul>
                <div className="text-xs font-semibold text-indigo-800 bg-white/95 border border-amber-200 rounded-lg px-3 py-1.5">
                  考场必背得分点：{renderInlineRichText(activeSlide.examTip)}
                </div>
              </div>
            </div>
          )}

          {/* SECONDARY MODE: Interactive 4-Step Schematic Canvas */}
          {visualMode === 'interactive' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  交互式 4 步手绘演示（可点击每步或自动播放）
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlaying(false);
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    disabled={step <= 1}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="上一步"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold text-indigo-700 px-2">第 {step} / 4 步</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlaying(false);
                      setStep((s) => Math.min(4, s + 1));
                    }}
                    disabled={step >= 4}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    title="下一步"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (autoPlaying) setAutoPlaying(false);
                      else {
                        if (step >= 4) setStep(1);
                        setAutoPlaying(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {autoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {autoPlaying ? '暂停' : '分步演示'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlaying(false);
                      setStep(1);
                    }}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="回到第 1 步"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Step Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {topic.steps.map((st, idx) => {
                  const n = idx + 1;
                  const active = n === step;
                  const done = n < step;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setStep(n);
                      }}
                      className={`text-left px-3 py-2 rounded-xl border text-xs transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : done
                          ? 'bg-indigo-50/70 text-indigo-900 border-indigo-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold">Step {n}</div>
                      <div className={`line-clamp-2 mt-0.5 text-[11px] leading-snug ${active ? 'text-indigo-100' : 'text-slate-600'}`}>
                        {st.title}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* SVG / Table */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-3 overflow-x-auto">
                {renderVisual()}
              </div>

              {/* Active Step Guide */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                  第 {step} 步画法详解：{currentStep.title}
                </div>
                <p className="text-xs sm:text-[13px] text-slate-800 leading-relaxed">
                  {renderInlineRichText(currentStep.detail)}
                </p>
                <div className="text-xs font-semibold text-indigo-800 bg-white/90 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                  核心规范：{renderInlineRichText(currentStep.keyRule)}
                </div>
              </div>
            </div>
          )}

          {/* MODE-SPECIFIC EXAM GUIDES — Strictly separated so teacher slide cases NEVER mix with our custom practice stems! */}
          {visualMode === 'slides' && teacherPlaybook ? (
            <div className="space-y-4">
              {/* Row 1: 题型识别标志 + 老师原题拆解 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    ① 题型识别标志（看到啥关键词就画这图）
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {teacherPlaybook.triggers.map((tr, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                        <span>{renderInlineRichText(tr)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-200/70 space-y-1">
                    <div className="text-[11px] font-bold text-indigo-800">③ 必背图符 / 公式模板：</div>
                    <div className="font-mono text-[11.5px] text-indigo-950 bg-indigo-50/80 border border-indigo-200/80 rounded-lg px-2.5 py-2 whitespace-pre-wrap leading-relaxed">
                      {teacherPlaybook.templateBox}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                    <BookOpenCheck className="w-3.5 h-3.5 text-indigo-600" />
                    ② 老师课件原题拆解 · {teacherPlaybook.teacherCaseName}
                  </div>
                  <div className="space-y-1.5">
                    {teacherPlaybook.teacherCaseBreakdown.map((row, idx) => (
                      <div key={idx} className="text-xs bg-white/95 rounded-lg border border-indigo-100 px-3 py-1.5 leading-relaxed">
                        <span className="font-semibold text-slate-900">「{renderInlineRichText(row.item)}」</span>
                        <span className="text-indigo-700"> → {renderInlineRichText(row.mapTo)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: 标准解题/画图步骤（直接给操作，不废话） */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/45 p-4 space-y-2">
                <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-emerald-600" />
                  ④ 考场标准画图步骤（按顺序一步步操作，直接拿满分）
                </div>
                <div className="space-y-1.5">
                  {teacherPlaybook.standardSteps.map((st, idx) => (
                    <div key={idx} className="text-xs sm:text-[13px] text-slate-800 bg-white/95 rounded-lg border border-emerald-200/70 px-3 py-2 leading-relaxed">
                      {renderInlineRichText(st)}
                    </div>
                  ))}
                </div>
              </div>

              {/* Row 3: 【注意】变种躲坑 */}
              <div className="rounded-xl border border-rose-200/80 bg-rose-50/45 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  ⑤ 变种躲坑（换场景 / 改数据时最易扣分处）
                </div>
                <ul className="space-y-1 text-xs text-slate-800 leading-relaxed">
                  {teacherPlaybook.watchouts.map((w, i) => (
                    <li key={i}>{renderInlineRichText(w)}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Interactive Mode ONLY: Paired Practice Problem Stem + Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <FileText className="w-3.5 h-3.5 text-indigo-600" />
                    本站分步演示配套练手题 · {topic.problemTitle}
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {topic.problemStem}
                  </p>
                </div>

                <div className="lg:col-span-6 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                    <BookOpenCheck className="w-3.5 h-3.5 text-indigo-600" />
                    本练手题审题拆解（对应上方 4 步交互图）
                  </div>
                  <div className="space-y-1.5">
                    {topic.analysisBreakdown.map((row, idx) => (
                      <div key={idx} className="text-xs bg-white/90 rounded-lg border border-indigo-100 px-2.5 py-1.5 leading-relaxed">
                        <span className="font-semibold text-slate-900">「{renderInlineRichText(row.clause)}」</span>
                        <span className="text-indigo-700"> → {renderInlineRichText(row.mapping)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  考场致命红线（严防丢分）
                </div>
                <ul className="space-y-1 text-xs text-slate-700 leading-relaxed">
                  {topic.pitfalls.map((p, i) => (
                    <li key={i}>• {renderInlineRichText(p)}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen HD Teacher Slide Lightbox */}
      {lightboxOpen && activeSlide && (
        <div
          data-modal-open="true"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="max-w-6xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-bold truncate">
                {activeSlide.deckLabel} · P{activeSlide.page} — {activeSlide.title.replace(/`/g, '')}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onJumpToSlide && (
                  <button
                    type="button"
                    onClick={() => {
                      setLightboxOpen(false);
                      onJumpToSlide(
                        activeSlide.deckId,
                        activeSlide.page,
                        `${activeSlide.deckLabel} P${activeSlide.page}`
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold cursor-pointer"
                  >
                    定位至原课件 P{activeSlide.page}
                  </button>
                )}
                <button
                  type="button"
                  disabled={activeSlideIdx <= 0}
                  onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  上一张
                </button>
                <button
                  type="button"
                  disabled={activeSlideIdx >= teacherSlides.length - 1}
                  onClick={() =>
                    setActiveSlideIdx((i) => Math.min(teacherSlides.length - 1, i + 1))
                  }
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs disabled:opacity-40 cursor-pointer"
                >
                  下一张
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 transition cursor-pointer"
                  aria-label="关闭大图"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 max-h-[82vh] overflow-auto flex items-center justify-center p-2">
              <img
                src={assetUrl(activeSlide.imgUrl)}
                alt={`${activeSlide.deckLabel} 第 ${activeSlide.page} 页`}
                className="max-w-full max-h-[78vh] object-contain rounded shadow"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
