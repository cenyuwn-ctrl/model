import { projectId, publicAnonKey } from "../utils/supabase/info";

export type NarrationState = {
  status: "loading" | "playing" | "done" | "blocked" | "error";
  error?: string;
};

// Includes in-flight requests: StrictMode and reopening a page reuse synthesis.
// Failed requests are removed so a later visit can retry.
const audioCache = new Map<string, Promise<string>>();
export function loadNarrationAudio(text: string): Promise<string> {
  const key = `101015:${text}`;
  const existing = audioCache.get(key);
  if (existing) return existing;
  const request = (async () => {
    const response = await fetch(
      `https://${projectId}.supabase.co/functions/v1/make-server-d79ea3ab/tts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${publicAnonKey}`,
          apikey: publicAnonKey,
        },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(30000),
      },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok || typeof data.audio !== "string" || !data.audio) {
      throw new Error(data.error || data.message || `语音接口返回 ${response.status}`);
    }
    return `data:audio/mpeg;base64,${data.audio}`;
  })();
  audioCache.set(key, request);
  request.catch(() => audioCache.delete(key));
  return request;
}

/** One playback per page visit, after both the 2s delay and audio are ready. */
export function startNarration(text: string, notify: (state: NarrationState) => void) {
  const audio = new Audio();
  audio.loop = false;
  audio.preload = "auto";
  let alive = true;
  let ready = false;
  let delayPassed = false;
  let started = false;
  let attempting = false;
  let timer: ReturnType<typeof setTimeout>;
  const update = (state: NarrationState) => { if (alive) notify(state); };

  const play = async () => {
    if (!alive || !ready || !delayPassed || started || attempting) return;
    attempting = true;
    try {
      await audio.play();
      if (!alive) { audio.pause(); return; }
      started = true;
      update({ status: "playing" });
    } catch (error) {
      if (error instanceof Error && error.name === "NotAllowedError") {
        update({ status: "blocked" });
      } else {
        update({ status: "error", error: "音频播放失败，请重新打开页面" });
      }
    } finally { attempting = false; }
  };
  audio.onended = () => update({ status: "done" });
  audio.onerror = () => update({ status: "error", error: "音频加载失败，请重新打开页面" });
  update({ status: "loading" });
  timer = setTimeout(() => { delayPassed = true; void play(); }, 2000);
  // Start fetching immediately, not after the delay.
  void loadNarrationAudio(text).then((src) => {
    if (!alive) return;
    audio.src = src;
    ready = true;
    void play();
  }).catch((error) => {
    update({ status: "error", error: error instanceof Error ? error.message : "语音请求失败" });
  });
  return {
    play,
    stop() {
      alive = false;
      clearTimeout(timer);
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
}
