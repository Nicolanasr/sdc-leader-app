-- ==============================================================================
-- AUDIT TRIGGER COVERAGE FOR EVERY TABLE IN PUBLIC SCHEMA
-- Ensures all tables (including newer ones like group_archive_items,
-- quartermaster_inventory, inventory_checkouts, inventory_writeoffs,
-- treasury_transactions, event_expenses, event_duties, recruitment_leads,
-- leader_notifications, attendance, push_subscriptions) log to public.audit_logs.
-- ==============================================================================

DO $$
DECLARE
    tbl text;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename NOT IN ('audit_logs', 'ai_token_usage', 'spatial_ref_sys')
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger_fn();',
            tbl,
            tbl
        );
    END LOOP;
END;
$$;

-- Align SELECT policy with app permissions (include amin_serr_group)
DROP POLICY IF EXISTS "Configurators and Group Chiefs can view audit logs" ON public.audit_logs;
CREATE POLICY "Configurators and Group Chiefs can view audit logs"
    ON public.audit_logs
    FOR SELECT
    USING (
        (auth.jwt() -> 'app_metadata' ->> 'role' = 'configurator')
        OR (
            (auth.jwt() -> 'app_metadata' ->> 'role' IN ('chef_groupe', 'assistant_chef_groupe', 'amin_serr_group'))
            AND (group_id IS NULL OR group_id = ((auth.jwt() -> 'app_metadata' ->> 'group_id')::uuid))
        )
    );
