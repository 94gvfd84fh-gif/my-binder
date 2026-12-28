import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Share } from "@capacitor/share";

export async function triggerHaptic(kind = "light") {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (kind === "success") {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch {
    // Ignore devices without haptic engines.
  }
}

export async function shareContent({ title, text, url }) {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({
        title,
        text,
        url,
        dialogTitle: title,
      });
      return "shared";
    }

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text, url });
      return "shared";
    }

    const fallback = [text, url].filter(Boolean).join(" — ");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(fallback);
      return "copied";
    }
  } catch (error) {
    if (error?.name === "AbortError") {
      return "cancelled";
    }
  }
  return "unavailable";
}
