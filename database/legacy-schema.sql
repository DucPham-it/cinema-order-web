-- Compare managed PostgreSQL schemas independently of OIDs and owner names.
WITH managed AS (
  SELECT * FROM pg_namespace WHERE nspname IN ('cinema_core', 'cinema_payment', 'cinema_notification', 'extensions')
), relations AS (
  SELECT c.*, n.nspname AS schema FROM pg_class c JOIN managed n ON n.oid = c.relnamespace
  WHERE n.nspname <> 'extensions'
), routines AS (
  SELECT p.* FROM pg_proc p JOIN managed n ON n.oid = p.pronamespace
  WHERE n.nspname <> 'extensions'
), objects AS (
  SELECT 'schema' AS kind, nspname AS name, to_jsonb(nspowner = (current_user::regrole)::oid) AS definition
    FROM managed
  UNION ALL
  SELECT 'extension', extname, to_jsonb(ARRAY[nspname, extversion])
    FROM pg_extension JOIN managed ON managed.oid = extnamespace
  UNION ALL
  SELECT 'relation', oid::regclass::text, jsonb_build_array(
    relkind, relpersistence, relrowsecurity, relforcerowsecurity, reloptions, relowner = (current_user::regrole)::oid,
    CASE WHEN relkind IN ('v', 'm') THEN pg_get_viewdef(oid) END)
    FROM relations
  UNION ALL
  SELECT 'column', r.oid::regclass::text || '.' || attname, jsonb_build_array(
    attnum, format_type(atttypid, atttypmod), attnotnull, attidentity, attgenerated,
    attcollation::regcollation::text, pg_get_expr(adbin, adrelid))
    FROM relations r JOIN pg_attribute a ON a.attrelid = r.oid
    LEFT JOIN pg_attrdef d ON d.adrelid = r.oid AND d.adnum = a.attnum
    WHERE attnum > 0 AND NOT attisdropped
  UNION ALL
  SELECT 'constraint', r.oid::regclass::text || '.' || conname,
    jsonb_build_array(pg_get_constraintdef(c.oid), convalidated)
    FROM relations r JOIN pg_constraint c ON c.conrelid = r.oid
  UNION ALL
  SELECT 'index', r.oid::regclass::text, jsonb_build_array(pg_get_indexdef(r.oid), indisvalid, indisready)
    FROM relations r JOIN pg_index i ON i.indexrelid = r.oid
  UNION ALL
  SELECT 'sequence', r.oid::regclass::text,
    jsonb_build_array(seqtypid::regtype::text, seqstart, seqincrement, seqmax, seqmin, seqcache, seqcycle)
    FROM relations r JOIN pg_sequence s ON s.seqrelid = r.oid
  UNION ALL
  SELECT 'routine', p.oid::regprocedure::text, jsonb_build_array(replace(pg_get_functiondef(p.oid), chr(13) || chr(10), chr(10)), proowner = (current_user::regrole)::oid)
    FROM routines p
  UNION ALL
  SELECT 'trigger', r.oid::regclass::text || '.' || tgname, jsonb_build_array(pg_get_triggerdef(t.oid), tgenabled)
    FROM relations r JOIN pg_trigger t ON t.tgrelid = r.oid
    WHERE NOT tgisinternal
  UNION ALL
  SELECT 'policy', r.oid::regclass::text || '.' || p.polname, jsonb_build_array(
    p.polcmd, p.polpermissive,
    (SELECT coalesce(jsonb_agg(role_name ORDER BY role_name COLLATE "C"), '[]'::jsonb)
     FROM (
       SELECT CASE role_oid
         WHEN 0 THEN 'PUBLIC'
         WHEN (current_user::regrole)::oid THEN '<owner>'
         ELSE pg_get_userbyid(role_oid)
       END AS role_name
       FROM unnest(p.polroles) AS role_oid
     ) policy_roles),
    pg_get_expr(p.polqual, p.polrelid),
    pg_get_expr(p.polwithcheck, p.polrelid))
    FROM relations r JOIN pg_policy p ON p.polrelid = r.oid
), access_lists AS (
  SELECT 'schema' AS kind, nspname AS name, coalesce(nspacl, acldefault('n', nspowner)) AS acl FROM managed
  UNION ALL
  SELECT 'relation', oid::regclass::text, coalesce(relacl, acldefault(CASE WHEN relkind = 'S' THEN 's'::"char" ELSE 'r'::"char" END, relowner))
    FROM relations WHERE relkind NOT IN ('i', 'I')
  UNION ALL
  SELECT 'column', r.oid::regclass::text || '.' || attname, attacl
    FROM relations r JOIN pg_attribute a ON a.attrelid = r.oid
    WHERE attnum > 0 AND NOT attisdropped
  UNION ALL
  SELECT 'routine', oid::regprocedure::text, coalesce(proacl, acldefault('f', proowner)) FROM routines
  UNION ALL
  SELECT 'default', nspname || '.' || defaclobjtype::text, defaclacl
    FROM pg_default_acl JOIN managed ON managed.oid = defaclnamespace
), grants AS (
  SELECT 'grant ' || kind AS kind, name, jsonb_build_array(
    CASE WHEN grantor = (current_user::regrole)::oid THEN '<owner>' ELSE pg_get_userbyid(grantor) END,
    CASE grantee WHEN 0 THEN 'PUBLIC' WHEN (current_user::regrole)::oid THEN '<owner>' ELSE pg_get_userbyid(grantee) END,
    privilege_type, is_grantable) AS definition
  FROM access_lists CROSS JOIN LATERAL aclexplode(acl)
)
SELECT coalesce(jsonb_agg(jsonb_build_array(kind, name, definition) ORDER BY
  kind COLLATE "C", name COLLATE "C", definition::text COLLATE "C"), '[]')::text AS snapshot
FROM (SELECT * FROM objects UNION ALL SELECT * FROM grants) catalog;
