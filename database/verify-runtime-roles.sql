-- Read-only privilege matrix. In cloud, run separately in each service DB as its actual runtime login.
WITH expected(role_name, allowed_schema) AS (VALUES
  ('cinema_core_app', 'cinema_core'),
  ('cinema_payment_app', 'cinema_payment'),
  ('cinema_notification_app', 'cinema_notification')
), schemas(schema_name) AS (VALUES ('cinema_core'), ('cinema_payment'), ('cinema_notification'))
SELECT current_user AS login, e.role_name, s.schema_name, e.allowed_schema = s.schema_name AS expected_access,
       n.oid IS NOT NULL AS schema_exists,
       coalesce(has_schema_privilege(r.oid, n.oid, 'USAGE'), false) AS schema_usage,
       coalesce(has_schema_privilege(r.oid, n.oid, 'CREATE'), false) AS schema_create,
       coalesce(bool_or(has_table_privilege(r.oid, t.oid, 'SELECT,INSERT,UPDATE,DELETE')), false) AS any_table_dml,
       coalesce(bool_and(has_table_privilege(r.oid, t.oid, 'SELECT')
                         AND has_table_privilege(r.oid, t.oid, 'INSERT')
                         AND has_table_privilege(r.oid, t.oid, 'UPDATE')
                         AND has_table_privilege(r.oid, t.oid, 'DELETE')), false) AS all_business_table_dml
FROM expected e CROSS JOIN schemas s
LEFT JOIN pg_roles r ON r.rolname = e.role_name
LEFT JOIN pg_namespace n ON n.nspname = s.schema_name
LEFT JOIN pg_class t ON t.relnamespace = n.oid AND t.relkind = 'r' AND t.relname <> 'schema_migrations'
GROUP BY e.role_name, e.allowed_schema, s.schema_name, r.oid, n.oid
ORDER BY e.role_name, s.schema_name;
