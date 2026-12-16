import { resolveOperator, canManageTarget } from '../../../../utils/auth/adminHierarchy.js';

/**
 * 管理员解锁用户：只有用户当前处于锁定状态时才允许操作。
 * POST /api/manage/users/:id/unlock
 */
export async function onRequest(context) {
    const { request, env, params } = context;
    if (request.method !== 'POST') return json({ code: -1, message: 'Method not allowed' }, 405);

    const userId = params.id;
    if (!userId) return json({ code: -1, message: '缺少用户ID' }, 400);

    const db = env.img_d1;
    const operator = await resolveOperator(env, request);
    if (!operator) return json({ code: -1, message: '需要管理员权限' }, 403);

    const target = await db.prepare('SELECT id, locked_until FROM users WHERE id = ?').bind(userId).first();
    if (!target) return json({ code: -1, message: '用户不存在' }, 404);

    const cm = await canManageTarget(env, operator, userId);
    if (!cm.allowed) return json({ code: -1, message: cm.reason }, 403);

    const lockedUntilMs = target.locked_until ? Date.parse(target.locked_until) : 0;
    if (!Number.isFinite(lockedUntilMs) || lockedUntilMs <= Date.now()) {
        return json({ code: -1, message: '该用户当前未处于锁定状态，无需解锁' }, 400);
    }

    await db.prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?')
        .bind(userId).run();

    return json({ code: 0, message: '用户已解锁' });
}

function json(payload, status = 200) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'content-type': 'application/json' }
    });
}
