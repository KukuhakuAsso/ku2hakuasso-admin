import { onBeforeUnmount, ref } from "vue";

// 手机端断点
export const MOBILE_QUERY = "(max-width: 768px)";

export function useMediaQuery(query) {
    const mediaQueryList =
        typeof window !== "undefined" && typeof window.matchMedia === "function"
            ? window.matchMedia(query)
            : null;
    const matches = ref(Boolean(mediaQueryList?.matches));

    function onChange(event) {
        matches.value = event.matches;
    }

    if (mediaQueryList) {
        // Safari 14 以前只有 addListener
        if (mediaQueryList.addEventListener) {
            mediaQueryList.addEventListener("change", onChange);
        } else {
            mediaQueryList.addListener?.(onChange);
        }
    }

    onBeforeUnmount(() => {
        if (!mediaQueryList) return;
        if (mediaQueryList.removeEventListener) {
            mediaQueryList.removeEventListener("change", onChange);
        } else {
            mediaQueryList.removeListener?.(onChange);
        }
    });

    return matches;
}

export function useIsMobile() {
    return useMediaQuery(MOBILE_QUERY);
}
