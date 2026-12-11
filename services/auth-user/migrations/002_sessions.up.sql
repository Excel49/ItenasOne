CREATE TABLE auth_schema.sessions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES auth_schema.users(id) ON DELETE CASCADE,
    refresh_jti uuid NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    CONSTRAINT sessions_expiry_after_creation CHECK (expires_at > created_at)
);

CREATE INDEX sessions_user_active_idx
    ON auth_schema.sessions(user_id, expires_at)
    WHERE revoked_at IS NULL;
