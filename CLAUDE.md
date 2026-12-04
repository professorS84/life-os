@AGENTS.md

## Claude Code specifics

- `AGENTS.md` (imported above) is the single source of project rules. Edit it, not this file; keep this file to Claude-only notes.
- With the Supabase MCP: apply schema changes with `apply_migration`, then rename the migration file so its timestamp equals the version from `list_migrations`; regenerate types with `generate_typescript_types`.
