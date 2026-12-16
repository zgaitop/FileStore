import { getSessionUser } from '../../../utils/auth/currentUser.js';

export async function onRequest(context) {
    const { request, env, params } = context;
    const db = env.img_d1;

    const me = await getSessionUser(env, request);
    if (!me) return new Response(JSON.stringify({ code: -1, message: '未登录' }), { status: 401, headers: { 'content-type': 'application/json' } });

    if (request.method === 'POST' || request.method === 'DELETE') {
        try {
            await db.prepare('DELETE FROM friendships WHERE id = ? AND (user_id = ? OR friend_id = ?)').bind(params.id, me.id, me.id).run();
            return new Response(JSON.stringify({ code: 0, message: '已拒绝/删除好友' }), { headers: { 'content-type': 'application/json' } });
        } catch (e) { return new Response(JSON.stringify({ code: -1, message: e.message }), { status: 500, headers: { 'content-type': 'application/json' } }); }
    }
    return new Response('Method not allowed', { status: 405 });
}
