// iframe 来源归一化。
//
// 后端 allowlist 只接受 https://host[:port]
// 不带路径 / 查询 / 片段，也不带用户名密码。统一走 URL.origin，
export function normalizeIframeOrigin(value) {
    const raw = String(value ?? "").trim();
    if (!raw) return "";

    try {
        const url = new URL(raw);
        if (url.protocol !== "https:") return "";
        if (url.username || url.password) return "";
        if (url.pathname !== "/" || url.search || url.hash) return "";
        return url.origin;
    } catch {
        return "";
    }
}

export default normalizeIframeOrigin;
