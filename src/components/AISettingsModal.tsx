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
      className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-xl border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-stone-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-stone-700 shrink-0" />
            <div>
              <h3 className="text-sm sm:text-[15px] font-semibold text-stone-900">AI 模型设置</h3>
              <p className="text-[11.5px] text-stone-500">
                支持本地 Ollama、Gemini API 或 OpenAI 兼容接口（密钥仅存本地）
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-200/60 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Provider Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'ollama' as AIProviderType, label: '本地 Ollama', sub: '离线直连', icon: <Cpu className="w-4 h-4" /> },
              { id: 'gemini' as AIProviderType, label: 'Gemini', sub: '官方 Key', icon: <Sparkles className="w-4 h-4" /> },
              { id: 'openai' as AIProviderType, label: 'DeepSeek/千问', sub: 'OpenAI 兼容', icon: <Cloud className="w-4 h-4" /> },
              { id: 'none' as AIProviderType, label: '离线模式', sub: '不调用模型', icon: <ShieldCheck className="w-4 h-4" /> },
            ].map((item) => {
              const active = draft.provider === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectProvider(item.id)}
                  className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#FAF9F6] border-stone-900 text-stone-900'
                      : 'bg-white border-stone-200 text-stone-600 hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-xs">
                    <span className={active ? 'text-stone-900' : 'text-stone-400'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="text-[10.5px] text-stone-500 mt-1">{item.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Provider Config Body */}
          {draft.provider === 'ollama' && (
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200/90 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-800">本地 Ollama（11434 端口）</span>
                <button
                  type="button"
                  onClick={handleScanOllama}
                  disabled={scanningOllama}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer disabled:opacity-50 transition"
                >
                  {scanningOllama ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  扫描本机模型
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">服务地址</label>
                  <input
                    type="text"
                    value={draft.ollamaBaseUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, ollamaBaseUrl: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">本地模型名</label>
                  <input
                    type="text"
                    value={draft.ollamaModel}
                    onChange={(e) => setDraft((p) => ({ ...p, ollamaModel: e.target.value }))}
                    placeholder="如 qwen2.5:7b"
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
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
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-stone-500 leading-relaxed">
                终端以 <code className="bg-white px-1 rounded border border-stone-200">OLLAMA_ORIGINS=* ollama serve</code> 启动即可在静态网页直连本地模型。
              </p>
            </div>
          )}

          {draft.provider === 'gemini' && (
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200/90 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                <KeyRound className="w-3.5 h-3.5 text-stone-500" />
                Google Gemini API 配置
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">API Key（仅存本地浏览器）</label>
                <input
                  type="password"
                  value={draft.geminiApiKey}
                  onChange={(e) => setDraft((p) => ({ ...p, geminiApiKey: e.target.value }))}
                  placeholder="AIzaSy..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">模型版本</label>
                <div className="flex flex-wrap gap-1.5">
                  {['gemini-2.5-flash', 'gemini-2.5-pro'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, geminiModel: m }))}
                      className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer transition ${
                        draft.geminiModel === m
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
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
            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-stone-200/90 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-800">OpenAI 兼容接口</span>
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
                      className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-[11px] text-stone-700 hover:bg-stone-100 cursor-pointer transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">Base URL</label>
                  <input
                    type="text"
                    value={draft.openaiBaseUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, openaiBaseUrl: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-600 mb-1">模型名</label>
                  <input
                    type="text"
                    value={draft.openaiModel}
                    onChange={(e) => setDraft((p) => ({ ...p, openaiModel: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">API Key（仅存本地浏览器）</label>
                <input
                  type="password"
                  value={draft.openaiApiKey}
                  onChange={(e) => setDraft((p) => ({ ...p, openaiApiKey: e.target.value }))}
                  placeholder="sk-..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-mono focus:outline-none focus:border-stone-500"
                />
              </div>
            </div>
          )}

          {draft.provider === 'none' && (
            <div className="border-l-2 border-amber-500 bg-amber-50/60 rounded-r-lg p-3.5 text-xs text-stone-800 leading-relaxed">
              当前处于离线原文摘录模式：框选追问将保存原文片段为本地批注，不发起外部请求。需要大模型实时回答或大题批改时，可随时切换上方接口。
            </div>
          )}

          {testResult && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                testResult.ok
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50/70 border-rose-200 text-rose-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span className="leading-relaxed">{testResult.msg}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-stone-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer disabled:opacity-50 transition"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-stone-500" />}
            测试连接
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-200/70 cursor-pointer transition"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer transition"
            >
              保存设置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
