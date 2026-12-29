# 开放课程包转换协议 v1.1（`study-course-package/v1`）

本协议用于在**不修改网站代码、无需网站内置 AI** 的前提下，让任意本地或网页 AI（如 DeepSeek、豆包、ChatGPT、Claude、Kimi、本地 Ollama、Cursor、Antigravity 等）将你的课件、笔记、历年真题与配图转换为**可直接一键导入复习站的标准文件**。

---

## 一、两种导入形态 & 配图裁剪闭环

1. **单文件 `.json`（适合网页版 AI 直接输出）**
   - 直接输出标准 JSON（网站支持直接粘贴 AI 回复全文，自动剥离 ```` ```json ```` 围栏、自动抢救未双写的 LaTeX 反斜杠并兼容 `\(...\)` / `\[...\]` 定界符）。
   - 如果题目含图（受力图、电路图、拓扑图、函数图像）：先导入纯文字 JSON，再在网站题目右上角点 **「裁切配图」**，直接 `Ctrl+V` 粘贴整页试卷截图、鼠标框选即可自动加白边 + 2px 边缘防截断检测并离线绑定到题目！
2. **完整 `.zip` 课程包（适合本地 AI Agent 批量裁图 / 同学分享）**
   - 配套脚本 `course_pack_helper.py`（可在网站「导入课程 → AI 转换协议」免费下载）提供 4 条命令：
     ```bash
     # 1. PDF 整页渲染为 200 DPI 高清 PNG
     python course_pack_helper.py render-pdf exam.pdf --out ./pages --dpi 200

     # 2. 安全裁图（自动加纯白留白 + 2px 边缘防切字检测）
     python course_pack_helper.py crop-safe ./pages/page_01.png --box 120,300,980,760 --out ./pack/images/fig-01.png --pad 18

     # 3. 协议与双模式答案体检（查未闭合$、控字符吞字、缺图、选项答案对齐）
     python course_pack_helper.py validate ./pack

     # 4. 校验通过后一键打包为可直接导入网站的 .zip
     python course_pack_helper.py pack-zip ./pack --out my-course-v1.zip
     ```
   - `.zip` 目录结构：
     ```text
     my-course-v1.zip
     ├── manifest.json   # 课程元信息（id、name、shortName、bigTopicCategories 等）
     ├── course.json     # 可选：精讲资料包 { courseId, courseName, docs: [...] }
     ├── quizzes.json    # 可选：题库分片 { courseId, questions: [...] }
     ├── videos.json     # 可选：专题视频 { courseId, items: [...] }
     └── images/         # 可选：配图（JSON 中写 "images/fig-01.png"）
     ```

---

## 二、完整「详解版 + 速通版」双模式答案规范（v1.1 核心要求）

复习站每道题都支持一键切换 **「详解版（保姆级）」** 与 **「速通版（考场秒杀）」**，请务必按题型填齐对应字段：

### 1. 客观题（`单选` / `多选` / `判断` / `填空`）
```json
{
  "id": "la-ch01-01",
  "chapter": "第1章 行列式与矩阵运算",
  "knowledgePoint": "数乘与伴随矩阵行列式",
  "type": "单选",
  "sourceTag": "往年真题专栏",
  "schoolBadge": "2023-2024 真题 · 第1题",
  "stem": "设 $A$ 为 $3$ 阶方阵，且 $|A| = 2$，则 $|2A^*| = $（ ）。",
  "options": ["A. $8$", "B. $16$", "C. $32$", "D. $64$"],
  "correctAnswer": "C. $32$",
  "analysis": "【详解版】因为 $A$ 为 $3$ 阶方阵（$n=3$），所以 $|2A^*|=2^3|A^*|=8|A|^{3-1}=8\\times 2^2=32$。",
  "examMode": {
    "kind": "objective",
    "shortAnswer": "C",
    "oneLineReason": "【速通版】$|2A^*|=2^3|A|^2=32$。",
    "optionReasons": [
      { "letter": "A", "isCorrect": false, "reason": "漏了阶数 $3$ 次方，错算成 $2|A|^2=8$" },
      { "letter": "B", "isCorrect": false, "reason": "把 $|A^*|$ 错当成 $|A|$" },
      { "letter": "C", "isCorrect": true, "reason": "$2^3\\times 2^2=32$，正确" },
      { "letter": "D", "isCorrect": false, "reason": "把 $|A^*|$ 错记成 $|A|^3$" }
    ],
    "quickTrick": "先提常数 $k^n$，再换伴随 $|A|^{n-1}$！",
    "watchout": "第一秒先圈出矩阵阶数 $n$！"
  }
}
```

### 2. 综合大题与计算题（`综合大题` / `简答`）
```json
{
  "id": "la-ch02-big-01",
  "chapter": "第2章 特征值与相似对角化",
  "knowledgePoint": "实对称矩阵正交相似对角化",
  "type": "综合大题",
  "sourceTag": "往年真题专栏",
  "schoolBadge": "2023-2024 真题 · 第15题",
  "stem": "已知实对称矩阵 $A = \\begin{pmatrix}2 & 1 \\\\ 1 & 2\\end{pmatrix}$，求正交矩阵 $Q$ 使 $Q^T A Q = \\Lambda$。",
  "correctAnswer": "$\\Lambda=\\operatorname{diag}(3,1)$，$Q=\\frac{1}{\\sqrt{2}}\\begin{pmatrix}1&1\\\\1&-1\\end{pmatrix}$",
  "analysis": "【详解版】第一步求特征值…第二步求特征向量…第三步单位化拼成 $Q$。",
  "formulaGuide": {
    "why": "题干给实对称矩阵并求正交阵 $Q$，直接套实对称矩阵正交对角化四步法。",
    "formula": "$$|\\lambda E - A|=0 \\implies (\\lambda_i E - A)x=0 \\implies q_i = \\frac{\\alpha_i}{\\|\\alpha_i\\|}$$",
    "variables": [
      { "symbol": "$A$", "value": "2阶实对称阵", "source": "given", "meaning": "题干明给矩阵" },
      { "symbol": "$\\lambda_1,\\lambda_2$", "value": "$3, 1$", "source": "derived", "meaning": "解特征方程一步得出" },
      { "symbol": "$q_1 \\perp q_2$", "value": "自动正交", "source": "constant", "meaning": "实对称矩阵不同特征值的特征向量天然正交" }
    ]
  },
  "examMode": {
    "kind": "big",
    "shortAnswer": "$\\Lambda=\\operatorname{diag}(3,1)$，$Q=\\frac{1}{\\sqrt{2}}\\begin{pmatrix}1&1\\\\1&-1\\end{pmatrix}$",
    "oneLineReason": "算特征值 3,1 → 求基础解系 → 单位化拼 Q。",
    "triggers": ["实对称矩阵", "求正交矩阵 Q", "Q^T A Q = 对角阵"],
    "steps": ["解特征方程得 3, 1", "求对应基础解系", "单位化按列拼成 Q"],
    "template": "① 解特征方程；② 解齐次方程得基础解系；③ 重根施密特正交化；④ 单位化拼 Q。",
    "watchout": "$Q$ 的列顺序必须与 $\\Lambda$ 对角元顺序严格一致！"
  }
}
```
- `formulaGuide.variables[].source` 三种标准标签：
  - `"given"` → 显示绿色徽章 **「题干明给」**
  - `"derived"` → 显示琥珀徽章 **「一步换算」**
  - `"constant"` → 显示玫红徽章 **「隐藏常量」**

---

## 三、`guides`（精讲资料）与 `videos`（专题视频）

- `guides`：数组，每个文档包含 `id`、`shortLabel`、`role`、`chapters[].sections[].blocks[]`，支持 5 种块：`callout`、`h3`、`p`、`table`、`img`。
- `videos`：数组，每条含 `chapter`、`tag`、`title`、`keywords[]`、`bilibiliQuery`、`douyinQuery`、`tip`。
- **自动分类机制**：
  - `chapter` 自动构建「按章节」树；
  - `schoolBadge` 含年份（如 `2023-2024 真题`、`2024 期末真题`）自动启用「按套卷」视图；
  - 若省略 `bigTopicCategories`，所有 `综合大题` 自动按章节聚类成压轴大题专项；
  - 题量过大可分批生成（保持相同 `course.id`），在网站导入时选 **「合并追加」**。

---

## 四、公式与质量红线

1. 数学公式优先使用 `$...$`（行内）与 `$$...$$`（独立）；网站同时兼容 `\(...\)` 与 `\[...\]`。
2. JSON 中所有 LaTeX 反斜杠应双写（如 `"$\\frac{1}{2}$"` 写成 `"$\\frac{1}{2}$"` 的 JSON 转义 `"$\\\\frac{1}{2}$"`）；网站导入器内置反斜杠抢救，但仍建议遵守标准 JSON 转义。
3. `chapter`、`knowledgePoint`、`shortLabel`、`videos[].title` 禁止出现 `###` 或 `**`。
4. 所有计算题务必先代入验算，确保唯一正确选项与解析零矛盾。
