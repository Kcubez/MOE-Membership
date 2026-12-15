BEGIN;
ALTER TABLE moe_auth_user DROP CONSTRAINT moe_auth_user_role_check;
UPDATE moe_auth_user
SET role = CASE role WHEN 'super_admin' THEN 'system_admin' ELSE 'management_admin' END
WHERE role IN ('super_admin', 'admin');
ALTER TABLE moe_auth_user ADD CONSTRAINT moe_auth_user_role_check
  CHECK (role IN ('member', 'system_admin', 'management_admin', 'event_admin'));
COMMIT;
