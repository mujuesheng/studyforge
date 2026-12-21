import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Cpu,
  Cloud,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  AIConfig,
  AIProviderType,
  detectOllamaModels,
  testAIConnection,
} from '../utils/aiClient';

export interface AISettingsModalProps {
  open: boolean;
  config: AIConfig;
  onSave: (cfg: AIConfig) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const AISettingsModal: React.FC<AISettingsModalProps> = ({
  open,
  config,
  onSave,
  onClose,
  onNotify,
}) => {
  const [draft, setDraft] = useState<AIConfig>(config);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [scanningOllama, setScanningOllama] = useState(false);

  // Always reset draft & test status when reopening modal after Cancel; support Escape dismissal
  useEffect(() => {
    if (!open) return;
    setDraft(config);
    setTestResult(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, config, onClose]);

  if (!open) return null;

  const handleSelectProvider = (provider: AIProviderType) => {
    setDraft((prev) => ({ ...prev, provider }));
    setTestResult(null);
  };

  const handleScanOllama = async () => {
    setScanningOllama(true);
    setTestResult(null);
    try {
      const models = await detectOllamaModels(draft.ollamaBaseUrl || 'http://127.0.0.1:11434');
      setOllamaModels(models);
      if (models.length > 0) {
        setDraft((prev) => ({ ...prev, ollamaModel: models[0] }));
        setTestResult({ ok: true, msg: `检测到 ${models.length} 个本机 Ollama 模型，已自动选中 ${models[0]}` });
      } else {
        setTestResult({
          ok: false,
          msg: '已连上 Ollama，但尚未拉取模型。请在终端运行：ollama pull qwen2.5:7b',
        });
      }
    } catch {
      setTestResult({
        ok: false,
        msg: '未检测到本机 Ollama（127.0.0.1:11434）。安装 Ollama 并运行 ollama serve 后即可零费用本地离线回答！',
      });
    } finally {
      setScanningOllama(false);
    }
  };

  const handleTest = async () => {
    if (draft.provider === 'none') {
      setTestResult({ ok: true, msg: '当前为纯离线模式（仅保留原文定位与本地批注）。' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testAIConnection(draft);
      setTestResult({ ok: true, msg: `连接成功！模型回复：${reply}` });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : '连接失败，请检查地址与 Key',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleConfirmSave = () => {
    onSave(draft);
    onNotify(
      draft.provider === 'none'
        ? '已切换为离线原文摘录模式'
        : `AI 引擎已保存并生效（${
            draft.provider === 'ollama'
              ? `本地 Ollama · ${draft.ollamaModel}`
              : draft.provider === 'gemini'
              ? `Google Gemini · ${draft.geminiModel}`
              : `OpenAI 兼容 · ${draft.openaiModel}`
          }）`
    );
    onClose();
  };

  return (
    <div
      data-modal-open="true"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5" />
            <div>
              <h3 className="text-sm sm:text-base font-bold">接入真实 AI 引擎（框选追问 · 大题批改 · 实时出题）</h3>
              <p className="text-[11px] text-indigo-100">
                支持本地 Ollama 离线大模型、Google Gemini API 或 DeepSeek / 通义千问等 OpenAI 兼容接口
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Provider Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'ollama' as AIProviderType, label: '本地 Ollama', sub: '零费用纯离线', icon: <Cpu className="w-4 h-4" /> },
              { id: 'gemini' as AIProviderType, label: 'Google Gemini', sub: '官方 API Key', icon: <Sparkles className="w-4 h-4" /> },
              { id: 'openai' as AIProviderType, label: 'DeepSeek / 千问', sub: 'OpenAI 兼容', icon: <Cloud className="w-4 h-4" /> },
              { id: 'none' as AIProviderType, label: '仅离线模式', sub: '不调用模型', icon: <ShieldCheck className="w-4 h-4" /> },
            ].map((item) => {
              const active = draft.provider === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectProvider(item.id)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/15 text-indigo-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-xs">
                    <span className={active ? 'text-indigo-600' : 'text-slate-500'}>{item.icon}</span>
                    {item.label}
                  </div>
                  <div className="text-[10.5px] text-slate-500 mt-1">{item.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Provider Config Body */}
          {draft.provider === 'ollama' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">本地 Ollama 服务（直连本机 11434 端口）</span>
                <button
                  type="button"
                  onClick={handleScanOllama}
                  disabled={scanningOllama}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {scanningOllama ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  一键扫描本机模型
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Ollama 服务地址</label>
                  <input
                    type="text"
                    value={draft.ollamaBaseUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, ollamaBaseUrl: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">本地模型名</label>
                  <input
                    type="text"
                    value={draft.ollamaModel}
                    onChange={(e) => setDraft((p) => ({ ...p, ollamaModel: e.target.value }))}
                    placeholder="如 qwen2.5:7b 或 qwen2.5:3b"
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>
              {ollamaModels.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {ollamaModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, ollamaModel: m }))}
                      className={`px-2 py-0.5 rounded-md text-[11px] border cursor-pointer ${
                        draft.ollamaModel === m
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-slate-500 leading-relaxed">
                首次在静态网页直连本地 Ollama：安装 <code className="bg-white px-1 rounded border border-slate-200">ollama.com</code> 后在终端以{' '}
                <code className="bg-white px-1 rounded border border-slate-200">OLLAMA_ORIGINS=* ollama serve</code> 启动并拉取模型，即可在浏览器零费用离线提问。
              </p>
            </div>
          )}

          {draft.provider === 'gemini' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                Google Gemini 官方 API 配置
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Gemini API Key（仅存本地浏览器）</label>
                <input
                  type="password"
                  value={draft.geminiApiKey}
                  onChange={(e) => setDraft((p) => ({ ...p, geminiApiKey: e.target.value }))}
                  placeholder="AIzaSy..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">模型版本</label>
                <div className="flex flex-wrap gap-1.5">
                  {['gemini-2.5-flash', 'gemini-2.5-pro'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, geminiModel: m }))}
                      className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                        draft.geminiModel === m
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {draft.provider === 'openai' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">OpenAI 兼容接口（国内直连推荐）</span>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: 'DeepSeek', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
                    { label: '通义千问', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
                    { label: '硅基流动', url: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          openaiBaseUrl: p.url,
                          openaiModel: p.model,
                        }))
                      }
                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      填 {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={draft.openaiBaseUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, openaiBaseUrl: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">模型名</label>
                  <input
                    type="text"
                    value={draft.openaiModel}
                    onChange={(e) => setDraft((p) => ({ ...p, openaiModel: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">API Key（仅存本地浏览器）</label>
                <input
                  type="password"
                  value={draft.openaiApiKey}
                  onChange={(e) => setDraft((p) => ({ ...p, openaiApiKey: e.target.value }))}
                  placeholder="sk-..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {draft.provider === 'none' && (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              当前处于纯离线原文摘录模式：框选追问将精准截取你框选的原文片段并保存为持久化批注，不发起任何外部请求。需要真大模型实时回答或 AI 批改大题时，可随时切换上方「本地 Ollama / Gemini / DeepSeek」。
            </div>
          )}

          {testResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span className="leading-relaxed">{testResult.msg}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-indigo-600" />}
            测试连接
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-200/70 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
            >
              保存并生效
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
