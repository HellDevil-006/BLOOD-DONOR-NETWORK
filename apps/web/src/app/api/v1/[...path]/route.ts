import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function resolveBackendOrigin(): string | null {
  const raw =
    process.env.API_INTERNAL_URL ||
    process.env.API_URL ||
    process.env.INTERNAL_API_URL ||
    null;
  if (!raw) return null;
  return raw.startsWith('http') ? raw.replace(/\/$/, '') : `http://${raw.replace(/\/$/, '')}`;
}

async function proxyRequest(
  req: NextRequest,
  context: { params: { path: string[] } },
): Promise<NextResponse> {
  const origin = resolveBackendOrigin();
  if (!origin) {
    return NextResponse.json(
      {
        message:
          'Backend API URL is not configured (set API_INTERNAL_URL or NEXT_PUBLIC_API_URL).',
      },
      { status: 503 },
    );
  }

  const subPath = (context.params.path || []).join('/');
  const search = req.nextUrl.search || '';
  const targetUrl = `${origin}/api/v1/${subPath}${search}`;

  const headers = new Headers();
  const authHeader = req.headers.get('authorization');
  if (authHeader) headers.set('authorization', authHeader);
  const contentType = req.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);

  const method = req.method;
  const body =
    method === 'GET' || method === 'HEAD' ? undefined : await req.text().catch(() => undefined);

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      cache: 'no-store',
    });

    const responseContentType = upstream.headers.get('content-type') || 'application/json';
    if (responseContentType.includes('text/event-stream') && upstream.body) {
      return new NextResponse(upstream.body, {
        status: upstream.status,
        headers: {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive',
        },
      });
    }

    const responseText = await upstream.text();

    return new NextResponse(responseText, {
      status: upstream.status,
      headers: {
        'content-type': responseContentType,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        message: `Backend server is starting up or unreachable (${(error as Error).message}). Please retry in a few seconds.`,
      },
      { status: 502 },
    );
  }
}

export async function GET(req: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(req, context);
}

export async function POST(req: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(req, context);
}

export async function PATCH(req: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(req, context);
}

export async function PUT(req: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(req, context);
}

export async function DELETE(req: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(req, context);
}
