import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse, type NextProxy } from 'next/server';

const isPublic = createRouteMatcher(['/', '/sandbox', '/api/health']);
const isAuthPage = createRouteMatcher(['/login(.*)', '/logout(.*)']);
const cloud = clerkMiddleware(async (auth, request) => {
  if (!isAuthPage(request)) await auth.protect();
});

// Public requests never initialize Clerk. Missing credentials fail closed for all APIs.
const proxy: NextProxy = (request, event) => {
  if (isPublic(request)) return NextResponse.next();
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    if (request.nextUrl.pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Cloud services are unavailable.' }, { status: 503 });
    }
    return NextResponse.redirect(new URL('/sandbox', request.url));
  }
  return cloud(request, event);
};

export default proxy;

export const config = {
  matcher: [
    '/((?!_next|.*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico)).*)',
    '/(api|trpc)(.*)',
  ],
};