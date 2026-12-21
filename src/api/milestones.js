import { get } from "./http";

/**
 * @file 管理端里程碑查询（api-9-admin.md「里程碑、统计与权限接口」）。
 *
 * 经 `http.request` 调用，返回值已剥掉统一信封，直接是 `data`。
 * 题目绑定里程碑的维护在出题台逐题接口（`/api/admin/pz/puzzle/:key/milestones`，见 api-12 §五）；
 * 全局 `POST /api/admin/milestones` 当前暂不开放。
 */

/**
 * 管理端里程碑条目（`GET /api/admin/milestones`，camelCase）。
 * @typedef {Object} AdminMilestone
 * @property {string} key 里程碑标识
 * @property {string} title 展示标题
 * @property {"set"|"custom"} kind 判定方式：题目绑定 / 自定义
 * @property {string|null} puzzleKey 所属题目 key；`kind=custom` 为 `null`
 * @property {number} tipsReward 达成后发放的 tips
 * @property {boolean} enabled 是否启用（含停用项）
 * @property {string|null} storyKey 绑定的剧情通讯 key；未绑定为 `null`
 */

/**
 * `GET /api/admin/milestones` 的 `data`：按 kind 分组。
 * @typedef {Object} AdminMilestonesData
 * @property {AdminMilestone[]} set 题目绑定里程碑（staff 只看到自己名下题目的；admin 全部）
 * @property {AdminMilestone[]} custom 自定义里程碑（全局只读）
 */

/**
 * `http.request` 抛出的接口错误。
 * @typedef {import("./http").ApiError} ApiError
 */

/**
 * 读取里程碑列表（按 kind 分组返回）。
 *
 * - 接口：`GET /api/admin/milestones`
 * - 鉴权：需要访问令牌 + staff 及以上
 * - 文档：api-9-admin.md「里程碑、统计与权限接口 · `GET /api/admin/milestones`」
 *
 * @param {Object} [query]
 * @param {string} [query.puzzleKey] 只过滤 `set` 组（题目 key，trim 后 ≤64 字符）；`custom` 不受影响
 * @returns {Promise<AdminMilestonesData>} `data` 本体
 * @throws {ApiError}
 *   - 400 `E_VALIDATION`：`puzzle_key` 超长或非字符串
 *   - 401 `E_AUTH`：未登录或令牌失效
 *   - 403 `E_FORBIDDEN`：角色不足（不是 staff / admin）
 */
export const listMilestones = ({ puzzleKey } = {}) =>
    get("/admin/milestones", puzzleKey ? { puzzle_key: puzzleKey } : undefined);
