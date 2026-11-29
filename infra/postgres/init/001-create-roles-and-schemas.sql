\getenv database_name POSTGRES_DB
\getenv auth_owner_password AUTH_OWNER_PASSWORD
\getenv auth_app_password AUTH_APP_PASSWORD
\getenv complaint_owner_password COMPLAINT_OWNER_PASSWORD
\getenv complaint_app_password COMPLAINT_APP_PASSWORD
\getenv lost_found_owner_password LOST_FOUND_OWNER_PASSWORD
\getenv lost_found_app_password LOST_FOUND_APP_PASSWORD
\getenv directory_owner_password DIRECTORY_OWNER_PASSWORD
\getenv directory_app_password DIRECTORY_APP_PASSWORD

REVOKE ALL ON DATABASE :"database_name" FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE ROLE auth_migrator LOGIN PASSWORD :'auth_owner_password';
CREATE ROLE auth_app LOGIN PASSWORD :'auth_app_password';
CREATE ROLE complaint_migrator LOGIN PASSWORD :'complaint_owner_password';
CREATE ROLE complaint_app LOGIN PASSWORD :'complaint_app_password';
CREATE ROLE lost_found_migrator LOGIN PASSWORD :'lost_found_owner_password';
CREATE ROLE lost_found_app LOGIN PASSWORD :'lost_found_app_password';
CREATE ROLE directory_migrator LOGIN PASSWORD :'directory_owner_password';
CREATE ROLE directory_app LOGIN PASSWORD :'directory_app_password';

GRANT CONNECT ON DATABASE :"database_name" TO auth_migrator, auth_app, complaint_migrator, complaint_app, lost_found_migrator, lost_found_app, directory_migrator, directory_app;

CREATE SCHEMA auth_schema AUTHORIZATION auth_migrator;
CREATE SCHEMA complaint_schema AUTHORIZATION complaint_migrator;
CREATE SCHEMA lost_found_schema AUTHORIZATION lost_found_migrator;
CREATE SCHEMA directory_notification_schema AUTHORIZATION directory_migrator;

GRANT USAGE ON SCHEMA auth_schema TO auth_app;
GRANT USAGE ON SCHEMA complaint_schema TO complaint_app;
GRANT USAGE ON SCHEMA lost_found_schema TO lost_found_app;
GRANT USAGE ON SCHEMA directory_notification_schema TO directory_app;

ALTER ROLE auth_migrator SET search_path = auth_schema, public;
ALTER ROLE auth_app SET search_path = auth_schema, public;
ALTER ROLE complaint_migrator SET search_path = complaint_schema, public;
ALTER ROLE complaint_app SET search_path = complaint_schema, public;
ALTER ROLE lost_found_migrator SET search_path = lost_found_schema, public;
ALTER ROLE lost_found_app SET search_path = lost_found_schema, public;
ALTER ROLE directory_migrator SET search_path = directory_notification_schema, public;
ALTER ROLE directory_app SET search_path = directory_notification_schema, public;

SET ROLE auth_migrator;
CREATE TABLE auth_schema.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
RESET ROLE;
SET ROLE complaint_migrator;
CREATE TABLE complaint_schema.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
RESET ROLE;
SET ROLE lost_found_migrator;
CREATE TABLE lost_found_schema.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
RESET ROLE;
SET ROLE directory_migrator;
CREATE TABLE directory_notification_schema.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
RESET ROLE;

ALTER DEFAULT PRIVILEGES FOR ROLE auth_migrator IN SCHEMA auth_schema GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO auth_app;
ALTER DEFAULT PRIVILEGES FOR ROLE auth_migrator IN SCHEMA auth_schema GRANT USAGE, SELECT ON SEQUENCES TO auth_app;
ALTER DEFAULT PRIVILEGES FOR ROLE complaint_migrator IN SCHEMA complaint_schema GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO complaint_app;
ALTER DEFAULT PRIVILEGES FOR ROLE complaint_migrator IN SCHEMA complaint_schema GRANT USAGE, SELECT ON SEQUENCES TO complaint_app;
ALTER DEFAULT PRIVILEGES FOR ROLE lost_found_migrator IN SCHEMA lost_found_schema GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO lost_found_app;
ALTER DEFAULT PRIVILEGES FOR ROLE lost_found_migrator IN SCHEMA lost_found_schema GRANT USAGE, SELECT ON SEQUENCES TO lost_found_app;
ALTER DEFAULT PRIVILEGES FOR ROLE directory_migrator IN SCHEMA directory_notification_schema GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO directory_app;
ALTER DEFAULT PRIVILEGES FOR ROLE directory_migrator IN SCHEMA directory_notification_schema GRANT USAGE, SELECT ON SEQUENCES TO directory_app;

