-- ============================================================================
-- PEER-CARE-MVP — Initial PostgreSQL Schema, RLS Policies, k-Anonymity & Purge
-- Jalankan file ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- Aktifkan ekstensi UUID & kriptografi jika belum aktif
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. Tabel Institusi Kampus (untuk verifikasi domain .ac.id / kode fakultas)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS institutions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email_domain VARCHAR(100) UNIQUE NOT NULL, -- contoh: 'ugm.ac.id' atau 'ui.ac.id'
    access_code VARCHAR(50),                   -- opsional token pilot test 1 fakultas
    counseling_wa_url TEXT DEFAULT 'https://wa.me/6281111111111',
    national_hotline VARCHAR(50) DEFAULT '119 ext. 8',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed contoh institusi untuk pengujian awal
INSERT INTO institutions (id, name, email_domain, access_code)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Kampus Pilot P2MW',
    'kampus.ac.id',
    'PILOT-P2MW-2026'
)
ON CONFLICT (email_domain) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 1. Tabel Identitas Terverifikasi (Privacy-by-Design: terisolasi dari chat)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users_identity (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    institution_id UUID NOT NULL REFERENCES institutions(id),
    email_domain VARCHAR(100) NOT NULL,
    faculty_code VARCHAR(50),
    role VARCHAR(20) CHECK (role IN ('SEEKER', 'PEER', 'SUPERVISOR', 'ADMIN')) NOT NULL DEFAULT 'SEEKER',
    anon_hash VARCHAR(64) UNIQUE NOT NULL, -- SHA-256(user_id + SERVER_SECRET_SALT)
    consent_accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Profil Anonim (Dipakai di seluruh fitur operasional)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS anon_profiles (
    anon_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anon_hash VARCHAR(64) UNIQUE NOT NULL,
    alias_name VARCHAR(50) NOT NULL,
    institution_id UUID NOT NULL REFERENCES institutions(id),
    faculty_code VARCHAR(50),
    is_available BOOLEAN DEFAULT FALSE,        -- Khusus role PEER
    active_session_count INT DEFAULT 0 CHECK (active_session_count >= 0 AND active_session_count <= 2),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_anon_profiles_peer_queue
    ON anon_profiles (institution_id, is_available, active_session_count);

-- ----------------------------------------------------------------------------
-- 3. Hasil Skrining Awal & Triase (TANPA menyimpan teks mentah initial_note)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS triage_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anon_id UUID NOT NULL REFERENCES anon_profiles(anon_id) ON DELETE CASCADE,
    institution_id UUID NOT NULL REFERENCES institutions(id),
    phq4_score INT CHECK (phq4_score BETWEEN 0 AND 12) NOT NULL,
    stressor_tags TEXT[] NOT NULL,             -- e.g. ARRAY['akademik', 'skripsi']
    initial_risk_tier VARCHAR(15) CHECK (initial_risk_tier IN ('LOW', 'MODERATE', 'CRITICAL')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_triage_institution_created
    ON triage_assessments (institution_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Sesi Obrolan Peer-Support
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seeker_anon_id UUID NOT NULL REFERENCES anon_profiles(anon_id),
    peer_anon_id UUID REFERENCES anon_profiles(anon_id),
    assessment_id UUID REFERENCES triage_assessments(id),
    status VARCHAR(20) CHECK (status IN ('WAITING', 'ACTIVE', 'CLOSED', 'ESCALATED')) DEFAULT 'WAITING',
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    purge_at TIMESTAMPTZ,                      -- Diisi ended_at + interval '24 hours'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_status ON chat_sessions (status);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_purge ON chat_sessions (purge_at) WHERE purge_at IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5. Pesan Obrolan Sementara (Auto-Purge maks 24 jam via pg_cron)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    sender_role VARCHAR(10) CHECK (sender_role IN ('SEEKER', 'PEER', 'SYSTEM')) NOT NULL,
    content TEXT NOT NULL,
    safety_flag VARCHAR(15) CHECK (safety_flag IN ('SAFE', 'SOFT_WARNING', 'CRITICAL')) DEFAULT 'SAFE',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
    ON chat_messages (session_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 6. Tiket Eskalasi Opt-In (Hanya terisi kontak jika Seeker setuju dihubungi)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS crisis_escalations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES chat_sessions(id),
    institution_id UUID NOT NULL REFERENCES institutions(id),
    trigger_source VARCHAR(20) CHECK (trigger_source IN ('AI_TRIAGE', 'PEER_MANUAL', 'SEEKER_SELF')) NOT NULL,
    opt_in_contact VARCHAR(100),               -- Nomor WA/Telepon sukarela, NULL jika tidak opt-in
    status VARCHAR(20) CHECK (status IN ('OPEN', 'HANDLED')) DEFAULT 'OPEN',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- Helper Security Definer Functions (Mencegah kebocoran users_identity di RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS VARCHAR
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.users_identity WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_institution_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT institution_id FROM public.users_identity WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_anon_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT ap.anon_id
    FROM public.users_identity ui
    JOIN public.anon_profiles ap ON ap.anon_hash = ui.anon_hash
    WHERE ui.id = auth.uid();
$$;

-- ============================================================================
-- Row-Level Security (RLS) Policies — Prinsip Privacy-by-Design
-- ============================================================================

ALTER TABLE institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE users_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE anon_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE triage_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_escalations ENABLE ROW LEVEL SECURITY;

-- institutions: publik/authenticated boleh membaca metadata dasar untuk validasi domain
CREATE POLICY "institutions_select_all"
    ON institutions FOR SELECT
    USING (true);

-- users_identity: hanya bisa dibaca oleh pemilik akun sendiri (tidak pernah untuk peer/admin lain)
CREATE POLICY "users_identity_select_own"
    ON users_identity FOR SELECT
    TO authenticated
    USING (id = (select auth.uid()));

-- anon_profiles: pengguna boleh melihat profil anonim miliknya sendiri,
-- atau profil lawan bicara pada sesi chat aktif yang melibatkan dirinya.
CREATE POLICY "anon_profiles_select_self_or_active_session"
    ON anon_profiles FOR SELECT
    TO authenticated
    USING (
        anon_id = public.get_my_anon_id()
        OR EXISTS (
            SELECT 1 FROM chat_sessions cs
            WHERE cs.status = 'ACTIVE'
              AND (
                  (cs.seeker_anon_id = public.get_my_anon_id() AND cs.peer_anon_id = anon_profiles.anon_id)
                  OR (cs.peer_anon_id = public.get_my_anon_id() AND cs.seeker_anon_id = anon_profiles.anon_id)
              )
        )
    );

-- PEER boleh memperbarui status online (is_available) miliknya sendiri
CREATE POLICY "anon_profiles_update_peer_availability"
    ON anon_profiles FOR UPDATE
    TO authenticated
    USING (anon_id = public.get_my_anon_id() AND public.get_my_role() = 'PEER')
    WITH CHECK (anon_id = public.get_my_anon_id() AND public.get_my_role() = 'PEER');

-- triage_assessments: Seeker melihat miliknya; Peer melihat asesmen sesi aktifnya
CREATE POLICY "triage_select_own_or_assigned_peer"
    ON triage_assessments FOR SELECT
    TO authenticated
    USING (
        anon_id = public.get_my_anon_id()
        OR EXISTS (
            SELECT 1 FROM chat_sessions cs
            WHERE cs.assessment_id = triage_assessments.id
              AND cs.peer_anon_id = public.get_my_anon_id()
              AND cs.status = 'ACTIVE'
        )
    );

-- chat_sessions: Seeker & Peer hanya melihat sesi miliknya
CREATE POLICY "chat_sessions_select_participants"
    ON chat_sessions FOR SELECT
    TO authenticated
    USING (
        seeker_anon_id = public.get_my_anon_id()
        OR peer_anon_id = public.get_my_anon_id()
    );

-- chat_messages:
-- PENTING: Klien TIDAK diberi izin INSERT langsung!
-- Semua pengiriman pesan WAJIB melewati /api/chat/send (service_role) setelah lolos Safety Pipeline.
CREATE POLICY "chat_messages_select_active_participants"
    ON chat_messages FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM chat_sessions cs
            WHERE cs.id = chat_messages.session_id
              AND (
                  (cs.seeker_anon_id = public.get_my_anon_id() AND cs.status IN ('ACTIVE', 'ESCALATED'))
                  OR (cs.peer_anon_id = public.get_my_anon_id() AND cs.status = 'ACTIVE')
              )
        )
    );

-- crisis_escalations: Hanya SUPERVISOR di institusi yang sama yang boleh membaca & memperbarui
CREATE POLICY "crisis_escalations_supervisor_select"
    ON crisis_escalations FOR SELECT
    TO authenticated
    USING (
        public.get_my_role() = 'SUPERVISOR'
        AND institution_id = public.get_my_institution_id()
    );

CREATE POLICY "crisis_escalations_supervisor_update"
    ON crisis_escalations FOR UPDATE
    TO authenticated
    USING (
        public.get_my_role() = 'SUPERVISOR'
        AND institution_id = public.get_my_institution_id()
    )
    WITH CHECK (
        public.get_my_role() = 'SUPERVISOR'
        AND institution_id = public.get_my_institution_id()
    );

-- ============================================================================
-- Dasbor Epidemiologi Kampus dengan K-Anonymity (Minimal 10 pengguna unik)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_campus_epidemiology(
    p_institution_id UUID,
    p_weeks INT DEFAULT 8
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role VARCHAR;
    v_user_inst UUID;
    v_weekly JSONB;
    v_stressors JSONB;
BEGIN
    v_role := public.get_my_role();
    v_user_inst := public.get_my_institution_id();

    -- Pastikan pemanggil adalah ADMIN atau SUPERVISOR dari institusi tersebut
    -- (Tetap mengizinkan service_role saat auth.uid() IS NULL untuk testing/API server)
    IF auth.uid() IS NOT NULL AND (v_role NOT IN ('ADMIN', 'SUPERVISOR') OR v_user_inst <> p_institution_id) THEN
        RAISE EXCEPTION 'Unauthorized access to campus analytics';
    END IF;

    -- Tren stres mingguan (disembunyikan jika < 10 pengguna unik per minggu)
    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    INTO v_weekly
    FROM (
        SELECT
            date_trunc('week', created_at)::date AS week_start,
            COUNT(DISTINCT anon_id) AS unique_users,
            ROUND(AVG(phq4_score)::numeric, 2) AS avg_phq4,
            COUNT(*) FILTER (WHERE initial_risk_tier = 'LOW') AS tier_low,
            COUNT(*) FILTER (WHERE initial_risk_tier = 'MODERATE') AS tier_moderate,
            COUNT(*) FILTER (WHERE initial_risk_tier = 'CRITICAL') AS tier_critical
        FROM triage_assessments
        WHERE institution_id = p_institution_id
          AND created_at >= NOW() - (p_weeks || ' weeks')::interval
        GROUP BY date_trunc('week', created_at)
        HAVING COUNT(DISTINCT anon_id) >= 10
        ORDER BY week_start ASC
    ) t;

    -- Distribusi pemicu stres (disembunyikan jika < 10 pengguna unik per tag)
    SELECT COALESCE(jsonb_agg(row_to_json(s)), '[]'::jsonb)
    INTO v_stressors
    FROM (
        SELECT
            tag AS stressor,
            COUNT(DISTINCT ta.anon_id) AS unique_users,
            COUNT(*) AS mention_count
        FROM triage_assessments ta,
             LATERAL unnest(ta.stressor_tags) AS tag
        WHERE ta.institution_id = p_institution_id
          AND ta.created_at >= NOW() - (p_weeks || ' weeks')::interval
        GROUP BY tag
        HAVING COUNT(DISTINCT ta.anon_id) >= 10
        ORDER BY unique_users DESC
    ) s;

    RETURN jsonb_build_object(
        'k_anonymity_threshold', 10,
        'weekly_trends', v_weekly,
        'stressor_distribution', v_stressors
    );
END;
$$;

-- ============================================================================
-- Auto-Purge Pesan Obrolan (> 24 jam setelah sesi ditutup)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.purge_expired_chat_messages()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted INT;
BEGIN
    DELETE FROM chat_messages cm
    USING chat_sessions cs
    WHERE cm.session_id = cs.id
      AND cs.purge_at IS NOT NULL
      AND cs.purge_at <= NOW();

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

-- Batasi eksekusi fungsi SECURITY DEFINER agar tidak terbuka untuk role anon/PUBLIC
REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_institution_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_institution_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_anon_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_anon_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_campus_epidemiology(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_campus_epidemiology(UUID, INT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.purge_expired_chat_messages() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_chat_messages() TO service_role;

-- Jadwalkan tiap 1 jam jika ekstensi pg_cron sudah diaktifkan di Supabase
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        PERFORM cron.schedule(
            'peer-care-auto-purge-chat',
            '0 * * * *',
            'SELECT public.purge_expired_chat_messages();'
        );
    END IF;
END
$$;

-- Aktifkan Supabase Realtime untuk tabel sesi & pesan obrolan
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE chat_sessions;
        ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;
