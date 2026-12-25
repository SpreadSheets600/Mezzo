import type { Picture } from "./gl";
import type { Crop } from "./state";

export type GifTrack = {
  frames: ImageBitmap[];
  delays: number[];
  totalMs: number;
  frameAt(timeSec: number): ImageBitmap;
};

export type LoadedMedia = {
  kind: "image" | "video" | "gif" | "camera";
  name: string;
  picture: Picture;
  video?: HTMLVideoElement;
  gif?: GifTrack;
  stream?: MediaStream;
  duration?: number;
  dispose: () => void;
};

/** Given per-frame delays in ms and elapsed time in seconds, returns the looped frame index. */
export function gifFrameIndex(delays: number[], timeSec: number): number {
  const total = delays.reduce((a, b) => a + b, 0);
  if (total <= 0 || delays.length <= 1) return 0;
  let t = ((timeSec * 1000) % total + total) % total;
  for (let i = 0; i < delays.length; i++) {
    if (t < delays[i]!) return i;
    t -= delays[i]!;
  }
  return delays.length - 1;
}

export function outputSize(
  media: { w: number; h: number } | null,
  crop: Crop,
  maxEdge: number,
  even = false,
): { w: number; h: number } {
  let w = media?.w ?? 1200;
  let h = media?.h ?? 900;
  if (crop.turn % 2 === 1) [w, h] = [h, w];
  w = Math.max(1, w * crop.w);
  h = Math.max(1, h * crop.h);
  const scale = maxEdge / Math.max(w, h);
  let outW = Math.max(1, Math.round(w * scale));
  let outH = Math.max(1, Math.round(h * scale));
  if (even) {
    outW = Math.max(2, outW & ~1);
    outH = Math.max(2, outH & ~1);
  }
  return { w: outW, h: outH };
}

export async function loadImageUrl(url: string, name: string): Promise<LoadedMedia> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`);
  const blob = await res.blob();
  return loadImageBlob(blob, name);
}

export async function loadImageBlob(blob: Blob, name: string): Promise<LoadedMedia> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  return {
    kind: "image",
    name: cleanName(name),
    picture: { image: bitmap, w: bitmap.width, h: bitmap.height, live: false },
    dispose: () => bitmap.close(),
  };
}

export async function loadVideoFile(file: File): Promise<LoadedMedia> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error("Could not decode that video file"));
    };
    const cleanup = () => {
      video.removeEventListener("loadeddata", onLoad);
      video.removeEventListener("error", onErr);
    };
    video.addEventListener("loadeddata", onLoad, { once: true });
    video.addEventListener("error", onErr, { once: true });
  });
  await video.play().catch(() => {});
  return {
    kind: "video",
    name: cleanName(file.name),
    picture: { image: video, w: video.videoWidth || 1280, h: video.videoHeight || 720, live: true },
    video,
    duration: Number.isFinite(video.duration) ? video.duration : undefined,
    dispose: () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    },
  };
}

export async function openCamera(): Promise<LoadedMedia> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is not available in this browser");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  return {
    kind: "camera",
    name: "camera",
    picture: { image: video, w: video.videoWidth || 1280, h: video.videoHeight || 720, live: true },
    video,
    stream,
    dispose: () => {
      video.pause();
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    },
  };
}

export async function loadGifFile(file: File): Promise<LoadedMedia> {
  if (typeof ImageDecoder === "undefined") {
    return loadImageBlob(file, file.name);
  }
  let decoder: ImageDecoder | null = null;
  try {
    const buffer = await file.arrayBuffer();
    decoder = new ImageDecoder({ data: buffer, type: "image/gif" });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const count = Math.min(240, track?.frameCount ?? 1);
    if (count <= 1) {
      decoder.close();
      return loadImageBlob(file, file.name);
    }
    const frames: ImageBitmap[] = [];
    const delays: number[] = [];
    for (let i = 0; i < count; i++) {
      const res = await decoder.decode({ frameIndex: i, completeFramesOnly: true });
      const bmp = await createImageBitmap(res.image);
      const ms = Math.max(20, Math.round((res.image.duration ?? 100_000) / 1000));
      res.image.close();
      frames.push(bmp);
      delays.push(ms);
    }
    decoder.close();
    const totalMs = delays.reduce((a, b) => a + b, 0);
    const gif: GifTrack = {
      frames,
      delays,
      totalMs,
      frameAt: (tSec) => frames[gifFrameIndex(delays, tSec)]!,
    };
    return {
      kind: "gif",
      name: cleanName(file.name),
      picture: { image: frames[0]!, w: frames[0]!.width, h: frames[0]!.height, live: true },
      gif,
      duration: totalMs / 1000,
      dispose: () => frames.forEach((f) => f.close()),
    };
  } catch {
    decoder?.close();
    return loadImageBlob(file, file.name);
  }
}

export async function loadFile(file: File): Promise<LoadedMedia> {
  if (file.type.startsWith("video/")) return loadVideoFile(file);
  if (file.type === "image/gif" || /\.gif$/i.test(file.name)) return loadGifFile(file);
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|avif|bmp|svg)$/i.test(file.name)) {
    return loadImageBlob(file, file.name);
  }
  throw new Error("Drop an image (PNG, JPG, WebP, GIF, AVIF) or video (MP4, WebM, MOV)");
}

export function cleanName(raw: string): string {
  return raw.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mezzo";
}
