<!-- 修改密码对话框：顶栏「修改密码」入口打开，走与玩家端一致的 POST /auth/password。 -->
<template>
    <el-dialog
        :model-value="modelValue"
        title="修改密码"
        width="440px"
        :close-on-click-modal="!submitting"
        :close-on-press-escape="!submitting"
        :show-close="!submitting"
        @update:model-value="onVisibleChange"
    >
        <el-form label-position="top" @submit.prevent="onSubmit">
            <el-form-item label="当前密码" :error="errors.oldPassword">
                <el-input
                    ref="oldInputRef"
                    v-model="form.oldPassword"
                    type="password"
                    show-password
                    placeholder="请输入当前密码"
                    autocomplete="current-password"
                />
            </el-form-item>

            <el-form-item label="新密码" :error="errors.newPassword">
                <el-input
                    v-model="form.newPassword"
                    type="password"
                    show-password
                    :placeholder="`${PASSWORD_MIN}–${PASSWORD_MAX} 位`"
                    autocomplete="new-password"
                />
            </el-form-item>

            <el-form-item label="确认新密码" :error="errors.confirmPassword">
                <el-input
                    v-model="form.confirmPassword"
                    type="password"
                    show-password
                    placeholder="再输一次新密码"
                    autocomplete="new-password"
                />
            </el-form-item>

            <!-- 回车即提交：密码框里回车最自然，不让用户非去找按钮 -->
            <button type="submit" class="hidden-submit" tabindex="-1" aria-hidden="true" />
        </el-form>

        <el-alert
            type="warning"
            :closable="false"
            show-icon
            title="修改成功后，所有设备上的登录都会失效"
            description="包括当前这个页面，需要用新密码重新登录。"
        />

        <template #footer>
            <el-button :disabled="submitting" @click="close">取消</el-button>
            <el-button type="primary" :loading="submitting" @click="onSubmit">
                {{ submitting ? "修改中…" : "确认修改" }}
            </el-button>
        </template>
    </el-dialog>
</template>

<script setup>
import { nextTick, reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { apiChangePassword } from "@/api/auth";
import {
    describeApiError,
    extractFieldMessage,
} from "@/config/errors";
import { readApiError, validatePasswordChange } from "@/utils/authValidation";

// 与注册一致的口令长度；真正的判定在服务端，这里只做即时提示
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

const props = defineProps({
    modelValue: { type: Boolean, default: false },
});
// changed：密码已改成功。父组件负责清会话并回登录页（服务端已作废全部令牌）。
const emit = defineEmits(["update:modelValue", "changed"]);

const form = reactive({ oldPassword: "", newPassword: "", confirmPassword: "" });
const errors = reactive({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
});
const submitting = ref(false);
const oldInputRef = ref(null);

function clearErrors() {
    errors.oldPassword = "";
    errors.newPassword = "";
    errors.confirmPassword = "";
}

function resetForm() {
    form.oldPassword = "";
    form.newPassword = "";
    form.confirmPassword = "";
    clearErrors();
}

// 每次打开都从空表单开始：上一次的密码不该留在内存里
watch(
    () => props.modelValue,
    (open) => {
        if (!open) return;
        resetForm();
        nextTick(() => oldInputRef.value?.focus?.());
    },
);

function close() {
    if (submitting.value) return;
    emit("update:modelValue", false);
}

function onVisibleChange(visible) {
    // 提交中不允许用遮罩 / Esc / 关闭按钮关掉：请求还在路上，关掉会让人以为没生效
    if (!visible && submitting.value) return;
    emit("update:modelValue", visible);
}

// 后端错误落到对应输入框；没有字段线索（网络异常等）才弹全局提示
function applyError(error) {
    const { status, code, info } = readApiError(error);

    if (code === "E_VALIDATION") {
        errors.newPassword =
            extractFieldMessage(error, "new_password") ||
            info.reason ||
            "新密码格式不正确";
        errors.oldPassword = extractFieldMessage(error, "old_password");
        return;
    }

    if (code === "E_AUTH" || status === 401) {
        // 「原密码不正确」是最常见的失败，直接标在原密码上，不用再去看提示条
        errors.oldPassword = info.reason || "原密码不正确";
        return;
    }

    ElMessage.error(
        describeApiError(error, {
            fallback: "密码修改失败，请稍后再试",
            forbidden: "当前账号无法修改密码",
        }),
    );
}

async function onSubmit() {
    if (submitting.value) return;
    clearErrors();

    const { ok, errors: formErrors } = validatePasswordChange(form, {
        min: PASSWORD_MIN,
        max: PASSWORD_MAX,
    });
    if (!ok) {
        Object.assign(errors, formErrors);
        return;
    }

    submitting.value = true;
    try {
        // 口令原样提交（不 trim）：与服务端的判定保持一致
        await apiChangePassword({
            old_password: form.oldPassword,
            new_password: form.newPassword,
        });
        emit("changed");
    } catch (error) {
        applyError(error);
    } finally {
        submitting.value = false;
    }
}
</script>

<style scoped>
.hidden-submit {
    display: none;
}
</style>
