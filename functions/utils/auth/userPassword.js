/**
 * 普通用户密码工具
 *
 * 存储算法（按项目要求）：
 *   password_salt = 随机盐
 *   password      = md5(md5(明文密码) + password_salt)
 *
 * md5 结果统一使用小写十六进制字符串。
 * Web Crypto 不提供 MD5，因此这里带一个纯 JS 实现，兼容 Worker 与 Node 测试。
 */

export const USER_PASSWORD_RE = /^\S[\s\S]{4,30}\S$/;
export const MAX_LOGIN_FAILURES = 5;
export const LOCK_DURATION_MS = 24 * 60 * 60 * 1000;

export function validateUserPassword(password) {
    if (typeof password !== 'string' || !USER_PASSWORD_RE.test(password)) {
        return '密码需为6-32位字符，且首尾不能有空格';
    }
    return '';
}

export function generatePasswordSalt() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashUserPassword(password, salt = '') {
    const usedSalt = salt || generatePasswordSalt();
    const inner = md5Hex(password);
    return {
        hash: md5Hex(inner + usedSalt),
        salt: usedSalt,
    };
}

export function verifyUserPassword(password, storedHash, salt) {
    if (typeof password !== 'string' || !storedHash || !salt) return false;
    const computed = md5Hex(md5Hex(password) + salt);
    return timingSafeEqualHex(computed, storedHash);
}

function timingSafeEqualHex(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

const MD5_SHIFTS = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = [
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee,
    0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be,
    0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa,
    0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
    0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c,
    0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05,
    0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039,
    0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1,
    0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
];

export function md5Hex(input) {
    const bytes = new TextEncoder().encode(String(input));
    const paddedLength = (((bytes.length + 8) >> 6) + 1) << 6;
    const buffer = new Uint8Array(paddedLength);
    buffer.set(bytes);
    buffer[bytes.length] = 0x80;

    const bitLength = bytes.length * 8;
    const view = new DataView(buffer.buffer);
    view.setUint32(paddedLength - 8, bitLength >>> 0, true);
    view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000) >>> 0, true);

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;

    const words = new Uint32Array(16);
    for (let chunk = 0; chunk < paddedLength; chunk += 64) {
        for (let i = 0; i < 16; i++) words[i] = view.getUint32(chunk + i * 4, true);

        let A = a0;
        let B = b0;
        let C = c0;
        let D = d0;

        for (let i = 0; i < 64; i++) {
            let F;
            let g;
            if (i < 16) {
                F = (B & C) | (~B & D);
                g = i;
            } else if (i < 32) {
                F = (D & B) | (~D & C);
                g = (5 * i + 1) % 16;
            } else if (i < 48) {
                F = B ^ C ^ D;
                g = (3 * i + 5) % 16;
            } else {
                F = C ^ (B | ~D);
                g = (7 * i) % 16;
            }

            F = (F + A + MD5_K[i] + words[g]) >>> 0;
            const s = MD5_SHIFTS[i];
            F = ((F << s) | (F >>> (32 - s))) >>> 0;
            F = (F + B) >>> 0;

            A = D;
            D = C;
            C = B;
            B = F;
        }

        a0 = (a0 + A) >>> 0;
        b0 = (b0 + B) >>> 0;
        c0 = (c0 + C) >>> 0;
        d0 = (d0 + D) >>> 0;
    }

    const out = new Uint8Array(16);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, a0, true);
    outView.setUint32(4, b0, true);
    outView.setUint32(8, c0, true);
    outView.setUint32(12, d0, true);
    return Array.from(out).map((b) => b.toString(16).padStart(2, '0')).join('');
}
