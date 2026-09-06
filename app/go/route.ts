import { type NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'ea_funnel_b_v1';
const FUNNELS = ['f1-b', 'f2-b', 'f3-b', 'f4-b', 'f5-b'] as const;

type Funnel = (typeof FUNNELS)[number];

function isFunnel(value: string | undefined): value is Funnel {
  return FUNNELS.includes(value as Funnel);
}

function randomFunnel(): Funnel {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return FUNNELS[value[0] % FUNNELS.length];
}

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const stored = request.cookies.get(COOKIE_NAME)?.value;
  const funnel = isFunnel(stored) ? stored : randomFunnel();
  const destination = new URL(`/f/${funnel}`, request.url);

  request.nextUrl.searchParams.forEach((value, key) => {
    if (key === 'device' || key === 'review') return;
    destination.searchParams.append(key, value);
  });

  const response = NextResponse.redirect(destination, 302);
  response.headers.set('Cache-Control', 'no-store, private');

  if (!isFunnel(stored)) {
    response.cookies.set(COOKIE_NAME, funnel, {
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
    });
  }

  return response;
}
