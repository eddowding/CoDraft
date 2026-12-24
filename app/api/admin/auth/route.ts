import { isAdmin } from '@/lib/admin'
import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase-server'

// Ensure no caching of auth check
export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    const supabase = await createServerSupabase()
    const { data: { user }, error } = await supabase.auth.getUser()

    if (error || !user) {
      return NextResponse.json({ isAdmin: false }, { status: 401 })
    }

    return NextResponse.json({
      isAdmin: isAdmin(user),
      user: { id: user.id, email: user.email }
    })
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
