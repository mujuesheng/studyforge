export type AIProviderType = 'none' | 'ollama' | 'gemini' | 'openai';

export interface AIConfig {
  provider: AIProviderType;
  // Local Ollama
  ollamaBaseUrl: string; // proxied via /api/ollama by default
  ollamaModel: string;
  // Official Google Gemini API
  geminiApiKey: string;
  geminiModel: string;
  // OpenAI-compatible (DeepSeek / Qwen / SiliconFlow / OpenAI)
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
}

const STORAGE_KEY = 'study_quiz_ai_config_v1';

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'none',
  ollamaBaseUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'qwen2.5:7b',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  openaiBaseUrl: 'https://api.deepseek.com/v1',
  openaiApiKey: '',
  openaiModel: 'deepseek-chat',
};

export function loadAIConfig(): AIConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) } as AIConfig;
      if (parsed.ollamaBaseUrl === '/api/ollama') {
        parsed.ollamaBaseUrl = 'http://127.0.0.1:11434';
      }
      if (parsed.geminiModel === 'gemini-2.0-flash') {
        parsed.geminiModel = 'gemini-2.5-flash';
      }
      return parsed;
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_AI_CONFIG };
}

export function saveAIConfig(cfg: AIConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function isAIConfigured(cfg: AIConfig): boolean {
  if (cfg.provider === 'ollama') return Boolean(cfg.ollamaModel.trim());
  if (cfg.provider === 'gemini') return Boolean(cfg.geminiApiKey.trim());
  if (cfg.provider === 'openai') return Boolean(cfg.openaiApiKey.trim() && cfg.openaiBaseUrl.trim());
  return false;
}

export function getAIStatusLabel(cfg: AIConfig): string {
  if (cfg.provider === 'ollama') return `本地 Ollama · ${cfg.ollamaModel}`;
  if (cfg.provider === 'gemini' && cfg.geminiApiKey.trim()) return `Gemini · ${cfg.geminiModel}`;
  if (cfg.provider === 'openai' && cfg.openaiApiKey.trim()) return `API · ${cfg.openaiModel}`;
  return '未接入 AI（点击配置）';
}

export async function detectOllamaModels(baseUrl = 'http://127.0.0.1:11434'): Promise<string[]> {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/tags`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { models?: { name: string }[] };
  return (data.models || []).map((m) => m.name);
}

export async function callAI(
  cfg: AIConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (cfg.provider === 'ollama') {
    const url = `${cfg.ollamaBaseUrl.replace(/\/+$/, '')}/api/chat`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.ollamaModel,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`本地 Ollama 请求失败 (${res.status}): ${txt.slice(0, 140)}`);
    }
    const data = (await res.json()) as { message?: { content?: string }; response?: string };
    return data.message?.content || data.response || '';
  }

  if (cfg.provider === 'gemini') {
    if (!cfg.geminiApiKey.trim()) throw new Error('请先填写 Google Gemini API Key');
    const model = cfg.geminiModel.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Gemini API 请求失败 (${res.status}): ${txt.slice(0, 160)}`);
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  }

  if (cfg.provider === 'openai') {
    if (!cfg.openaiApiKey.trim()) throw new Error('请先填写 API Key');
    const url = `${cfg.openaiBaseUrl.replace(/\/+$/, '')}/chat/completions`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.openaiApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: cfg.openaiModel.trim() || 'deepseek-chat',
        temperature: 0.35,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`API 请求失败 (${res.status}): ${txt.slice(0, 160)}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content || '';
  }

  throw new Error('未配置 AI 引擎');
}

export async function testAIConnection(cfg: AIConfig): Promise<string> {
  const reply = await callAI(
    cfg,
    '你是 期末刷题助手 课程助教。请用不超过15个字简短回复连接成功。',
    '测试连接，请回复“期末刷题助手 AI 已就绪”。'
  );
  return reply.trim() || '连接成功';
}

export interface AskRegionResult {
  answer: string;
  usedLiveAI: boolean;
  miniPractice: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export async function askRegionFollowUp(params: {
  cfg: AIConfig;
  courseName: string;
  sectionTitle: string;
  selectedSnippet: string;
  contextExcerpt: string;
  question: string;
}): Promise<AskRegionResult> {
  const { cfg, courseName, sectionTitle, selectedSnippet, contextExcerpt, question } = params;

  if (isAIConfigured(cfg)) {
    const sys = `你是高校计算机专业金牌期末辅导助教，正在帮大三学生备考《${courseName}》。
请严格基于学生框选的原文片段与本节上下文，用通俗清晰、直击期末踩分点的语言回答学生的追问，并附带1道3选1的快速自测选择题。
请严格返回合法 JSON（不要包裹多余文字）：
{
  "answer": "详细清晰的解答（分条讲透原理、易错点与考场踩分关键词）",
  "miniPractice": {
    "prompt": "1道紧扣本次追问的快速选择题题干",
    "options": ["选项A内容", "选项B内容", "选项C内容"],
    "correctIndex": 0,
    "explanation": "为什么选这个选项的一句话解析"
  }
}`;
    const user = `【当前章节/节标题】${sectionTitle}
【学生框选的原文内容】
${selectedSnippet || '(未提取到具体段落，按当前节内容回答)'}

【本节上下文摘录】
${contextExcerpt.slice(0, 1400)}

【学生追问】
${question}`;

    const raw = await callAI(cfg, sys, user);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.answer && parsed.miniPractice && Array.isArray(parsed.miniPractice.options)) {
          return {
            answer: String(parsed.answer),
            usedLiveAI: true,
            miniPractice: {
              prompt: String(parsed.miniPractice.prompt || '快速自测'),
              options: parsed.miniPractice.options.slice(0, 4).map(String),
              correctIndex: Math.min(
                Math.max(0, Number(parsed.miniPractice.correctIndex ?? 0)),
                parsed.miniPractice.options.length - 1
              ),
              explanation: String(parsed.miniPractice.explanation || '见上方解答。'),
            },
          };
        }
      } catch {
        // fall through to plain text reply
      }
    }
    return {
      answer: raw.trim(),
      usedLiveAI: true,
      miniPractice: {
        prompt: `针对「${sectionTitle.slice(0, 20)}」的这次追问，复习时最重要的是？`,
        options: ['结合框选原文前提条件与踩分关键词作答', '死背结论不看前提', '跳过边界条件'],
        correctIndex: 0,
        explanation: '结合上方 AI 实测解答，理解前提条件和得分点最稳妥。',
      },
    };
  }

  // Honest offline fallback: uses the ACTUAL captured snippet from the user's box, no fake claims
  const cleanSnippet = selectedSnippet.replace(/\s+/g, ' ').trim();
  const answer = cleanSnippet
    ? `【离线原文摘录模式 · 未接入真实 AI】\n已精准捕获你框选的原文片段：\n“${cleanSnippet.slice(0, 240)}${cleanSnippet.length > 240 ? '…' : ''}”\n\n💡 当前未配置本地 Ollama 或 Gemini/DeepSeek API Key，因此仅为你锁定原文位置并保存追问「${question}」。点击页面右上角「AI 设置」配置本地 Ollama 或 Gemini Key 后，即可对框选内容进行实时深度大模型问答！`
    : `【离线批注模式 · 未接入真实 AI】\n已将你的追问「${question}」持久化钉在《${sectionTitle}》原位。点击页面右上角「AI 设置」配置本地 Ollama 或 Gemini/DeepSeek API 后，即可启用真实大模型逐字精讲。`;

  return {
    answer,
    usedLiveAI: false,
    miniPractice: {
      prompt: `复习自检：你是否能不看屏幕复述「${(cleanSnippet || sectionTitle).slice(0, 22)}」的核心结论？`,
      options: ['已完全理解并能复述关键步骤', '还需要回看原段落或点下方 B 站视频再看一遍', '建议接入 AI 让我再深入拆解'],
      correctIndex: 0,
      explanation: '考前用费曼自检法复述一遍，比单纯盯着文字看记忆牢固 3 倍。',
    },
  };
}

export async function gradeSubjectiveAnswer(params: {
  cfg: AIConfig;
  courseName: string;
  stem: string;
  referenceAnswer: string;
  referenceAnalysis: string;
  userAnswer: string;
}): Promise<string> {
  const { cfg, courseName, stem, referenceAnswer, referenceAnalysis, userAnswer } = params;
  const sys = `你是《${courseName}》期末阅卷老师。请对照参考答案与踩分点，对学生的作答进行精准点评：
1. 给出估分（满分10分制）
2. 指出答对的得分点
3. 明确指出漏掉或写错的关键踩分点，并给出考场补救一句话建议。`;
  const user = `【题目】${stem}\n【参考答案】${referenceAnswer}\n【得分点解析】${referenceAnalysis}\n【学生作答】${userAnswer}`;
  return callAI(cfg, sys, user);
}
