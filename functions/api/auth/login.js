import { fetchSecurityConfig } from "../../utils/sysConfig.js";
import { verifyPassword, rehashIfNeeded } from "../../utils/auth/passwordHash.js";
import {
    validateUserPassword,
    verifyUserPassword,
    MAX_LOGIN_FAILURES,
    LOCK_DURATION_MS,
} from "../../utils/auth/userPassword.js";
import { createSession } from "../../utils/auth/sessionManager.js";
import { getDatabase } from "../../utils/databaseAdapter.js";
import { logActivity } from "../../utils/activityLog.js";
import { checkRateLimit, clearRateLimit } from "../../utils/rateLimiter.js";

/**
 * 网盘页登录：用户名 + 密码。
 * 用户密码使用 md5(md5(password) + salt) 校验，并带账号级失败锁定。
 * 管理后台使用独立的 admin_session 与管理员密码。
 */
export async function onRequestPost(context) {
    const { request, env } = context;
    const body = await request.json();

    const ip = request.headers.get('cf-connecting-ip') || '';

    // IP 级速率限制（保留原有能力）
    const rl = await checkRateLimit(env, ip, 'login');
    if (rl.limited) {
        return errorResponse(`尝试次数过多，请等待 ${rl.retryAfter} 秒后重试`, 429, {
            retryAfterSeconds: rl.retryAfter,
            extraHeaders: { 'Retry-After': String(rl.retryAfter) },
        });
    }

    // authCode 兼容旧客户端字段名
    const username = (body.username || body.authCode || '').trim();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username) return errorResponse('请输入用户名', 400);
    if (!password) return errorResponse('请输入密码', 400);
    const passwordError = validateUserPassword(password);
    if (passwordError) return errorResponse(passwordError, 400);

    const db = env.img_d1;

    // 1. 多用户表：按用户名定位身份
    if (db && typeof db.prepare === 'function') {
        const usersTable = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").first();

        if (usersTable) {
            const user = await db
                .prepare("SELECT id, username, password, password_salt, display_name, avatar, role, status, failed_login_attempts, locked_until FROM users WHERE username = ?")
                .bind(username)
                .first();

            if (!user) return errorResponse('用户名或密码错误', 401);
            if ((user.status || 'active') !== 'active') return errorResponse('账号已被禁用，请联系管理员', 403);

            const now = Date.now();
            const lockedUntilMs = user.locked_until ? Date.parse(user.locked_until) : 0;
            if (Number.isFinite(lockedUntilMs) && lockedUntilMs > now) {
                const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - now) / 1000));
                return errorResponse('账号已被锁定，请在24小时后重试或联系管理员解锁', 423, {
                    lockedUntil: user.locked_until,
                    retryAfterSeconds,
                });
            }

            // 锁定已过期：先清空失败次数，避免下一次输错立刻再次锁定
            if (user.locked_until) {
                await db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?')
                    .bind(user.id).run();
                user.failed_login_attempts = 0;
                user.locked_until = null;
            }

            if (!user.password || !user.password_salt) {
                return errorResponse('该账号尚未设置密码，请联系管理员设置', 403);
            }

            if (!verifyUserPassword(password, user.password, user.password_salt)) {
                const attempts = Number(user.failed_login_attempts || 0) + 1;
                const remaining = Math.max(0, MAX_LOGIN_FAILURES - attempts);

                if (attempts >= MAX_LOGIN_FAILURES) {
                    const lockedUntil = new Date(now + LOCK_DURATION_MS).toISOString();
                    await db.prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?')
                        .bind(attempts, lockedUntil, user.id).run();
                    return errorResponse('密码错误次数过多，账号已锁定24小时，请联系管理员解锁', 423, {
                        lockedUntil,
                        remainingAttempts: 0,
                    });
                }

                await db.prepare('UPDATE users SET failed_login_attempts = ? WHERE id = ?')
                    .bind(attempts, user.id).run();
                return errorResponse(`用户名或密码错误，还可尝试 ${remaining} 次`, 401, { remainingAttempts: remaining });
            }

            // 登录成功：清零失败次数与锁定状态
            await db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?')
                .bind(user.id).run();

            const { cookie } = await createSession(env, 'user');
            const sessionData = {
                userId: user.id,
                username: user.username,
                displayName: user.display_name || user.username,
                avatar: user.avatar || '',
                role: user.role || 'user',
            };
            const sessionKey = cookie.match(/user_session=([^;]+)/);
            if (sessionKey) {
                await db
                    .prepare('INSERT OR REPLACE INTO other_data (key, value, type) VALUES (?, ?, ?)')
                    .bind('manage@session@user_' + sessionKey[1], JSON.stringify(sessionData), 'session')
                    .run();
            }

            await logActivity(env, { userId: user.id, action: 'login', details: '网盘登录', ip });
            await clearRateLimit(env, ip, 'login');

            return new Response(JSON.stringify({
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    displayName: user.display_name || user.username,
                    avatar: user.avatar || '',
                    role: user.role || 'user',
                }
            }), {
                status: 200,
                headers: { 'Set-Cookie': cookie, 'Content-Type': 'application/json' },
            });
        }
    }

    // 2. 未建用户表时，退回旧版全局 authCode 模式（密码即全局认证码）
    const securityConfig = await fetchSecurityConfig(env, { throwOnError: true });
    const rightAuthCode = securityConfig.auth.user.authCode;
    if (!rightAuthCode) return errorResponse('用户不存在，请联系管理员开通', 401);

    const isValid = await verifyPassword(password, rightAuthCode);
    if (!isValid) return errorResponse('用户名或密码错误', 401);

    const adapter = getDatabase(env);
    await rehashIfNeeded(adapter, password, rightAuthCode, 'auth.user.authCode');
    const { cookie } = await createSession(env, 'user');
    await clearRateLimit(env, ip, 'login');
    return new Response('Login success', { status: 200, headers: { 'Set-Cookie': cookie } });
}

function errorResponse(message, status = 401, extra = {}) {
    const { extraHeaders = {}, ...payload } = extra;
    return new Response(JSON.stringify({ code: -1, message, ...payload }), {
        status,
        headers: { 'Content-Type': 'application/json', ...extraHeaders },
    });
}
