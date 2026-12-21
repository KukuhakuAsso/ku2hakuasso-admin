<template>
  <div class="page-card">
    <div class="toolbar">
      <el-button :loading="loading" @click="load">刷新</el-button>
      <el-button v-if="auth.isAdmin" type="primary" @click="openCreate">
        创建剧情通讯
      </el-button>
      <span class="hint">
        剧情通讯由里程碑解锁后向队伍展示；没有删除接口，可用相同 key 覆盖内容或在题目里程碑中更换绑定。
      </span>
    </div>

    <p v-if="isMobile" class="mobile-hint">
      点击任意一行{{ auth.isAdmin ? "编辑" : "查看" }}剧情通讯；表格可左右滑动
    </p>

    <el-table
      v-loading="loading"
      :data="stories"
      border
      stripe
      class="story-table"
      empty-text="暂无剧情通讯"
      @row-click="onRowClick"
    >
      <el-table-column label="通讯 key" min-width="170">
        <template #default="{ row }">
          <code class="mono">{{ row.key || "—" }}</code>
        </template>
      </el-table-column>
      <el-table-column label="标题" min-width="200">
        <template #default="{ row }">{{ row.title || "—" }}</template>
      </el-table-column>
      <el-table-column label="消息数" width="90">
        <template #default="{ row }">{{ row.messageCount ?? 0 }}</template>
      </el-table-column>
      <el-table-column label="绑定里程碑" min-width="180">
        <template #default="{ row }">
          <template v-if="row.milestoneKeys?.length">
            <el-tag
              v-for="key in row.milestoneKeys"
              :key="key"
              size="small"
              class="tag-gap"
            >
              {{ key }}
            </el-tag>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="更新时间" width="180">
        <template #default="{ row }">{{ fmtTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column v-if="!isMobile" label="操作" width="100" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click.stop="openStory(row)">
            {{ auth.isAdmin ? "编辑" : "查看" }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="dialog.visible"
      :title="dialogTitle"
      :width="isMobile ? '100%' : '760px'"
      :close-on-click-modal="false"
    >
      <div v-loading="dialog.loading" class="story-dialog">
        <template v-if="dialog.mode === 'view'">
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item label="通讯 key">
              <code class="mono">{{ dialog.form.key }}</code>
            </el-descriptions-item>
            <el-descriptions-item label="标题">
              {{ dialog.form.title || "—" }}
            </el-descriptions-item>
            <el-descriptions-item label="绑定里程碑">
              <template v-if="dialog.milestoneKeys.length">
                <el-tag
                  v-for="key in dialog.milestoneKeys"
                  :key="key"
                  size="small"
                  class="tag-gap"
                >
                  {{ key }}
                </el-tag>
              </template>
              <span v-else>—</span>
            </el-descriptions-item>
            <el-descriptions-item label="创建 / 更新">
              {{ fmtTime(dialog.createdAt) }} / {{ fmtTime(dialog.updatedAt) }}
            </el-descriptions-item>
          </el-descriptions>

          <div class="view-messages">
            <div
              v-for="(message, index) in dialog.form.messages"
              :key="message.uid"
              class="view-message"
            >
              <div class="view-message__head">
                <span class="view-message__index">#{{ index + 1 }}</span>
                <strong>{{ message.speaker }}</strong>
              </div>
              <p>{{ message.content }}</p>
            </div>
          </div>
        </template>

        <el-form
          v-else
          :label-position="isMobile ? 'top' : 'right'"
          :label-width="isMobile ? undefined : '100px'"
        >
          <el-form-item label="通讯 key" required>
            <el-input
              v-model="dialog.form.key"
              :disabled="dialog.mode === 'edit'"
              maxlength="48"
              show-word-limit
              placeholder="如 story_first_blood"
            />
            <div class="hint">
              1–48 字，仅允许字母、数字、下划线、点、连字符，且以字母或数字开头。
              <template v-if="dialog.mode === 'create'">
                提交已存在的 key 会更新该条通讯。
              </template>
            </div>
          </el-form-item>

          <el-form-item label="标题" required>
            <el-input
              v-model="dialog.form.title"
              maxlength="200"
              show-word-limit
              placeholder="会话标题"
            />
          </el-form-item>

          <el-form-item
            v-if="dialog.mode === 'edit' && dialog.milestoneKeys.length"
            label="绑定里程碑"
          >
            <el-tag
              v-for="key in dialog.milestoneKeys"
              :key="key"
              size="small"
              class="tag-gap"
            >
              {{ key }}
            </el-tag>
            <span class="hint inline">
              绑定关系在出题台的「题目 → 里程碑」页签维护。
            </span>
          </el-form-item>

          <el-form-item label="消息列表" required>
            <div class="message-editor">
              <div
                v-for="(message, index) in dialog.form.messages"
                :key="message.uid"
                class="message-card"
              >
                <div class="message-card__head">
                  <span class="view-message__index">#{{ index + 1 }}</span>
                  <div class="message-card__tools">
                    <el-button
                      size="small"
                      text
                      :disabled="index === 0"
                      @click="moveMessage(index, -1)"
                    >
                      上移
                    </el-button>
                    <el-button
                      size="small"
                      text
                      :disabled="index === dialog.form.messages.length - 1"
                      @click="moveMessage(index, 1)"
                    >
                      下移
                    </el-button>
                    <el-button
                      size="small"
                      text
                      type="danger"
                      :disabled="dialog.form.messages.length <= 1"
                      @click="removeMessage(index)"
                    >
                      删除
                    </el-button>
                  </div>
                </div>

                <el-input
                  v-model="message.speaker"
                  size="small"
                  maxlength="64"
                  show-word-limit
                  placeholder="角色 / 发件人显示名"
                />
                <el-input
                  v-model="message.content"
                  type="textarea"
                  :rows="3"
                  maxlength="2000"
                  show-word-limit
                  placeholder="消息正文（纯文本，保留换行）"
                />
              </div>

              <el-button
                size="small"
                :disabled="dialog.form.messages.length >= 100"
                @click="addMessage"
              >
                添加消息
              </el-button>
              <span class="hint">
                保存时按数组顺序重新生成 seq，并全量替换原有消息（1–100 条）。
              </span>
            </div>
          </el-form-item>
        </el-form>
      </div>

      <template #footer>
        <el-button @click="dialog.visible = false">
          {{ dialog.mode === "view" ? "关闭" : "取消" }}
        </el-button>
        <el-button
          v-if="dialog.mode !== 'view' && auth.isAdmin"
          type="primary"
          :loading="dialog.saving"
          :disabled="dialog.loading"
          @click="submitSave"
        >
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { useAuthStore } from "@/stores/auth";
import { useIsMobile } from "@/composables/useMediaQuery";
import { getStory, listStories, saveStory } from "@/api/stories";
import { describeApiError } from "@/config/errors";
import { fmtTime } from "@/utils/format";

const auth = useAuthStore();
const isMobile = useIsMobile();
const loading = ref(false);
const stories = ref([]);

const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/;

async function load() {
    loading.value = true;
    try {
        const data = await listStories();
        stories.value = Array.isArray(data?.items) ? data.items : [];
    } catch (err) {
        ElMessage.error(describeApiError(err, { fallback: "剧情通讯加载失败" }));
    } finally {
        loading.value = false;
    }
}

let messageUid = 0;

function blankMessage() {
    return { uid: ++messageUid, speaker: "", content: "" };
}

function resetDialogForm() {
    return {
        key: "",
        title: "",
        messages: [],
    };
}

const dialog = reactive({
    visible: false,
    mode: "view", // view | edit | create
    loading: false,
    saving: false,
    form: resetDialogForm(),
    milestoneKeys: [],
    createdAt: "",
    updatedAt: "",
});

const dialogTitle = computed(() => {
    if (dialog.mode === "create") return "创建剧情通讯";
    if (dialog.mode === "edit") return "编辑剧情通讯";
    return "查看剧情通讯";
});

let detailSeq = 0;

function openCreate() {
    if (!auth.isAdmin) return;
    detailSeq += 1;
    dialog.mode = "create";
    dialog.loading = false;
    dialog.saving = false;
    dialog.form = { key: "", title: "", messages: [blankMessage()] };
    dialog.milestoneKeys = [];
    dialog.createdAt = "";
    dialog.updatedAt = "";
    dialog.visible = true;
}

function onRowClick(row) {
    if (isMobile.value) openStory(row);
}

async function openStory(row) {
    const seq = ++detailSeq;
    dialog.mode = auth.isAdmin ? "edit" : "view";
    dialog.visible = true;
    dialog.loading = true;
    dialog.saving = false;
    dialog.form = { key: row.key, title: row.title || "", messages: [] };
    dialog.milestoneKeys = Array.isArray(row.milestoneKeys) ? row.milestoneKeys : [];
    dialog.createdAt = row.createdAt || "";
    dialog.updatedAt = row.updatedAt || "";

    try {
        const data = await getStory(row.key);
        if (seq !== detailSeq) return;
        const story = data?.story ?? null;
        if (!story) throw new Error("剧情通讯不存在");
        dialog.form = {
            key: story.key || row.key,
            title: story.title ?? "",
            messages: (story.messages ?? []).map((item) => ({
                uid: ++messageUid,
                speaker: item.speaker ?? "",
                content: item.content ?? "",
            })),
        };
        dialog.milestoneKeys = Array.isArray(story.milestoneKeys)
            ? story.milestoneKeys
            : [];
        dialog.createdAt = story.createdAt || "";
        dialog.updatedAt = story.updatedAt || "";
    } catch (err) {
        if (seq !== detailSeq) return;
        dialog.visible = false;
        ElMessage.error(
            describeApiError(err, { fallback: "剧情通讯详情加载失败" }),
        );
    } finally {
        if (seq === detailSeq) dialog.loading = false;
    }
}

function addMessage() {
    if (dialog.form.messages.length >= 100) return;
    dialog.form.messages.push(blankMessage());
}

function removeMessage(index) {
    if (dialog.form.messages.length <= 1) return;
    dialog.form.messages.splice(index, 1);
}

function moveMessage(index, offset) {
    const target = index + offset;
    if (target < 0 || target >= dialog.form.messages.length) return;
    const [item] = dialog.form.messages.splice(index, 1);
    dialog.form.messages.splice(target, 0, item);
}

function validateForm() {
    const key = String(dialog.form.key ?? "").trim();
    if (!KEY_RE.test(key)) {
        return "通讯 key 需为 1–48 字，仅允许字母、数字、下划线、点、连字符，且以字母或数字开头";
    }
    const title = String(dialog.form.title ?? "").trim();
    if (!title || title.length > 200) {
        return "标题需为 1–200 字";
    }

    const messages = dialog.form.messages ?? [];
    if (!messages.length || messages.length > 100) {
        return "消息需为 1–100 条";
    }
    for (const [index, message] of messages.entries()) {
        const label = `第 ${index + 1} 条消息`;
        const speaker = String(message.speaker ?? "").trim();
        const content = String(message.content ?? "").trim();
        if (!speaker || speaker.length > 64) {
            return `${label}：角色需为 1–64 字`;
        }
        if (!content || content.length > 2000) {
            return `${label}：正文需为 1–2000 字`;
        }
    }
    return "";
}

async function submitSave() {
    if (dialog.saving) return;
    const message = validateForm();
    if (message) {
        ElMessage.error(message);
        return;
    }

    dialog.saving = true;
    try {
        const key = String(dialog.form.key ?? "").trim();
        await saveStory({
            key,
            title: String(dialog.form.title ?? "").trim(),
            messages: dialog.form.messages.map((item) => ({
                speaker: String(item.speaker ?? "").trim(),
                content: String(item.content ?? "").trim(),
            })),
        });
        ElMessage.success(
            dialog.mode === "create" ? "剧情通讯已创建" : "剧情通讯已保存",
        );
        dialog.visible = false;
        await load();
    } catch (err) {
        ElMessage.error(
            describeApiError(err, {
                fallback: "剧情通讯保存失败",
                forbidden: "只有 admin 可以修改剧情通讯",
            }),
        );
    } finally {
        dialog.saving = false;
    }
}

onMounted(load);
</script>

<style scoped>
.hint {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
}
.hint.inline {
    margin-left: 8px;
}
.mono {
    font-size: 12px;
}
.tag-gap {
    margin: 2px 6px 2px 0;
}
.story-dialog {
    min-height: 80px;
}
.view-messages {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 14px;
}
.view-message {
    padding: 10px 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 4px;
    background: var(--el-fill-color-blank);
}
.view-message__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
}
.view-message__index {
    font-size: 12px;
    color: var(--el-text-color-secondary);
}
.view-message p {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    line-height: 1.6;
}
.message-editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
}
.message-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 4px;
    background: var(--el-fill-color-blank);
}
.message-card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}
.message-card__tools {
    display: flex;
    gap: 2px;
}
@media (max-width: 768px) {
    .toolbar .hint {
        flex-basis: 100%;
    }
    .story-table :deep(.el-table__row) {
        cursor: pointer;
    }
}
</style>
