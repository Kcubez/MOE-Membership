ALTER TABLE moe_auth_user DROP CONSTRAINT moe_auth_user_role_check,
  ADD CONSTRAINT moe_auth_user_role_check CHECK (role IN ('member', 'admin', 'super_admin', 'event_admin'));
