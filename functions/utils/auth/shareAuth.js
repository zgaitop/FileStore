import { getSessionUser } from './currentUser.js';
import { validateApiToken } from './tokenValidator.js';
import { getDatabase } from '../databaseAdapter.js';

/**
 * 解析分享 API 的调用者。
 *
 * - 带 Authorization 头：按 API Token 鉴权，要求 share 权限（manage 兼容），
 *   并且必须通过 username 指定分享归属用户；Token 本身没有用户身份。
 * - 不带 Authorization 头：按 user_session 鉴权，分享归属就是当前登录用户，
 *   GUI 调用不需要传 username。
 */
export async function resolveShareActor(env, request, username = '') {
    const authHeader = request.headers.get('Authorization');

    if (authHeader) {
        const adapter = getDatabase(env);
        const tokenResult = await validateApiToken(request, adapter, 'share');
        if (!tokenResult.valid) {
            const status = /权限/.test(tokenResult.error || '') ? 403 : 401;
            return {
                ok: false,
                status,
                message: 'Token 鉴权失败：' + (tokenResult.error || '无效 Token'),
            };
        }

        const name = typeof username === 'string' ? username.trim() : '';
        if (!name) {
            return {
                ok: false,
                status: 400,
                message: '使用 API Token 时必须提供 username（分享归属用户）',
            };
        }

        const user = await env.img_d1
            .prepare('SELECT id, username, display_name, status FROM users WHERE username = ?')
            .bind(name)
            .first();
        if (!user) return { ok: false, status: 404, message: '用户不存在' };
        if ((user.status || 'active') !== 'active') {
            return { ok: false, status: 403, message: '用户已被禁用' };
        }

        return {
            ok: true,
            viaToken: true,
            actor: {
                id: user.id,
                username: user.username,
                displayName: user.display_name || user.username,
            },
        };
    }

    const me = await getSessionUser(env, request);
    if (!me) return { ok: false, status: 401, message: '未登录' };
    return { ok: true, viaToken: false, actor: me };
}
