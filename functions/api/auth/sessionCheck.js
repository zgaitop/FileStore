import { validateSession } from "../../utils/auth/sessionManager.js";
import { getSessionUser } from "../../utils/auth/currentUser.js";

export async function onRequestGet(context) {
    const { request, env } = context;
    const adminRequired = true;
    const userRequired = true;
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

    const adminSession = await validateSession(env, request, 'admin');
    if (adminSession.valid) {
        return new Response(JSON.stringify({
            valid: true,
            authType: 'admin',
            adminRequired,
            userRequired,
            user: { id: 'admin', username: 'admin', displayName: '管理员', avatar: '', role: 'admin' }
        }), { status: 200, headers });
    }

    const user = await getSessionUser(env, request);
    if (user) {
        return new Response(JSON.stringify({
            valid: true,
            authType: 'user',
            adminRequired,
            userRequired,
            user: {
                id: user.id,
                username: user.username,
                displayName: user.displayName,
                avatar: user.avatar,
                role: user.role
            }
        }), { status: 200, headers });
    }

    return new Response(JSON.stringify({ valid: false, adminRequired, userRequired }), { status: 200, headers });
}
