import { getCurrentScope, onScopeDispose, ref } from "vue";
import { cancelChannel, isStaleRequest, requestLatest } from "@/api/http";

// 每个实例一个频道名
let pageSeed = 0;

// 分页功能实现，并且附带分页状态管理，处理并发问题
export function useCursorPage(fetcher, { listKey = "items", channel } = {}) {
    const list = ref([]);
    const nextCursor = ref(null);
    const hasMore = ref(false);
    const loading = ref(false);
    const cursorStack = ref([]);
    const page = ref(1);

    const abortKey = channel || `cursor-page#${++pageSeed}`;

    // 组件卸载后没人再读这些响应：中断掉，别让它们继续占连接
    if (getCurrentScope()) {
        onScopeDispose(() => cancelChannel(abortKey));
    }

    // loading 不需要自己再记一个序号：requestLatest 已经保证只有最新一次能走到下面两条成功路径，
    // 被取代的那次一律以 stale 结束、直接返回，不碰 loading（否则它的收尾会把最新一次还在转的圈关掉）。
    async function load(cursor) {
        loading.value = true;
        try {
            const data = await requestLatest(abortKey, ({ signal }) =>
                fetcher(cursor, { signal }),
            );
            list.value = data?.[listKey] ?? [];
            nextCursor.value = data?.nextCursor ?? null;
            hasMore.value = !!data?.hasMore;
            loading.value = false;
            return list.value;
        } catch (error) {
            // 被更新的一次取代：保留它已经写好的状态，loading 留给那一次收尾
            if (isStaleRequest(error)) return list.value;
            loading.value = false;
            throw error;
        }
    }

    async function first() {
        cursorStack.value = [];
        page.value = 1;
        return load(0);
    }

    async function next() {
        if (!hasMore.value || loading.value) return;
        cursorStack.value.push(nextCursor.value);
        page.value += 1;
        return load(nextCursor.value);
    }

    async function prev() {
        if (!cursorStack.value.length || loading.value) return;
        cursorStack.value.pop();
        page.value = Math.max(1, page.value - 1);
        const cursor = cursorStack.value.length
            ? cursorStack.value[cursorStack.value.length - 1]
            : 0;
        return load(cursor);
    }

    return { list, nextCursor, hasMore, loading, page, first, next, prev };
}
