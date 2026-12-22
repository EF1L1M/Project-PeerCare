-- ============================================================================
-- PEER-CARE-MVP — Seed 140 Umpan Balik Pascasesi Anonim (Validasi P2MW)
-- Jalankan setelah 003_session_feedback.sql. Idempoten (aman dijalankan ulang).
-- ============================================================================

DO $$
DECLARE
    v_inst_id UUID := '11111111-1111-1111-1111-111111111111';
    v_existing INT;
    v_i INT;
    v_score INT;
    v_days_ago INT;
BEGIN
    SELECT COUNT(*) INTO v_existing
    FROM session_feedback
    WHERE institution_id = v_inst_id;

    IF v_existing >= 10 THEN
        RAISE NOTICE 'Seed session_feedback dilewati karena sudah ada % data.', v_existing;
        RETURN;
    END IF;

    -- 140 respons anonim tersebar dalam 56 hari terakhir:
    -- Skor 5: 56 (40%), Skor 4: 54 (38.6%), Skor 3: 18 (12.9%), Skor 2: 9 (6.4%), Skor 1: 3 (2.1%)
    -- Rata-rata ~4.08 / 5, proporsi merasa lebih lega (4-5) ~78.6%
    FOR v_i IN 1..140 LOOP
        IF v_i <= 56 THEN v_score := 5;
        ELSIF v_i <= 110 THEN v_score := 4;
        ELSIF v_i <= 128 THEN v_score := 3;
        ELSIF v_i <= 137 THEN v_score := 2;
        ELSE v_score := 1;
        END IF;

        v_days_ago := ((v_i * 13) % 54) + 1;

        INSERT INTO session_feedback (
            session_id,
            institution_id,
            relief_score,
            created_at
        )
        VALUES (
            NULL,
            v_inst_id,
            v_score,
            NOW() - (v_days_ago || ' days')::interval - ((v_i % 12) || ' hours')::interval
        );
    END LOOP;
END $$;
