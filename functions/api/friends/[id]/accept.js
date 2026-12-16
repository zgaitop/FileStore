import { getSessionUser } from '../../../utils/auth/currentUser.js';

export async function onRequest(context) {
    const { request, env, params } = context;
    const db = env.img_d1;

    const me = await getSessionUser(env, request);
    if (!me) return new Response(JSON.stringify({ code: -1, message: '未登录' }), { status: 401, headers: { 'content-type': 'application/json' } });
    const currentUserId = me.id;

    const friendshipId = params.id;
    if (request.method === 'POST') {
        try {
            const existing = await db.prepare('SELECT * FROM friendships WHERE id = ? AND friend_id = ?').bind(friendshipId, currentUserId).first();
            if (!existing) return new Response(JSON.stringify({ code: -1, message: '请求不存在' }), { status: 404, headers: { 'content-type': 'application/json' } });
            await db.prepare("UPDATE friendships SET status = 'accepted' WHERE id = ?").bind(friendshipId).run();
            return new Response(JSON.stringify({ code: 0, message: '已接受好友请求' }), { headers: { 'content-type': 'application/json' } });
        } catch (e) { return new Response(JSON.stringify({ code: -1, message: e.message }), { status: 500, headers: { 'content-type': 'application/json' } }); }
    }
    return new Response('Method not allowed', { status: 405 });
}
