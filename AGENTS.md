<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All schedule writes (assign, remove, close week, requests, adjustments, reset) go through the SQL function `ejecutar_comando`; it is the only place enforcing idempotency, revision checks, locking and validation, so the UI never writes turnos directly.
- Cost calculation lives in SQL (`_costos_semana`), used both for freezing on week close and for the cost panel, so the CSV and panel reconcile.
- Sign-in is an email+password form only (no quick buttons); demo accounts are created on demand by a server function when the demo password is used; team identity maps to `persona` by email.
- Team members only see turnos of weeks with `semana.publicada_en` set (enforced in turno RLS); staff publish via `ejecutar_comando('publicar_semana')`, and closing a week also publishes it.
- Paid hours come from SQL `horas_pagadas` (meal deduction from `parametros`), mirrored by `horasPagadas` in reglas.ts; limits (max shift, weekly max, extra-hours-without-reason) live in `parametros`, and `asignar` raises `REQUIERE_MOTIVO:` so the UI asks for a reason and retries with `motivo_extra`.
- Tariffs and week costs are admin-only at the database level (tarifa RLS, costos_semana check); encargado sees neither, so UI must not depend on them for staff.
- Planner shows a 'Conflicto de edición' banner with Recargar on stale revision instead of auto-refreshing, so the manager knows their change was not saved.
- Encargado supplement (parametros.suplemento_encargado) is a fraction applied to the tariff (tariff × (1+pct)) inside _costos_semana for people whose skill starts with 'encargad'; why: keeps panel and CSV costs reconciled in SQL.
- `.env` must stay tracked (published builds only include committed files) and holds only public values; `.env.example` documents placeholders; the service_role key never goes in either.
