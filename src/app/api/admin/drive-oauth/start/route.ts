import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { google } from "googleapis"
import { getPublicOrigin } from "@/lib/public-origin"
import { OAUTH_STATE_COOKIE, OAUTH_STATE_MAX_AGE_SECONDS, createOAuthState } from "@/lib/oauth-state"

export async function GET(req: NextRequest) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Non autenticato' }, { status: 401 })

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!serviceKey) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY non configurata' }, { status: 500 })
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, { auth: { persistSession: false } })
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single()
    if (profile?.role !== 'admin') return NextResponse.json({ error: 'Solo gli admin possono eseguire questa operazione' }, { status: 403 })

    const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID
    const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET
    if (!clientId || !clientSecret) return NextResponse.json({ error: 'GOOGLE_DRIVE_CLIENT_ID/SECRET non configurati' }, { status: 500 })

    const redirectUri = `${getPublicOrigin(req)}/api/admin/drive-oauth/callback`
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri)

    // Codice casuale: Google lo rimanda indietro e la callback lo confronta con il cookie
    const state = createOAuthState()
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        state,
        prompt: 'consent',
        // Scope completo: con drive.file l'app vede solo i file creati da lei stessa
        // e dà "file non trovato" sui PDF caricati in altro modo (es. importazione storica).
        scope: ['https://www.googleapis.com/auth/drive'],
    })

    const res = NextResponse.redirect(url)
    res.cookies.set(OAUTH_STATE_COOKIE, state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax', // deve tornare con il redirect di Google
        path: '/api/admin/drive-oauth',
        maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
    })
    return res
}
