import { validateUserPassword, hashUserPassword } from '../../../utils/auth/userPassword.js';
import { resolveOperator, canManageTarget } from '../../../utils/auth/adminHierarchy.js';
import { destroyUserSessionsById } from '../../../utils/auth/sessionManager.js';

export async function onRequest(context) {
    const { request, env, params } = context;
    const db = env.img_d1;
    const userId = params.id;

    if (!userId) return json({ code: -1, message: '缺少用户ID' }, 400);

    // 用户管理（含密码设置）只允许管理员会话访问，前台普通用户会话在这里被拒绝
    const operator = await resolveOperator(env, request);
    if (!operator) return json({ code: -1, message: '需要管理员权限' }, 403);

    if (request.method === 'GET') {
        try {
            const user = await db
                .prepare(`SELECT id, username, password_salt, display_name, avatar, role, status,
                    group_id, note, created_at, updated_at, locked_until, failed_login_attempts,
                    CASE WHEN password IS NOT NULL AND password != '' AND password_salt IS NOT NULL AND password_salt != '' THEN 1 ELSE 0 END AS has_password
                    FROM users WHERE id = ?`)
                .bind(userId).first();
            if (!user) return json({ code: -1, message: '用户不存在' }, 404);
            const lockedUntil = user.locked_until || '';
            return json({
                code: 0,
                data: {
                    id: user.id,
                    username: user.username,
                    displayName: user.display_name || '',
                    avatar: user.avatar || '',
                    role: user.role || 'user',
                    status: user.status || 'active',
                    groupId: user.group_id || '',
                    note: user.note || '',
                    createdAt: user.created_at,
                    updatedAt: user.updated_at,
                    hasPassword: !!user.has_password,
                    locked: !!lockedUntil && Date.parse(lockedUntil) > Date.now(),
                    lockedUntil,
                    failedLoginAttempts: Number(user.failed_login_attempts || 0),
                }
            });
        } catch (e) {
            return json({ code: -1, message: e.message }, 500);
        }
    }

    if (request.method === 'PUT') {
        try {
            const body = await request.json();
            const { password, displayName, avatar, role, status, groupId, note } = body;
            const existing = await db.prepare('SELECT id, role, created_by, status FROM users WHERE id = ?').bind(userId).first();
            if (!existing) return json({ code: -1, message: '用户不存在' }, 404);

            // 管理员层级校验：只有上级管理员能修改，且不能修改自己 / 同级 / 无关分支
            const cm = await canManageTarget(env, operator, userId);
            if (!cm.allowed) return json({ code: -1, message: cm.reason }, 403);

            if (password !== undefined && password !== null && password !== '') {
                const passwordError = validateUserPassword(password);
                if (passwordError) return json({ code: -1, message: passwordError }, 400);
                const { hash, salt } = hashUserPassword(password);
                await db.prepare('UPDATE users SET password = ?, password_salt = ? WHERE id = ?')
                    .bind(hash, salt, userId).run();
            }
            if (displayName !== undefined) await db.prepare('UPDATE users SET display_name = ? WHERE id = ?').bind(displayName, userId).run();
            if (avatar !== undefined) await db.prepare('UPDATE users SET avatar = ? WHERE id = ?').bind(avatar, userId).run();
            if (role !== undefined && ['admin', 'user'].includes(role)) {
                await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, userId).run();
                if (role === 'admin') {
                    // 升为管理员：归属当前操作者（若原本无归属）
                    if (!existing.created_by && operator && operator.id) {
                        await db.prepare('UPDATE users SET created_by = ? WHERE id = ?').bind(operator.id, userId).run();
                    }
                } else {
                    // 降为普通用户：其下级上提一级，避免出现无人能管的管理员
                    await db.prepare('UPDATE users SET created_by = ? WHERE created_by = ?').bind(existing.created_by || '', userId).run();
                }
            }
            if (status !== undefined && ['active', 'disabled'].includes(status)) {
                await db.prepare('UPDATE users SET status = ? WHERE id = ?').bind(status, userId).run();
                // 禁用后实时踢下线：清掉该用户的全部会话凭证与登录数据
                if (status === 'disabled' && (existing.status || 'active') === 'active') {
                    await destroyUserSessionsById(env, userId);
                }
            }
            if (groupId !== undefined) await db.prepare('UPDATE users SET group_id = ? WHERE id = ?').bind(groupId, userId).run();
            if (note !== undefined) await db.prepare('UPDATE users SET note = ? WHERE id = ?').bind(note, userId).run();

            return json({ code: 0, message: '用户更新成功' });
        } catch (e) {
            return json({ code: -1, message: e.message }, 500);
        }
    }

    if (request.method === 'DELETE') {
        try {
            const existing = await db.prepare('SELECT id, role, created_by FROM users WHERE id = ?').bind(userId).first();
            if (!existing) return json({ code: -1, message: '用户不存在' }, 404);

            // 管理员层级校验：只有上级管理员能删除，且不能删除自己 / 同级 / 无关分支
            const cm = await canManageTarget(env, operator, userId);
            if (!cm.allowed) return json({ code: -1, message: cm.reason }, 403);

            const countResult = await db.prepare('SELECT COUNT(*) as cnt FROM users').first();
            if (countResult && countResult.cnt <= 1) return json({ code: -1, message: '不能删除最后一个用户' }, 400);

            // 其下级上提一级，避免出现无人能管的管理员
            await db.prepare('UPDATE users SET created_by = ? WHERE created_by = ?').bind(existing.created_by || '', userId).run();

            await db.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
            // 删除后实时踢下线：清掉该用户的全部会话凭证与登录数据
            await destroyUserSessionsById(env, userId);
            return json({ code: 0, message: '用户删除成功' });
        } catch (e) {
            return json({ code: -1, message: e.message }, 500);
        }
    }

    return new Response('Method not allowed', { status: 405 });
}

function json(payload, status = 200) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'content-type': 'application/json' }
    });
}
