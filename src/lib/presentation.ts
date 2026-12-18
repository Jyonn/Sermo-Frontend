import { i18n } from "./language";

export function formatRelativeTime(timestampSeconds: number) {
  const deltaMinutes = Math.max(1, Math.floor((Date.now() / 1000 - timestampSeconds) / 60));

  if (deltaMinutes < 60) return deltaMinutes <= 1 ? i18n.t("time.justNow") : i18n.t("time.minutesAgo", { count: deltaMinutes });
  if (deltaMinutes < 1440) return i18n.t("time.hoursAgo", { count: Math.floor(deltaMinutes / 60) });
  return i18n.t("time.daysAgo", { count: Math.floor(deltaMinutes / 1440) });
}

export async function copyText(value: string) {
  return copyExactText(value.trim());
}

export async function copyExactText(text: string) {
  if (!text) return false;

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for browsers that block Clipboard API in current context.
    }
  }

  if (typeof document === "undefined") return false;

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.top = "-1000px";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);

  const selection = document.getSelection();
  const previousRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
    if (selection) {
      selection.removeAllRanges();
      if (previousRange) selection.addRange(previousRange);
    }
  }

  return copied;
}
