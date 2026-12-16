/**
 * 文件级权限检查。
 *
 * 登录只证明“这是谁”，删除/重命名/移动/修改元数据还必须证明“这个文件属于
 * 当前账号（本人、同组、好友管理授权），或者当前是管理员/后台 Token”。
 */
import { getDatabase } from '../databaseAdapter.js';
import { getSessionUser } from './currentUser.js';

export async function getFileAccessScope(context) {
    const auth = context.data?.auth;
    if (auth?.authorized && auth.authType === 'admin') {
        return { isAdmin: true, user: null, groupIds: new Set() };
    }

    const env = context["env"];
    const user = await getSessionUser(env, context.request);
    if (!user) return null;
    if (user.role === 'admin') return { isAdmin: true, user, groupIds: new Set() };

    const groupIds = new Set();
    if (user.groupId) groupIds.add(user.groupId);
    try {
        const rows = await env.img_d1
            .prepare('SELECT group_id FROM user_groups WHERE user_id = ?')
            .bind(user.id)
            .all();
        for (const row of rows.results || []) {
            if (row.group_id) groupIds.add(row.group_id);
        }
    } catch {
        /* user_groups is optional on older databases */
    }
    return { isAdmin: false, user, groupIds };
}

export async function canAccessFile(context, fileId, { write = false } = {}) {
    const scope = await getFileAccessScope(context);
    if (!scope) return { allowed: false, status: 401, message: '未登录' };
    if (scope.isAdmin) return { allowed: true, scope };

    const db = getDatabase(context["env"]);
    const record = await db.getWithMetadata(fileId);
    if (!record || !record.metadata) {
        return { allowed: false, status: 404, message: '文件不存在' };
    }

    const owner = String(record.metadata.OwnerId || '');
    const group = String(record.metadata.GroupId || '');
    if (owner && owner === scope.user.id) return { allowed: true, scope, record };
    if (group && scope.groupIds.has(group)) return { allowed: true, scope, record };

    if (owner) {
        try {
            const grant = await context["env"].img_d1
                .prepare('SELECT permissions FROM friend_grants WHERE grantor_id = ? AND grantee_id = ?')
                .bind(owner, scope.user.id)
                .first();
            if (grant) {
                const permissions = String(grant.permissions || '').split(',').map((p) => p.trim());
                if (!write || permissions.includes('manage')) {
                    return { allowed: true, scope, record };
                }
            }
        } catch {
            /* a missing grant table means no delegated access */
        }
    }

    return { allowed: false, status: 403, message: '无权访问该文件' };
}
