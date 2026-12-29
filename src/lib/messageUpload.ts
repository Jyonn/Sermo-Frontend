import { ApiError, api } from "./api";
import { i18n } from "./language";
import type { MessageMediaKind } from "../types";

const IMAGE_MAX_SIZE = 10 * 1024 * 1024;
const VIDEO_MAX_SIZE = 500 * 1024 * 1024;
const AUDIO_MAX_SIZE = 20 * 1024 * 1024;
export const AUDIO_MIN_SIZE = 1024;
const FILE_MAX_SIZE = 1024 * 1024 * 1024;

export class MessageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MessageUploadError";
  }
}

function maxSizeForKind(kind: MessageMediaKind) {
  if (kind === "image") return IMAGE_MAX_SIZE;
  if (kind === "video") return VIDEO_MAX_SIZE;
  if (kind === "audio") return AUDIO_MAX_SIZE;
  return FILE_MAX_SIZE;
}

function prettySize(limit: number) {
  if (limit >= 1024 * 1024) {
    return `${Math.round(limit / (1024 * 1024))} MB`;
  }
  return `${Math.round(limit / 1024)} KB`;
}

export function resolveMediaKind(file: File): MessageMediaKind {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  return "file";
}

export function validateMessageMediaFile(file: File, kind: MessageMediaKind) {
  if (kind === "audio" && file.size < AUDIO_MIN_SIZE) {
    throw new MessageUploadError(i18n.t("upload.audioInvalid"));
  }
  const maxSize = maxSizeForKind(kind);
  if (file.size > maxSize) {
    const label = i18n.t(`media.${kind}` as "media.image");
    throw new MessageUploadError(i18n.t("upload.sizeLimit", { type: label, size: prettySize(maxSize) }));
  }
}

export function uploadFormData(url: string, formData: FormData, onProgress?: (progress: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.timeout = 15 * 60_000;
    let stall: number;
    const heartbeat = () => {
      clearTimeout(stall);
      stall = window.setTimeout(() => request.abort(), 60_000);
    };
    request.addEventListener("loadend", () => clearTimeout(stall));
    request.upload.addEventListener("progress", heartbeat);
    request.addEventListener("timeout", () => reject(new MessageUploadError(i18n.t("upload.failed"))));
    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.min(1, event.loaded / event.total));
    });
    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(1);
        resolve();
        return;
      }

      let message = i18n.t("upload.failed");
      try {
        const payload = JSON.parse(request.responseText) as { error?: string };
        if (payload.error) message = payload.error;
      } catch {
        if (request.responseText.trim()) message = request.responseText.trim();
      }
      reject(new MessageUploadError(message));
    });
    request.addEventListener("error", () => reject(new MessageUploadError(i18n.t("upload.failed"))));
    request.addEventListener("abort", () => reject(new MessageUploadError(i18n.t("upload.cancelled"))));
    request.send(formData);
    heartbeat();
  });
}

const PART_BYTES = 4 * 1024 * 1024;
export async function uploadMessageMedia(file: File, kind: MessageMediaKind, onProgress?: (progress: number) => void, durationSeconds?: number, expectedScope?: string, clientId?:string) {
  validateMessageMediaFile(file, kind);
  const contentHash = kind === "video" || kind === "file" ? await sha256File(file) : "";
  onProgress?.(0.02);
  const upload = await api.createMessageUpload(kind, file.name, file.type, file.size, contentHash, expectedScope,
    contentHash && file.size > PART_BYTES ? clientId : undefined);
  if (upload.instant && upload.resource) {
    onProgress?.(1);
    return { ...upload, key: "", resource: upload.resource };
  }
  if (upload.resumable) {
    const {upload:transfer}=await import("qiniu-js");
    await new Promise<void>((resolve,reject)=>{
      const reset=()=>{
        clearTimeout(timer);
        timer=window.setTimeout(()=>{
          subscription.unsubscribe();
          reject(new MessageUploadError(i18n.t("upload.failed")));
        },90_000);
      };
      let timer=0;
      const subscription=transfer(file,upload.key,upload.upload_token,{fname:file.name,mimeType:file.type||undefined},{
        uphost:new URL(upload.upload_url).host,upprotocol:"https",chunkSize:4,concurrentRequestLimit:2,
        retryCount:1,disableStatisticsReport:true,
      }).subscribe({
        next(progress){reset();onProgress?.(progress.total.percent/100);},
        error(error){
          clearTimeout(timer);
          // A previous completion can lose its response. Only the write-once
          // key for this exact account, client id and digest can be reused.
          if ("code" in error && error.code===614) resolve();
          else reject(error);
        },
        complete(){clearTimeout(timer);resolve();},
      });
      reset();
    });
  } else {
    const formData = new FormData();
    formData.set("token", upload.upload_token);
    formData.set("key", upload.key);
    formData.set("file", file);
    await uploadFormData(upload.upload_url, formData, onProgress);
  }
  const finalized = await api.finalizeCloudResource(kind, upload.key, file.name, file.type, file.size, contentHash, durationSeconds, expectedScope);
  return { ...upload, resource: finalized.resource };
}

async function sha256File(file: File) {
  if(file.size>PART_BYTES){
    const {sha256}=await import('@noble/hashes/sha2.js');
    const hash=sha256.create();
    for(let start=0;start<file.size;start+=PART_BYTES){
      hash.update(new Uint8Array(await file.slice(start,start+PART_BYTES).arrayBuffer()));
    }
    return Array.from(hash.digest(),byte=>byte.toString(16).padStart(2,"0")).join("");
  }
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function uploadMessageMediaWith(
  file: File,
  kind: MessageMediaKind,
  createUpload: (kind: MessageMediaKind, fileName: string, contentType?: string) => ReturnType<typeof api.createMessageUpload>,
  onProgress?: (progress: number) => void
) {
  validateMessageMediaFile(file, kind);

  onProgress?.(0.02);
  const upload = await createUpload(kind, file.name, file.type);
  const formData = new FormData();
  formData.set("token", upload.upload_token);
  formData.set("key", upload.key);
  formData.set("file", file);

  await uploadFormData(upload.upload_url, formData, onProgress);

  return upload;
}

export function toMessageUploadError(error: unknown) {
  if (error instanceof MessageUploadError) return error;
  if (error instanceof ApiError) return new MessageUploadError(error.message);
  return new MessageUploadError(i18n.t("upload.failed"));
}
