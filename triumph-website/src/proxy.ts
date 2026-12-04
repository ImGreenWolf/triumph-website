import { NextResponse, type NextRequest } from 'next/server'

const ORIGIN_HEADER          = 'origin'
const SEC_FETCH_SITE_HEADER  = 'sec-fetch-site'
const SAME_ORIGIN            = 'same-origin'
const DEVELOPMENT            = 'development'

/**
 * Development only. Payload accepts its auth cookie only when a request carries an
 * Origin header or a same-origin Sec-Fetch-Site header. Browsers send Fetch Metadata
 * headers only to secure origins, so on a plain-HTTP dev host (http://<server-ip>:3000)
 * every page load after login looks logged out and bounces to /admin/login.
 * When neither header is present, mark the request as same-origin, as an HTTPS or
 * localhost browser would. Requests that send an Origin header keep Payload's
 * normal CSRF check, and production passes through unchanged.
 */
export function proxy(request: NextRequest) {

  if (
    process.env.NODE_ENV !== DEVELOPMENT ||
    request.headers.has(ORIGIN_HEADER) ||
    request.headers.has(SEC_FETCH_SITE_HEADER)
  )
    return NextResponse.next()

  const headers = new Headers(request.headers)

  headers.set(SEC_FETCH_SITE_HEADER, SAME_ORIGIN)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*', '/members/:path*'],
}
