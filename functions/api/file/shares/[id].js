import { resolveShareActor } from '../../../utils/auth/shareAuth.js';

export async function onRequest(context) {
    const { request, env, params } = context;
    const db = env.img_d1;

    if (request.method !== 'DELETE') return new Response('Method not allowed', { status: 405 });

    // user_session 直接使用当前用户；API Token 需要用 username 指定分享归属用户
    const username = new URL(request.url).searchParams.get('username') || '';
    const auth = await resolveShareActor(env, request, username);
    if (!auth.ok) return json({ code: -1, message: auth.message }, auth.status);
    const me = auth.actor;

    try {
        // 只能删除自己创建的分享，避免任意登录用户删除他人的分享
        const result = await db
            .prepare('DELETE FROM file_shares WHERE id = ? AND shared_by = ?')
            .bind(params.id, me.id)
            .run();
        const changes = result?.meta?.changes ?? 0;
        if (changes < 1) return json({ code: -1, message: '分享不存在或无权取消' }, 404);
        return json({ code: 0, message: '分享已取消' });
    } catch (e) {
        return json({ code: -1, message: e.message }, 500);
    }
}

function json(payload, status = 200) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'content-type': 'application/json' }
    });
}
