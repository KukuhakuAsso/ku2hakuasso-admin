// 站内信工作台的角标（原「提示工作台」「申诉工作台」已并入本页）。
// 单例状态：侧栏只有一个，多组件读同一份。切账号时由 reset() 清空。
// 除了 3 分钟轮询（POLL_INTERVAL_MS），工作台 / 处罚记录里的动作会让数字立刻变化，动作成功后调 refresh() 即可。
import { computed, reactive } from "vue";
import { getTicketSummary } from "@/api/msg";

const POLL_INTERVAL_MS = 180000;
// 角标文案：0 不显示，合计超过 99 显示 99+
const TOTAL_CAP = 99;

function formatBadge(value) {
    const count = Number(value);
    if (!Number.isFinite(count) || count <= 0) return "";
    return count > TOTAL_CAP ? `${TOTAL_CAP}+` : String(count);
}

const state = reactive({
    open: 0,
    loaded: false,
});

// 序号：迟到的响应靠它判断自己是否已被更新的请求（或 reset）作废
let seq = 0;
let timer = null;
let accessGetter = null;

function zero() {
    seq += 1;
    state.open = 0;
}

const badges = computed(() => ({
    total: state.open,
    totalBadge: formatBadge(state.open),
}));

async function loadOpen() {
    const my = ++seq;
    try {
        const data = await getTicketSummary();
        if (my !== seq) return;
        state.open = Number(data?.open ?? 0) || 0;
    } catch {
        // 静默：保留上一次的值
    }
}

// canSee：当前账号有任一处理权限（来信 / 求提示 / 申诉）才请求，否则归零
async function refresh(canSee = Boolean(accessGetter?.())) {
    if (!canSee) {
        zero();
        state.loaded = true;
        return;
    }
    await loadOpen();
    state.loaded = true;
}

// 轮询每次触发：页面隐藏时不请求（省流量），切回前台由 visibilitychange 补一次
function tick() {
    if (typeof document !== "undefined" && document.hidden) return;
    refresh();
}

function onVisibilityChange() {
    if (typeof document === "undefined" || document.hidden) return;
    tick();
}

function stopPolling() {
    if (timer) {
        clearInterval(timer);
        timer = null;
    }
    if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
    }
}

// 开始轮询
function startPolling(getter) {
    accessGetter = getter;
    stopPolling();
    refresh();
    timer = setInterval(tick, POLL_INTERVAL_MS);
    if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibilityChange);
    }
}

// 登出 / 切账号：清空数字并作废在途请求
function reset() {
    stopPolling();
    zero();
    state.loaded = false;
}

export function useWorkbenchBadges() {
    return {
        badges,
        state,
        refresh,
        startPolling,
        stopPolling,
        reset,
    };
}

export default useWorkbenchBadges;
