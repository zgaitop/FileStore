import { authenticate, AUTH_SCOPE } from "../../utils/auth/authCore.js";

const DEFAULT_MANAGE_CACHE_CONTROL = 'private, no-store, max-age=0';

function withDefaultCacheControl(response) {
  if (response.headers.has('Cache-Control')) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set('Cache-Control', DEFAULT_MANAGE_CACHE_CONTROL);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function errorHandling(context) {
  try {
    return withDefaultCacheControl(await context.next());
  } catch (err) {
    return new Response(`${err.message}\n${err.stack}`, {
      status: 500,
      headers: {
        'Cache-Control': DEFAULT_MANAGE_CACHE_CONTROL,
      },
    });
  }
}

function UnauthorizedException(reason) {
  return new Response(reason, {
    status: 401,
    statusText: 'Unauthorized',
    headers: {
      'Content-Type': 'text/plain;charset=UTF-8',
      'Cache-Control': 'no-store',
      'Content-Length': reason.length,
    },
  });
}

/**
 * 根据请求路径提取所需权限
 * @param {string} pathname - 请求路径
 * @returns {string} 需要的权限类型
 */
function extractRequiredPermission(pathname) {
  const pathParts = pathname.toLowerCase().split('/');

  if (pathParts.includes('delete')) {
    return 'delete';
  }

  if (pathParts.includes('list')) {
    return 'list';
  }

  // 其他 /api/manage 下的操作需要管理权限
  return 'manage';
}

/**
 * 后台专属接口。其余 /api/manage 接口同时供网盘前端的个人文件操作使用，
 * 只要求任一有效登录身份；后台专属接口只接受管理员会话或 manage API Token。
 */
function isAdminOnlyRequest(request) {
  const url = new URL(request.url);
  let pathname = url.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    /* keep the raw path when it is not valid percent-encoding */
  }
  pathname = pathname.replace(/\/+/g, '/').toLowerCase();
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/g, '');
  if (pathname === '/api/manage/list' && url.searchParams.has('action')) return true;
  if (pathname === '/api/manage/quota' && request.method.toUpperCase() !== 'GET') return true;
  if (pathname === '/api/manage/apitokens' || pathname.startsWith('/api/manage/apitokens/')) return true;
  if (pathname === '/api/manage/channeltest' || pathname === '/api/manage/stats') return true;
  if (pathname === '/api/manage/users' || pathname.startsWith('/api/manage/users/')) return true;
  if (pathname === '/api/manage/groups' || pathname.startsWith('/api/manage/groups/')) return true;
  if (pathname.startsWith('/api/manage/sysconfig/')) return true;
  if (pathname.startsWith('/api/manage/batch/')) return true;
  if (pathname.startsWith('/api/manage/block/')) return true;
  if (pathname.startsWith('/api/manage/white/')) return true;
  if (pathname.startsWith('/api/manage/cusconfig/')) return true;
  if (pathname === '/api/manage/tags/batch' || pathname.startsWith('/api/manage/tags/batch/')) return true;
  return false;
}

// CORS 跨域响应头
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, PUT, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

async function authentication(context) {
  // OPTIONS 预检请求不需要鉴权，直接返回 CORS 响应
  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders
    });
  }

  const pathname = new URL(context.request.url).pathname;
  const adminOnly = isAdminOnlyRequest(context.request);
  const requiredPermission = adminOnly ? 'manage' : extractRequiredPermission(pathname);

  const result = await authenticate({
    env: context.env,
    request: context.request,
    requiredPermission,
    authScope: adminOnly ? AUTH_SCOPE.ADMIN : AUTH_SCOPE.EITHER,
  });

  if (!result.authorized) {
    return UnauthorizedException(adminOnly ? 'Administrator login required' : 'You need to login');
  }

  context.data.auth = result;
  return context.next();
}

export const onRequest = [errorHandling, authentication];
