<script setup>
// 题目绑定里程碑维护（api-12 §五）：整表保存，数组顺序即 ord。
import { getCurrentScope, onMounted, onScopeDispose, ref, useId, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { getPuzzleMilestones, putPuzzleMilestones } from "@/api/pz";
import { listStories } from "@/api/stories";
import { cancelChannel, isStaleRequest, requestLatest } from "@/api/http";
import { describeApiError } from "@/config/errors";

const props = defineProps({
    puzzleKey: { type: String, required: true },
});
const emit = defineEmits(["saved"]);

const MAX_MILESTONES = 50;
const TITLE_MAX = 200;
const KEYWORDS_MAX = 20;
const KEYWORD_MAX = 200;
const STORY_KEY_MAX = 48;
const SUMMARY_MAX = 500;
const TIPS_MAX = 1000000;

const loading = ref(false);
const saving = ref(false);
const rev = ref(0);
const milestones = ref([]);
// 服务端当前启用的已有 key：保存时若缺失 = 会被停用，需二次确认
const serverEnabledKeys = ref([]);

const stories = ref([]);
const storiesLoading = ref(false);
const storiesError = ref("");

let uid = 0;

function toModel(item) {
    return {
        uid: ++uid,
        key: item.key ?? "",
        title: item.title ?? "",
        keywordsText: (item.keywords ?? []).join("\n"),
        storyKey: item.storyKey ?? "",
        summary: item.summary ?? "",
        tipsReward: Number(item.tipsReward ?? 0) || 0,
        enabled: item.enabled !== false,
    };
}

function toModelList(list) {
    return (list ?? []).map(toModel);
}

// 切题代际守卫：一个面板实例一个频道。
const abortKey = `pz-milestones#${useId()}`;
if (getCurrentScope()) {
    onScopeDispose(() => cancelChannel(abortKey));
}

async function load() {
    const key = props.puzzleKey;
    if (!key) {
        cancelChannel(abortKey);
        milestones.value = [];
        serverEnabledKeys.value = [];
        rev.value = 0;
        loading.value = false;
        return;
    }

    loading.value = true;
    try {
        const data = await requestLatest(abortKey, ({ signal }) =>
            getPuzzleMilestones(key, { signal }),
        );
        if (key !== props.puzzleKey) return;
        rev.value = data?.rev ?? 0;
        milestones.value = toModelList(data?.milestones);
        serverEnabledKeys.value = milestones.value
            .filter((item) => item.key && item.enabled)
            .map((item) => item.key);
        loading.value = false;
    } catch (error) {
        if (isStaleRequest(error) || key !== props.puzzleKey) return;
        loading.value = false;
        ElMessage.error(
            describeApiError(error, {
                fallback: "里程碑读取失败",
                forbidden: "只能维护自己名下的题目",
            }),
        );
        milestones.value = [];
        serverEnabledKeys.value = [];
        rev.value = 0;
    }
}

async function loadStories() {
    storiesLoading.value = true;
    storiesError.value = "";
    try {
        const data = await listStories();
        stories.value = Array.isArray(data?.items) ? data.items : [];
        storiesError.value = "";
    } catch (error) {
        stories.value = [];
        storiesError.value = describeApiError(error, {
            fallback: "剧情通讯列表加载失败",
        });
    } finally {
        storiesLoading.value = false;
    }
}

watch(() => props.puzzleKey, load, { immediate: true });
onMounted(loadStories);

function addMilestone() {
    if (milestones.value.length >= MAX_MILESTONES) return;
    milestones.value.push({
        uid: ++uid,
        key: "",
        title: "",
        keywordsText: "",
        storyKey: "",
        summary: "",
        tipsReward: 0,
        enabled: true,
    });
}

function removeMilestone(index) {
    milestones.value.splice(index, 1);
}

function moveMilestone(index, offset) {
    const target = index + offset;
    if (target < 0 || target >= milestones.value.length) return;
    const [item] = milestones.value.splice(index, 1);
    milestones.value.splice(target, 0, item);
}

function parseKeywords(text) {
    return String(text ?? "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
}

function validate() {
    if (milestones.value.length > MAX_MILESTONES) {
        return `每题最多 ${MAX_MILESTONES} 个里程碑`;
    }

    const seen = new Set();
    for (const [index, item] of milestones.value.entries()) {
        const label = `第 ${index + 1} 个里程碑`;
        const title = String(item.title ?? "").trim();
        if (!title || title.length > TITLE_MAX) {
            return `${label}：标题需为 1–${TITLE_MAX} 字`;
        }

        const keywords = parseKeywords(item.keywordsText);
        if (!keywords.length || keywords.length > KEYWORDS_MAX) {
            return `${label}：关键词需为 1–${KEYWORDS_MAX} 个（每行一个）`;
        }
        for (const word of keywords) {
            if (word.length > KEYWORD_MAX) {
                return `${label}：单个关键词不能超过 ${KEYWORD_MAX} 字`;
            }
        }

        const storyKey = String(item.storyKey ?? "").trim();
        if (storyKey && storyKey.length > STORY_KEY_MAX) {
            return `${label}：剧情通讯 key 不能超过 ${STORY_KEY_MAX} 字`;
        }

        const summary = String(item.summary ?? "").trim();
        if (!summary || summary.length > SUMMARY_MAX) {
            return `${label}：简介需为 1–${SUMMARY_MAX} 字`;
        }

        const tipsReward = Number(item.tipsReward);
        if (
            !Number.isInteger(tipsReward) ||
            tipsReward < 0 ||
            tipsReward > TIPS_MAX
        ) {
            return `${label}：奖励需为 0–${TIPS_MAX} 的整数`;
        }

        if (item.key) {
            if (seen.has(item.key)) return `${label}：里程碑 key 重复`;
            seen.add(item.key);
        }
    }
    return "";
}

function buildPayload() {
    return milestones.value.map((item) => {
        const storyKey = String(item.storyKey ?? "").trim();
        const payload = {
            title: String(item.title ?? "").trim(),
            keywords: parseKeywords(item.keywordsText),
            // 剧情通讯绑定可选：未选择 / 清空时用 null 表示不绑定。
            storyKey: storyKey || null,
            summary: String(item.summary ?? "").trim(),
            tipsReward: Number(item.tipsReward) || 0,
            enabled: item.enabled !== false,
        };
        if (item.key) payload.key = item.key;
        return payload;
    });
}

async function save() {
    if (saving.value) return;

    const message = validate();
    if (message) {
        ElMessage.error(message);
        return;
    }

    const currentKeys = new Set(
        milestones.value.filter((item) => item.key).map((item) => item.key),
    );
    const omitted = serverEnabledKeys.value.filter((key) => !currentKeys.has(key));
    if (omitted.length) {
        try {
            await ElMessageBox.confirm(
                `本次保存会将 ${omitted.length} 个未出现在列表中的已有里程碑停用（保留记录，可再次启用恢复，不会物理删除）。确定继续吗？`,
                "确认停用里程碑",
                {
                    type: "warning",
                    confirmButtonText: "停用并保存",
                    cancelButtonText: "取消",
                },
            );
        } catch {
            return;
        }
    }

    saving.value = true;
    const key = props.puzzleKey;
    try {
        const data = await putPuzzleMilestones(key, buildPayload());
        if (key !== props.puzzleKey) return;
        rev.value = data?.rev ?? rev.value + 1;
        milestones.value = toModelList(data?.milestones);
        serverEnabledKeys.value = milestones.value
            .filter((item) => item.key && item.enabled)
            .map((item) => item.key);
        ElMessage.success(`已保存，rev ${rev.value}`);
        emit("saved", { key, rev: rev.value });
    } catch (error) {
        if (key !== props.puzzleKey) return;
        ElMessage.error(
            describeApiError(error, {
                fallback: "里程碑保存失败",
                forbidden: "只能维护自己名下的题目",
            }),
        );
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <div v-loading="loading" class="milestones-panel">
        <div class="milestones-panel__head">
            <span class="tip">
                rev {{ rev }} · {{ milestones.length }}/{{ MAX_MILESTONES }} 条
            </span>
            <div>
                <el-button
                    size="small"
                    :disabled="milestones.length >= MAX_MILESTONES"
                    @click="addMilestone"
                >
                    添加里程碑
                </el-button>
                <el-button
                    size="small"
                    type="primary"
                    :loading="saving"
                    @click="save"
                >
                    保存里程碑
                </el-button>
            </div>
        </div>

        <p class="tip">
            玩家每次提交答案（答对 / 答错 / 已解后重复）都会按关键词忽略大小写精确匹配，
            命中后触发成就；若绑定了剧情通讯则同时解锁对应通讯，不改变判题与解题进度。
            从列表移除已有项并保存后只会停用（软移除），不会物理删除。
        </p>

        <div v-if="storiesError" class="story-warning">
            <span>{{ storiesError }}</span>
            <el-button size="small" text type="primary" @click="loadStories">
                重试加载剧情
            </el-button>
        </div>

        <el-empty
            v-if="!milestones.length"
            :image-size="56"
            description="这道题还没有配置里程碑"
        />

        <div
            v-for="(item, index) in milestones"
            :key="item.key || `new-${item.uid}`"
            class="milestone-row"
            :class="{ 'is-disabled': item.enabled === false }"
        >
            <div class="milestone-row__head">
                <span class="milestone-row__index">{{ index + 1 }}</span>
                <code v-if="item.key" class="milestone-row__key">{{ item.key }}</code>
                <span v-else class="tip">新建（保存后服务端生成 key）</span>
                <div class="milestone-row__tools">
                    <el-switch
                        v-model="item.enabled"
                        size="small"
                        active-text="启用"
                        inactive-text="停用"
                    />
                    <el-button
                        size="small"
                        text
                        :disabled="index === 0"
                        @click="moveMilestone(index, -1)"
                    >
                        上移
                    </el-button>
                    <el-button
                        size="small"
                        text
                        :disabled="index === milestones.length - 1"
                        @click="moveMilestone(index, 1)"
                    >
                        下移
                    </el-button>
                    <el-button
                        size="small"
                        text
                        type="danger"
                        @click="removeMilestone(index)"
                    >
                        移除
                    </el-button>
                </div>
            </div>

            <div class="milestone-row__grid">
                <label class="field">
                    <span class="field__label">标题</span>
                    <el-input
                        v-model="item.title"
                        size="small"
                        maxlength="200"
                        show-word-limit
                        placeholder="展示给玩家的里程碑标题"
                    />
                </label>

                <label class="field">
                    <span class="field__label">绑定剧情通讯（可选）</span>
                    <el-select
                        v-model="item.storyKey"
                        size="small"
                        filterable
                        allow-create
                        default-first-option
                        clearable
                        :loading="storiesLoading"
                        placeholder="不绑定可留空；或选择 / 输入剧情通讯 key"
                        style="width: 100%"
                    >
                        <el-option
                            v-for="story in stories"
                            :key="story.key"
                            :label="`${story.title || '未命名'}（${story.key}）`"
                            :value="story.key"
                        />
                    </el-select>
                    <span class="tip">
                        可选；填写时必须是已存在的剧情通讯 key，可在「剧情通讯」页维护内容。不绑定则只触发里程碑本身。
                    </span>
                </label>

                <label class="field field--wide">
                    <span class="field__label">关键词（每行一个，1–20 个）</span>
                    <el-input
                        v-model="item.keywordsText"
                        type="textarea"
                        :rows="3"
                        maxlength="4000"
                        placeholder="每行一个关键词；匹配时忽略大小写、先 trim 再精确相等"
                    />
                </label>

                <label class="field">
                    <span class="field__label">达成奖励 tips</span>
                    <el-input-number
                        v-model="item.tipsReward"
                        size="small"
                        :min="0"
                        :max="1000000"
                        :step="1"
                        controls-position="right"
                        style="width: 160px"
                    />
                </label>

                <label class="field field--wide">
                    <span class="field__label">消息简介（命中后展示）</span>
                    <el-input
                        v-model="item.summary"
                        type="textarea"
                        :rows="2"
                        maxlength="500"
                        show-word-limit
                        placeholder="触发解锁时展示给玩家的简介"
                    />
                </label>
            </div>
        </div>
    </div>
</template>

<style scoped>
.milestones-panel {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.milestones-panel__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
}

.tip {
    font-size: 12px;
    color: var(--el-text-color-secondary);
}

.story-warning {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
    color: var(--el-color-warning);
}

.milestone-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 4px;
    background: var(--el-fill-color-blank);
}

.milestone-row.is-disabled {
    opacity: 0.72;
    background: var(--el-fill-color-light);
}

.milestone-row__head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.milestone-row__index {
    flex: none;
    width: 18px;
    font-family: var(--el-font-family);
    font-size: 12px;
    color: var(--el-text-color-secondary);
    text-align: center;
}

.milestone-row__key {
    font-size: 12px;
    color: var(--el-text-color-regular);
}

.milestone-row__tools {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
}

.milestone-row__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px 12px;
}

.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
}

.field--wide {
    grid-column: 1 / -1;
}

.field__label {
    font-size: 12px;
    color: var(--el-text-color-regular);
}

@media (max-width: 720px) {
    .milestone-row__grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
