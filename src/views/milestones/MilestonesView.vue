<template>
  <div class="page-card">
    <div class="toolbar">
      <el-input
        v-model="puzzleFilter"
        placeholder="按题目 key 过滤 set（可选）"
        clearable
        class="filter-input"
        :style="{ width: isMobile ? '100%' : '240px' }"
        @keyup.enter="load"
        @clear="load"
      />
      <el-button @click="load">查询</el-button>
      <span class="hint toolbar-hint">
        题目绑定里程碑请在「出题台 → 对应题目 → 里程碑」维护；自定义里程碑由系统触发，只读。
      </span>
    </div>

    <p v-if="isMobile" class="mobile-hint">左右滑动表格查看完整列</p>

    <el-tabs v-model="activeTab">
      <el-tab-pane :label="`题目绑定（${setMilestones.length}）`" name="set">
        <el-table
          v-loading="loading"
          :data="setMilestones"
          border
          stripe
          empty-text="暂无题目绑定里程碑"
        >
          <el-table-column label="标识 key" min-width="150">
            <template #default="{ row }">{{ row.key || "—" }}</template>
          </el-table-column>
          <el-table-column label="标题" min-width="160">
            <template #default="{ row }">{{ row.title || "—" }}</template>
          </el-table-column>
          <el-table-column label="所属题目" min-width="120">
            <template #default="{ row }">
              <code v-if="row.puzzleKey" class="mono">{{ row.puzzleKey }}</code>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="关联剧情通讯" min-width="160">
            <template #default="{ row }">
              <code v-if="row.storyKey" class="mono">{{ row.storyKey }}</code>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="提示点奖励" width="110">
            <template #default="{ row }">{{ row.tipsReward ?? "—" }}</template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.enabled === false ? 'info' : 'success'" size="small">
                {{ row.enabled === false ? "停用" : "启用" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane :label="`自定义（${customMilestones.length}）`" name="custom">
        <el-table
          v-loading="loading"
          :data="customMilestones"
          border
          stripe
          empty-text="暂无自定义里程碑"
        >
          <el-table-column label="标识 key" min-width="150">
            <template #default="{ row }">{{ row.key || "—" }}</template>
          </el-table-column>
          <el-table-column label="标题" min-width="180">
            <template #default="{ row }">{{ row.title || "—" }}</template>
          </el-table-column>
          <el-table-column label="关联剧情通讯" min-width="160">
            <template #default="{ row }">
              <code v-if="row.storyKey" class="mono">{{ row.storyKey }}</code>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="提示点奖励" width="110">
            <template #default="{ row }">{{ row.tipsReward ?? "—" }}</template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.enabled === false ? 'info' : 'success'" size="small">
                {{ row.enabled === false ? "停用" : "启用" }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { listMilestones } from "@/api/milestones";
import { useIsMobile } from "@/composables/useMediaQuery";
import { describeApiError } from "@/config/errors";

const isMobile = useIsMobile();
const loading = ref(false);
const activeTab = ref("set");
const puzzleFilter = ref("");
const setMilestones = ref([]);
const customMilestones = ref([]);

async function load() {
    loading.value = true;
    try {
        const puzzleKey = puzzleFilter.value.trim();
        const data = await listMilestones({
            puzzleKey: puzzleKey || undefined,
        });
        setMilestones.value = Array.isArray(data?.set) ? data.set : [];
        customMilestones.value = Array.isArray(data?.custom) ? data.custom : [];
        if (!puzzleKey && !setMilestones.value.length && customMilestones.value.length) {
            activeTab.value = "custom";
        }
    } catch (err) {
        ElMessage.error(describeApiError(err, { fallback: "里程碑加载失败" }));
    } finally {
        loading.value = false;
    }
}

onMounted(load);
</script>

<style scoped>
.hint {
    font-size: 12px;
    color: var(--el-text-color-secondary);
}
.mono {
    font-size: 12px;
}
@media (max-width: 768px) {
    .toolbar-hint {
        flex-basis: 100%;
    }
}
</style>
