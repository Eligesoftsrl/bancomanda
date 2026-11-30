# Test Credentials — Bancomanda Multi-Tenant

## Locale storico (dati esistenti) — Giorgio Bistrot
- **Email**: titolare@giorgiobistrot.it
- **Password**: Giorgio-2XA9-ZSWF
- **Role**: tenant_admin (tenant con `legacy_data: true`)
- Vede i documenti SENZA campo `tenant_id` (dati storici). NON MODIFICARE questi dati nei test: il personale lavora sul DB reale.
- Creato in automatico all'avvio dal backend (env LEGACY_TENANT_*), solo se mancante.

## Superadmin Account
- **Email**: admin@banco.app
- **Password**: BancoAdmin2024!
- **Role**: superadmin (nessun tenant: le API dati rispondono 401)
- **Access**: Dashboard at `/api/admin/dashboard`

## Test Tenant Account (Pizzeria Napoli) — usare QUESTO per i test di scrittura
- **Email**: titolare@pizzeria-napoli.it
- **Password**: Password123!
- **Role**: tenant_admin
- **Tenant**: Pizzeria Napoli (slug: pizzeria-napoli), status attivo

## Team member (staff) of Pizzeria Napoli — login con NOME UTENTE
- **Username**: mario.sala (si scrive nel campo "Email o nome utente")
- **Password**: Sala12345!
- **Role**: staff — sezioni: Ordini + Report e cucina, incassi NASCOSTI (modificabili dal titolare in Impostazioni → Team)

## Impostazioni del titolare (ex rotella del Report)
- Ora si aprono dal profilo: avatar in basso nel menu laterale (tablet/PC) o in alto nell'intestazione (telefono) → `account-menu-button` → "Impostazioni e team" (`account-menu-settings`), solo per il titolare.
- La vecchia password fissa `eligesoft` NON esiste più: si sblocca con la password dell'account con cui si è entrati (verificata dal server, `POST /api/auth/verify-password`).
- Es. Pizzeria Napoli → `Password123!`. 5 errori = blocco 15 minuti (429).
- Blocco login: 5 errori per IP+email, 10 per account → 15 minuti (429). Nota: in preview l'IP di uscita alterna tra 2 indirizzi.

## API Endpoints
- Landing page: `/api/landing` (asset: `/api/landing/assets/{file}`)
- Admin dashboard: `/api/admin/dashboard`
- Login: `POST /api/auth/login` with `{"email": "...", "password": "..."}` → access_token (60 min) + refresh_token (365 gg, rotante)
- Refresh: `POST /api/auth/refresh` `{"refresh_token": "..."}`; Logout: `POST /api/auth/logout`
- Tutte le API dati (/api/orders, /api/dishes, /api/menus, ...) richiedono `Authorization: Bearer <access_token>`
- Pubbliche senza login: `/api/public/menu/today`, `/api/public/menu/{date}` (dati del locale storico)
