-- ============================================================================
-- PEER-CARE-MVP — Seed 300 Responden Anonim untuk Demo Presentasi Juri P2MW
-- Jalankan di Supabase SQL Editor SETELAH 001_initial_schema.sql
-- ============================================================================

DO $$
DECLARE
    v_inst_id UUID := '11111111-1111-1111-1111-111111111111';
    v_i INT;
    v_anon_id UUID;
    v_faculty VARCHAR(50);
    v_week_offset INT;
    v_phq4 INT;
    v_tier VARCHAR(15);
    v_tags TEXT[];
    v_created TIMESTAMPTZ;
BEGIN
    FOR v_i IN 1..300 LOOP
        -- Distribusi fakultas (sengaja 7 responden FARMASI untuk uji k-anonymity < 10)
        IF v_i <= 86 THEN v_faculty := 'TEKNIK';
        ELSIF v_i <= 160 THEN v_faculty := 'FEB';
        ELSIF v_i <= 228 THEN v_faculty := 'PSIKOLOGI';
        ELSIF v_i <= 273 THEN v_faculty := 'KESMAS';
        ELSIF v_i <= 293 THEN v_faculty := 'FISIP';
        ELSE v_faculty := 'FARMASI';
        END IF;

        v_week_offset := (v_i % 8); -- tersebar merata 8 minggu terakhir
        v_created := NOW() - ((v_week_offset * 7 + (v_i % 6)) || ' days')::interval;

        -- Simulasi lonjakan skor PHQ-4 pada minggu UTS (week 5-4 lalu) dan UAS (week 1-0 lalu)
        IF v_week_offset IN (0, 1, 4, 5) THEN
            v_phq4 := LEAST(12, GREATEST(0, 5 + (v_i % 7)));
        ELSE
            v_phq4 := LEAST(12, GREATEST(0, 2 + (v_i % 7)));
        END IF;

        IF v_phq4 >= 10 THEN v_tier := 'CRITICAL';
        ELSIF v_phq4 >= 6 THEN v_tier := 'MODERATE';
        ELSE v_tier := 'LOW';
        END IF;

        -- Kombinasi pemicu stres dominan
        CASE (v_i % 6)
            WHEN 0 THEN v_tags := ARRAY['akademik', 'skripsi'];
            WHEN 1 THEN v_tags := ARRAY['skripsi', 'keluarga'];
            WHEN 2 THEN v_tags := ARRAY['akademik', 'finansial'];
            WHEN 3 THEN v_tags := ARRAY['relasi', 'akademik'];
            WHEN 4 THEN v_tags := ARRAY['finansial', 'skripsi'];
            ELSE v_tags := ARRAY['keluarga', 'relasi'];
        END CASE;

        INSERT INTO anon_profiles (
            anon_hash,
            alias_name,
            institution_id,
            faculty_code,
            is_available
        )
        VALUES (
            encode(extensions.digest('seed-p2mw-user-' || v_i::text, 'sha256'), 'hex'),
            'AnonP2MW' || lpad(v_i::text, 3, '0'),
            v_inst_id,
            v_faculty,
            FALSE
        )
        ON CONFLICT (anon_hash) DO UPDATE SET faculty_code = EXCLUDED.faculty_code
        RETURNING anon_id INTO v_anon_id;

        INSERT INTO triage_assessments (
            anon_id,
            institution_id,
            phq4_score,
            stressor_tags,
            initial_risk_tier,
            created_at
        )
        VALUES (
            v_anon_id,
            v_inst_id,
            v_phq4,
            v_tags,
            v_tier,
            v_created
        );
    END LOOP;
END
$$;
