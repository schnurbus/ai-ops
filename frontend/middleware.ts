import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
    const refreshToken = request.cookies.get('refresh_token')
    const accessToken = request.cookies.get('access_token')
    const { pathname } = request.nextUrl

    // Public routes that don't require authentication
    const publicRoutes = ['/login', '/register', '/']

    // Check if the current path is a public route
    const isPublicRoute = publicRoutes.some(route => pathname === route || pathname.startsWith(route + '/'))

    // Exclude static files and API routes from middleware
    if (
        pathname.startsWith('/_next') ||
        pathname.startsWith('/static') ||
        pathname.startsWith('/api') ||
        pathname.endsWith('.ico') ||
        pathname.endsWith('.svg') ||
        pathname.endsWith('.png') ||
        pathname.endsWith('.jpg')
    ) {
        return NextResponse.next()
    }

    // If user is not authenticated (no refresh token) and trying to access a protected route
    if (!refreshToken && !isPublicRoute) {
        const loginUrl = new URL('/login', request.url)
        // loginUrl.searchParams.set('from', pathname) // Optional: redirect back after login
        return NextResponse.redirect(loginUrl)
    }

    // If refresh token exists but access token is missing, try to refresh
    if (refreshToken && !accessToken && !isPublicRoute) {
        try {
            // Attempt to refresh the token by calling the backend directly
            // We use the backend URL directly since we are on the server side
            const refreshResponse = await fetch('http://localhost:8080/api/v1/refresh', {
                method: 'POST',
                headers: {
                    'Cookie': `refresh_token=${refreshToken.value}`
                }
            })

            if (refreshResponse.ok) {
                const data = await refreshResponse.json()
                const newAccessToken = data.access_token

                // Create response to continue
                const response = NextResponse.next()

                // Set the new access token cookie
                response.cookies.set('access_token', newAccessToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'lax',
                    maxAge: 15 * 60 // 15 minutes
                })

                return response
            } else {
                // Refresh failed (e.g. invalid refresh token)
                // Redirect to login and clear cookies
                const response = NextResponse.redirect(new URL('/login', request.url))
                response.cookies.delete('refresh_token')
                response.cookies.delete('access_token')
                return response
            }
        } catch (error) {
            console.error('Middleware refresh error:', error)
            // On error, redirect to login
            return NextResponse.redirect(new URL('/login', request.url))
        }
    }

    // If user is authenticated and trying to access login/register, redirect to dashboard (or home)
    if (refreshToken && (pathname === '/login' || pathname === '/register')) {
        return NextResponse.redirect(new URL('/', request.url))
    }

    return NextResponse.next()
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         */
        '/((?!api|_next/static|_next/image|favicon.ico).*)',
    ],
}
