/**
 * 公开分享页用户名脱敏：保留首尾字符，中间全部替换为 *。
 * 长度 <= 2 时整体脱敏，避免短用户名暴露过多信息。
 */
export function maskUsername(name) {
    const chars = Array.from(String(name || '').trim());
    const len = chars.length;
    if (len === 0) return '';
    if (len <= 2) return '*'.repeat(len);
    return chars[0] + '*'.repeat(len - 2) + chars[len - 1];
}
