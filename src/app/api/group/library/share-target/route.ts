import { NextRequest, NextResponse } from 'next/server'
import { POST as quickSharePost } from '../quick-share/route'

export async function POST(req: NextRequest) {
  const res = await quickSharePost(req)
  if (!res.ok) {
    return NextResponse.redirect(new URL('/group/dashboard/library?share_error=1', req.url), 303)
  }
  return NextResponse.redirect(new URL('/group/dashboard/library?shared=1', req.url), 303)
}
