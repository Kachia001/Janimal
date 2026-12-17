-- Studio uses this role for read-only metadata and MCP requests.
\connect postgres supabase_admin
\getenv db_password POSTGRES_PASSWORD
ALTER ROLE supabase_read_only_user PASSWORD :'db_password';
