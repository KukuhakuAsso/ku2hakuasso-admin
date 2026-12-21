import { get, post } from "./http";

/**
 * @file 管理端剧情通讯（api-14-story.md §管理端）。
 *
 * 经 `http.request` 调用，返回值已剥掉统一信封，直接是 `data`。
 * 读取需 staff 及以上；`POST /api/admin/stories` 仅 admin（创建或更新，消息全量覆盖）。
 */

/**
 * 管理端列表里的剧情通讯摘要。
 * @typedef {Object} AdminStorySummary
 * @property {string} key 通讯 key
 * @property {string} title 通讯标题
 * @property {number} messageCount 消息条数
 * @property {string[]} milestoneKeys 绑定了本通讯的里程碑 key 列表（按字母序）
 * @property {string} createdAt 创建时间（ISO 8601）
 * @property {string} updatedAt 更新时间（ISO 8601）
 */

/**
 * 管理端详情里的单条消息。
 * @typedef {Object} AdminStoryMessage
 * @property {number} seq 消息顺序，从 0 开始
 * @property {string} speaker 角色 / 发件人显示名
 * @property {string} content 消息正文（纯文本）
 */

/**
 * 管理端剧情通讯详情。
 * @typedef {Object} AdminStoryDetail
 * @property {string} key 通讯 key
 * @property {string} title 通讯标题
 * @property {AdminStoryMessage[]} messages 消息全文（按 `seq` 升序）
 * @property {string[]} milestoneKeys 绑定了本通讯的里程碑 key 列表（按字母序）
 * @property {string} createdAt 创建时间（ISO 8601）
 * @property {string} updatedAt 更新时间（ISO 8601）
 */

/**
 * `saveStory()` 的请求体。
 * @typedef {Object} StorySaveBody
 * @property {string} key 通讯 key（1–48 字符，字母/数字开头，仅允许字母、数字、下划线、点、连字符）
 * @property {string} title 通讯标题（1–200 字符）
 * @property {{ speaker: string, content: string }[]} messages 1–100 条；按数组顺序重新生成 `seq`
 */

/**
 * `http.request` 抛出的接口错误。
 * @typedef {import("./http").ApiError} ApiError
 */

/**
 * 读取全部剧情通讯（含尚未绑定里程碑 / 尚未被任何队伍解锁的）。
 *
 * - 接口：`GET /api/admin/stories`
 * - 鉴权：需要访问令牌 + staff 及以上
 * - 文档：api-14-story.md §管理端
 *
 * @returns {Promise<{ items: AdminStorySummary[] }>} `data` 本体
 * @throws {ApiError}
 *   - 401 `E_AUTH`：未登录或令牌失效
 *   - 403 `E_FORBIDDEN`：角色不足（不是 staff / admin）
 */
export const listStories = () => get("/admin/stories");

/**
 * 读取单条剧情通讯详情（含消息全文与绑定里程碑）。
 *
 * - 接口：`GET /api/admin/stories/:key`
 * - 鉴权：需要访问令牌 + staff 及以上
 * - 文档：api-14-story.md §管理端
 *
 * @param {string} key 通讯 key（会做 URL 编码）
 * @returns {Promise<{ story: AdminStoryDetail }>} `data` 本体
 * @throws {ApiError}
 *   - 401 `E_AUTH`：未登录或令牌失效
 *   - 403 `E_FORBIDDEN`：角色不足
 *   - 404 `E_NOT_FOUND`：剧情通讯不存在
 */
export const getStory = (key) =>
    get(`/admin/stories/${encodeURIComponent(String(key ?? ""))}`);

/**
 * 创建或更新剧情通讯（**仅 admin**；`key` 已存在时更新标题并全量替换消息）。
 *
 * - 接口：`POST /api/admin/stories`
 * - 鉴权：需要访问令牌 + admin
 * - 文档：api-14-story.md §管理端
 *
 * @param {StorySaveBody} body 请求体
 * @returns {Promise<{ story: AdminStoryDetail }>} 保存后的详情
 * @throws {ApiError}
 *   - 400 `E_VALIDATION`：参数校验失败（`detail.fields` 给字段路径）
 *   - 401 `E_AUTH`：未登录或令牌失效
 *   - 403 `E_FORBIDDEN`：不是 admin
 */
export const saveStory = (body) => post("/admin/stories", body);
