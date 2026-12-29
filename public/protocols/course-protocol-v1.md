# 开放课程包转换协议（`study-course-package/v1`）

本协议用于在**不修改网站代码、无需网站内置 AI** 的前提下，让任意本地或网页 AI（如 DeepSeek、豆包、ChatGPT、Claude、Kimi、本地 Ollama、Cursor 等）将你的课件、笔记、历年真题、公式表转换为**可直接一键导入复习站的标准文件**。

导入后，系统会自动将习题按 **章节 / 套卷年份 / 来源 / 题型 / 压轴大题专项** 分类，并将精讲资料自动生成目录树、KaTeX 公式排版与全文检索，所有数据仅保存在你自己浏览器的本地 IndexedDB 中，可离线使用并一键导出 `.zip` 分享给同学。

---

## 一、支持两种导入格式

1. **单文件 `.json`（推荐用于网页版 AI 直接输出）**
   - 直接把下方的标准 JSON 结构输出即可，网站也支持**直接粘贴 AI 回复全文**（会自动剥离 ```` ```json ... ``` ```` 代码块）。
   - 如果题目过多（例如一次生成不完），可以分批生成多个 JSON，导入时选择 **「合并追加到已有本地课程」**。
2. **完整 `.zip` 课程包（推荐用于含配图课程或同学间分享）**
   - 目录结构：
     ```text
     my-course.zip
     ├── manifest.json   # 课程元信息（id、name、shortName、bigTopicCategories 等）
     ├── course.json     # 可选：精讲资料包 { courseId, courseName, docs: [...] }
     ├── quizzes.json    # 可选：题库分片 { courseId, questions: [...] }
     ├── videos.json     # 可选：专题视频 { courseId, items: [...] }
     └── images/         # 可选：题干/资料引用的配图（png/jpg/webp/svg）
         ├── fig-01.png
         └── fig-02.png
     ```
   - 配图在 JSON 中统一写相对路径 `"images/fig-01.png"`，导入时会自动绑定为本地离线图片。

---

## 二、单文件 `.json` 协议结构（`study-course-package/v1`）

### 1. 顶层字段

```json
{
  "protocol": "study-course-package/v1",
  "course": {
    "id": "linear-algebra",
    "name": "线性代数",
    "shortName": "线代",
    "searchPlaceholder": "矩阵 / 秩 / 特征值 / 二次型",
    "bigTopicCategories": [
      {
        "label": "1. 行列式与矩阵求逆",
        "keywords": ["行列式", "伴随矩阵", "逆矩阵"]
      }
    ]
  },
  "guides": [ /* 精讲资料数组，可省略 */ ],
  "questions": [ /* 习题数组，可省略 */ ],
  "videos": [ /* 专题视频数组，可省略 */ ]
}
```

- `course.id`：英文/数字/连字符唯一标识（如 `linear-algebra`、`prob`、`compiler`），不可与内置课程冲突。
- `course.name`：课程全称；`shortName`：简短显示名（2–5字）。
- `guides` 与 `questions` **至少提供其中一项**即可导入。
- `bigTopicCategories` **可省略**：若存在 `综合大题` 且未填写此项，网站导入器会**自动按章节与考点聚类生成大题专项分类**。

---

### 2. `questions`（习题数组）字段规范

