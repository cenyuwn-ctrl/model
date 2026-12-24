import { projectId, publicAnonKey } from "../utils/supabase/info";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type ChatSource = { id: string; title: string; category: string; status: string; source: string };

export async function transcribeVoice(recording: { audio: string; dataLen: number; format: "wav" }, signal: AbortSignal) {
  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-d79ea3ab/asr`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${publicAnonKey}`, apikey: publicAnonKey },
    body: JSON.stringify(recording),
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 404) throw new Error("语音识别接口尚未部署。");
  if (!response.ok) throw new Error(data.error || "语音识别失败，请重试。");
  if (typeof data.text !== "string" || !data.text.trim()) throw new Error("没有识别到有效内容，请重试。");
  return data.text.trim();
}

export async function askYunbao(messages: ChatMessage[], signal: AbortSignal) {
  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-d79ea3ab/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${publicAnonKey}`, apikey: publicAnonKey },
    body: JSON.stringify({ messages, voice: true }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(55000)]),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 404) throw new Error("聊天接口尚未部署，请先更新 Supabase 云函数。");
  if (!response.ok) throw new Error(data.error || data.message || "发送失败，请稍后重试。");
  if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("未收到有效回答，请重试。");
  return { answer: data.answer, truncated: data.truncated === true,
    audio: typeof data.audio === "string" && data.audio ? data.audio : undefined,
    audioTruncated: data.audioTruncated === true,
    voiceError: data.voiceError === true,
    sources: Array.isArray(data.sources) ? data.sources.filter((source: unknown): source is ChatSource => {
      if (!source || typeof source !== "object") return false;
      const value = source as Record<string, unknown>;
      return ["id", "title", "category", "status", "source"].every((key) => typeof value[key] === "string");
    }) : [] };
}
