export type VoiceRecording = {
  stop: () => Promise<{ audio: string; dataLen: number; format: "wav" }>;
  cancel: () => Promise<void>;
};

function encodeWav(chunks: Float32Array[], inputRate: number, outputRate = 16000): ArrayBuffer {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const input = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) { input.set(chunk, offset); offset += chunk.length; }
  const ratio = inputRate / outputRate;
  const samples = new Float32Array(Math.max(1, Math.floor(input.length / ratio)));
  for (let i = 0; i < samples.length; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    samples[i] = sum / Math.max(1, end - start);
  }
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, outputRate, true); view.setUint32(28, outputRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return buffer;
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export async function startVoiceRecording(): Promise<VoiceRecording> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("当前浏览器不支持麦克风录音。");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(4096, 1, 1);
  const silent = context.createGain();
  const chunks: Float32Array[] = [];
  silent.gain.value = 0;
  processor.onaudioprocess = (event) => chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
  source.connect(processor); processor.connect(silent); silent.connect(context.destination);
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    processor.disconnect(); source.disconnect(); silent.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    await context.close();
  };
  return {
    async stop() {
      await close();
      if (!chunks.length) throw new Error("没有录到声音，请重试。");
      const wav = encodeWav(chunks, context.sampleRate);
      return { audio: toBase64(wav), dataLen: wav.byteLength, format: "wav" };
    },
    cancel: close,
  };
}
