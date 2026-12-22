-- ============================================================================
-- PEER-CARE-MVP — Tabel Survei Kepuasan Pascasesi Anonim (Validasi P2MW)
-- Tidak menyimpan teks refleksi pribadi; hanya skor kelegaan 1-5 & timestamp.
-- ============================================================================

CREATE TABLE IF NOT EXISTS session_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    institution_id UUID NOT NULL REFERENCES institutions(id),
    relief_score INT CHECK (relief_score BETWEEN 1 AND 5) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_feedback_institution
    ON session_feedback (institution_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_session_feedback_session
    ON session_feedback (session_id);

ALTER TABLE session_feedback ENABLE ROW LEVEL SECURITY;

-- Admin & Supervisor boleh membaca agregasi umpan balik di institusinya
CREATE POLICY "session_feedback_admin_supervisor_select"
    ON session_feedback FOR SELECT
    TO authenticated
    USING (
        public.get_my_role() IN ('ADMIN', 'SUPERVISOR')
        AND institution_id = public.get_my_institution_id()
    );
