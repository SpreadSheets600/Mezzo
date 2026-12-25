import type { Picture } from "./gl";
import type { Crop } from "./state";

export type LoadedMedia = {
  kind: "image" | "video" | "camera";
  name: string;
  picture: Picture;
  video?: HTMLVideoElement;
  stream?: MediaStream;
  duration?: number;
  dispose: () => void;
};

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

export async function loadFile(file: File): Promise<LoadedMedia> {
  if (file.type.startsWith("video/")) return loadVideoFile(file);
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.name)) {
    return loadImageBlob(file, file.name);
  }
  throw new Error("Drop an image (PNG, JPG, WebP, GIF, AVIF) or video (MP4, WebM, MOV)");
}

export function cleanName(raw: string): string {
  return raw.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mezzo";
}