| 字段 | 是否必填 | 说明 |
|---|---|---|
| `id` | 建议填写（省略则自动生成） | 题目唯一 ID，如 `"la-ch01-mcq-01"` |
| `chapter` | 必填 | 标准章节名，如 `"第1章 行列式"`（用于自动按章节分组） |
| `knowledgePoint` | 必填 | 简短考点标题（不含 `#` 或 `**`），如 `"克莱姆法则与余子式"` |
| `type` | 必填 | 六选一：`"单选"` / `"多选"` / `"填空"` / `"判断"` / `"简答"` / `"综合大题"` |
| `sourceTag` | 选填（默认 `"考点模拟练习"`） | 可选：`"往年真题专栏"` / `"官方考纲母题"` / `"经典教材母题"` / `"老师作业原题"` / `"考点模拟练习"` |
| `schoolBadge` | 选填 | 副标签；若包含年份如 `"2023-2024 真题 · 第1题"` 或 `"2024 期末真题 · #3"`，网站会自动开启并归入 **「按套卷」** 视图！ |
| `stem` | 必填 | 题干，支持行内数学公式 `$...$` 与独立公式 `$$...$$` |
| `options` | 单选/多选必填 | 选项数组，如 `["A. 0", "B. 1", "C. 2", "D. -1"]` |
| `correctAnswer` | 必填 | 标准答案（单选题可写完整选项 `"B. 1"` 或字母 `"B"`，导入器会自动对齐） |
| `analysis` | 必填 | 零跳步详细解析，支持 `$...$` 与 `$$...$$` |
| `stemImages` / `answerImages` | 选填 | 配图数组 `[{"src": "images/fig1.png", "caption": "图注"}]` |
| `examMode` | 强烈推荐 | 速通模式数据：客观题 `{ "kind": "objective", "shortAnswer": "B", "oneLineReason": "...", "quickTrick": "..." }`；大题 `{ "kind": "big", "shortAnswer": "...", "oneLineReason": "...", "template": "...", "steps": ["..."], "watchout": "..." }` |
| `formulaGuide` | 选填（计算题推荐） | `{ "why": "为什么选该公式", "formula": "$$...$$", "variables": [{"symbol": "$A$", "value": "...", "meaning": "..."}] }` |

---

### 3. `guides`（精讲资料数组）字段规范

每份资料为一个对象，包含 `chapters` → `sections` → `blocks` 三层结构：

```json
{
  "id": "la-guide-core",
  "shortLabel": "★ 线性代数核心公式与题型速查",
  "role": "核心专题",
  "note": "覆盖行列式、矩阵、向量组、特征值与二次型高频考法",
  "chapters": [
    {
      "id": "ch1",
      "title": "第1章 行列式与矩阵运算",
      "sections": [
        {
          "id": "ch1-s1",
          "title": "1.1 行列式降阶与性质秒杀",
          "blocks": [
            { "type": "callout", "title": "考场识别信号", "text": "出现爪型、三对角或行和相等行列式时，优先化为上三角或提公因式。" },
            { "type": "h3", "text": "核心公式表" },
            {
              "type": "table",
              "rows": [
                ["性质", "公式", "避坑提醒"],
                ["转置不变", "$|A^T| = |A|$", "行变换与列变换完全等价"],
                ["数乘行列式", "$|kA| = k^n |A|$", "千万别漏 $n$ 次方！"]
              ]
            },
            { "type": "p", "text": "对于 $n$ 阶方阵，若 $|A| \\neq 0$，则 $A^{-1} = \\frac{1}{|A|}A^*$。" }
          ]
        }
      ]
    }
  ]
}
```

支持的 `blocks[].type` 共 5 种：
- `"h3"`：小节子标题（`text`）
- `"p"`：正文段落（`text`，支持 `\n` 分段、项目符号 `• `、行内与块级 KaTeX 公式）
- `"callout"`：高亮重点提示框（`title` + `text`）
- `"table"`：结构化表格（`rows: string[][]`，第一行为表头）
- `"img"`：配图（`src: "images/xxx.png"`）

---

### 4. `videos`（专题视频数组，可选）

```json
[
  {
    "chapter": "第1章 行列式",
    "tag": "专题 01",
    "title": "行列式展开、爪型行列式与范德蒙德速算",
    "keywords": ["余子式", "爪型行列式", "范德蒙德"],
    "bilibiliQuery": "宋浩 线性代数 行列式 经典例题",
    "douyinQuery": "线性代数 行列式 计算技巧",
    "tip": "行和相等先全加到第一列提公因式，再消成上三角。"
  }
]
```

---

## 三、公式与转义红线（务必提醒 AI 遵守）

1. **严格合法 JSON**：JSON 字符串内所有 LaTeX 反斜杠必须双写（例如 `"$\\frac{1}{2}$"`、`"\\det(A)"`），不要出现未转义换行或末尾多余逗号。
2. **数学公式必须用 `$` 包裹**：行内用 `$...$`，独立公式用 `$$...$$`，不要裸写 `\frac`、`\int`、`\sum`。
3. **标题类字段保持纯文本**：`chapter`、`knowledgePoint`、`shortLabel`、`videos[].title` 不要出现 `###` 或 `**`。
4. **题干与答案独立验算**：计算题请让 AI 逐步代入验算后再输出，保证单选题仅有一个唯一正确选项。
