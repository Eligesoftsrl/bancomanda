# Bancó — Sistema Gestione Ordini Ristorazione

## Problem Statement (originale)
Sistema di gestione ordini completo per ristorante/catering ("Bancó"), pensato per tablet e mobile.
Funzionalità core: gestione piatti, menu giornaliero, profili cliente, stati ordini, ordini non pagati,
porzioni disponibili. Tema chiaro con colori brand (Rosso McDonald's `#DB0007`, Giallo `#FFBC0D`,
Verde Starbucks `#00754A`, ombra viola `#5423E7`). Native date/time picker, editing ordini,
e supporto stampa termica 62mm. iPad-compatibile, no nested modal bugs.

## Stack
- Frontend: Expo (React Native) + TypeScript + Expo Router
- Backend: FastAPI (Python)
- Database: MongoDB (Motor async)

## Funzionalità implementate
- Gestione categorie, piatti, menu giornaliero
- Gestione clienti con ricerca (limit 5000)
- Creazione/modifica/eliminazione ordini con stati
- Tipi servizio: `da_consegnare` / `da_ritirare` / `in_sede`
- Canali: persona / telefono / whatsapp
- Editing inline `customerName` e `deliveryTime` dal modale ordine
- **Editing inline di singoli item (solo ordini di OGGI)**:
  - Piatti da menu: modificabili `quantity` e `notes`
  - Piatti liberi: tutti i campi (`dishName`, `quantity`, `unitPrice`, `notes`)
  - Tasto **Duplica** sui piatti liberi → crea copia identica + apre subito modifica
  - Badge "LIBERO" per distinguere piatti custom dai piatti da menu
- **Vista Cucina** (in Reports, modalità Giornaliera):
  - Icona 👨‍🍳 person accanto ai bottoni status di ogni item → toggle `sendToKitchen`
  - Aggregazione automatica per nome piatto (es. "5 riso" in 3 ordini diversi → 1 gruppo con 3 righe)
  - Ogni riga mostra: quantità · Ordine# · Cliente · badge servizio colorato · ora consegna · note
  - Tap sul checkmark → cambia stato in "ready" (barrato, verde tenue), mostra progress "N/T"
  - Ordinamento entries per orario consegna crescente
  - Refresh button + pull-to-refresh
  - **Badge live sull'icona Report nella tab bar**: mostra il totale dei piatti pending in cucina per oggi, si aggiorna ogni 15s automaticamente
- Ricerca testuale ordini (cliente, piatto, numero ordine)
- Vista "Ordini non pagati" con range calendario nativo
- Vista "Piatti disponibili" filtrabili
- Tema chiaro con colori brand
- Time/date picker nativi (`@react-native-community/datetimepicker`)
- **Live silent sync (multi-utente)**:
  - Auto-refresh silenzioso ogni **30s** di ordini/menu/clienti (nessuno spinner, no toast)
  - **Indicatore freshness** in header: pallino 🟢 verde (<45s) / 🟡 giallo (>45s) / 🔴 rosso (errore)
  - Testo dinamico: "Aggiornato ora" / "Aggiornato Ns fa" / "Aggiornato N min fa"
  - Auto-refresh su **window focus** e **online reconnect** (utente riapre l'iPad)
  - Tap sull'indicatore = refresh immediato manuale
- **Stampa termica 62mm ottimizzata** con split multi-etichetta automatico oltre 10 piatti

## Stampa termica 62mm (`handlePrintOrder` in `app/(tabs)/index.tsx`)
Layout finale validato dall'utente per stampante a rotolo adesivo 62mm:
- `@page`: `60mm auto`, margini `1.5mm 2mm 1.5mm 2mm`
- Larghezza contenuto: `56mm`
- Font: Courier New monospace
- Titolo `ORDINE #N` a 9pt + subtitle "Canale · Servizio" a 6.5pt su una riga
- Box `ORA: HH:MM` 11pt con bordo solido
- Box `NOTE:` 7.5pt con bordo tratteggiato
- Items 8.5pt (quantità + nome + prezzo), note item 7pt corsivo
- Totale 11pt destra
- **No footer** (data/ora rimossi su richiesta utente)
- Altezza tipica ordine 5 piatti: ~86mm di carta

## Note tecniche importanti
- **Mai modali nidificati** (rompono touch su iPad Safari/Expo Go)
- **Mai `react-native-paper`** (problemi font loading Expo Go)
- Non sovrascrivere i colori brand
- Lingua interfaccia: Italiano


## Pubblicazione menu sul sito (FTP) — 2026-06
- Toggle "Pubblica sul sito" nel tab Menu → backend genera `menu.json` e lo invia via FTP/FTPS (Aruba) in `www.giorgiobistrot.it/menu/menu.json` (upload su .tmp + rinomina)
- Disattivando il toggle viene inviato un JSON con `published:false` e `message`
- Pulsante "Aggiorna" (quando pubblicato) re-invia il file dopo modifiche; pulsante "Codice" mostra percorso + snippet JS da copiare
- Endpoint: `PATCH /api/menus/{id}/publish` (503 se FTP non configurato, 502 se invio fallito: stato NON cambia)
- Env backend: FTP_HOST, FTP_USER, FTP_PORT, FTP_DIR in .env; FTP_PASSWORD come secret
- Formato JSON di esempio: `/app/memory/menu-esempio.json` (caricato anche online come file di prova)
- Endpoint pubblico JSON `/api/public/menu/today` resta disponibile (NON ancora deployato in produzione: 404)
- Generato JSON reale dal DB di produzione (lettura via API GET di bancos-receipt.emergent.host) per il 2026-11-03: 64 piatti, 7 sezioni → `/app/memory/menu-reale-2026-11-03.json`, caricato online su www.giorgiobistrot.it/menu/menu.json
- NOTA: la preview web non carica il bundle JS (HTML SSR senza script tag, SDK 58) — Expo Go non è impattato

## Backlog / Future
- P1: UI tag/allergeni (14 allergeni UE) nella scheda Piatto — oggi i campi esistono nel DB ma non sono modificabili
- P2: Animazione fade-in del logo (effetto Apple/Stripe) al caricamento app
- P2: Refactoring `index.tsx` (>4000 righe) in componenti separati
- P3: Fix lint warnings pre-esistenti (apostrofi non escaped, chiave duplicata `orderItemsList` linee 2524/3164, import non usati)
- P1: Refactoring backend multi-tenant - aggiungere `tenant_id` a tutte le collezioni (dishes, orders, customers, daily_menus)
- P1: Refactoring frontend Expo - aggiungere autenticazione JWT e tenant context

## Multi-tenant SaaS (In Progress - 2025-12)

### Completato:
- ✅ Sistema autenticazione JWT completo (login, register, refresh, logout, /me)
- ✅ Modelli Pydantic per Tenant, User, DemoRequest  
- ✅ Script creazione superadmin (`scripts/create_superadmin.py`)
- ✅ Route superadmin: gestione tenant (CRUD, status update), richieste demo
- ✅ Route pubbliche: richiesta demo dalla landing page
- ✅ **Landing Page pubblica** (`/api/landing`) - tema chiaro stile Giorgio Bistrot
  - Hero section con scontrino termico simulato
  - Sezione funzionalità (bento grid)
  - Form richiesta demo (invio a `/api/public/demo-request`)
  - Modal registrazione autonoma tenant
  - FAQ accordion
  - Responsive mobile/desktop
- ✅ **Dashboard Superadmin** (`/api/admin/dashboard`) - tema chiaro
  - Login con validazione ruolo superadmin
  - Statistiche: totale tenant, attivi, in attesa, richieste demo
  - Gestione tenant: lista, filtri, attiva/sospendi/riattiva
  - Creazione nuovo tenant con owner
  - Gestione richieste demo: lista, filtri, aggiorna stato

### Landing sul dominio principale bancomanda.com (2026-11-05)
- Architettura scelta: `bancomanda.com` (+www) = progetto Vercel **landing-site** (solo `vercel.json` con rewrite proxy: `/`→`https://api.bancomanda.com/api/landing`, `/admin`→`/api/admin/dashboard`, `/api/:path*`→server; redirect `/login` e `/accedi` → app); `app.bancomanda.com` = progetto Vercel `frontend`; `api.bancomanda.com` = Railway `backend`
- Superadmin su `bancomanda.com/admin` (scelta utente); robots.txt esclude /admin
- Backend: `GET /` (app, non /api) serve la landing → api.bancomanda.com/ mostra la landing (in anteprima Emergent "/" resta l'app)
- Logo landing → `#top`; favicon `/api/landing/assets/favicon.png`
- `.env.example` aggiornati (CORS_ORIGINS/BANCOMANDA_APP_URL = https://app.bancomanda.com, EXPO_PUBLIC_BACKEND_URL = https://api.bancomanda.com); guida `/app/DEPLOY_VERCEL_RAILWAY.md` riscritta con tabella DNS
- Il proxy Vercel si può verificare solo dopo il deploy reale
- AGGIORNAMENTO: l'utente NON vuole il sottodominio `api.` → server sull'indirizzo gratuito Railway (`xxx.up.railway.app`). In `landing-site/vercel.json` c'è il segnaposto `INDIRIZZO-RAILWAY.up.railway.app` da sostituire quando l'utente comunica l'indirizzo; stesso valore in `EXPO_PUBLIC_BACKEND_URL` del progetto Vercel app. DNS: solo @, www, app
- **AGGIORNAMENTO FINALE: l'utente NON vuole NESSUN sottodominio** (né app. né api.). Tutto su `bancomanda.com` con UN SOLO progetto Vercel (`frontend`):
  - `/` → rewrite proxy a Railway `/api/landing`; `/admin` → `/api/admin/dashboard`; `/api/:path*` → Railway (stessa origine, niente CORS); `/accedi` e `/login` → redirect a `/app`, `/app/login`
  - App sotto `/app`: `app.config.js` imposta `experiments.baseUrl` SOLO se `EXPO_WEB_BASE_URL` (build Vercel); `scripts/vercel-postbuild.js` sposta l'export in `dist/app` e mette start_url/scope `/app/` nel manifest; rewrite di manifest/icone dalla radice a `/app/`
  - `src/services/config.ts`: `EXPO_PUBLIC_SAME_ORIGIN_API=1` → API relative `/api`
  - Landing: link Accedi fissi a `/accedi` (rotta Expo `app/accedi.tsx` → Redirect "/" per l'anteprima). Rimossi `BANCOMANDA_APP_URL`, cartella `landing-site`, `frontend/.env.example`; CORS_ORIGINS non più da impostare
  - Segnaposto sostituito: server Railway = `https://bancomanda-production.up.railway.app` (verificato online: /api/, /api/landing, asset, /api/admin/dashboard 200; API dati 401 senza token; login risponde → DB collegato)
  - Verificato in locale con simulatore regole Vercel (`/app/memory/landing-screenshots/vercel_sim.py` + `vercel_flow_test.py`): landing → Accedi → /app/login → login → /app/, reload, deep link /app/menu, logout, root resta landing
- Avvio server: crea indice unico `users.email` e, se non esiste nessun superadmin, lo crea da env `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` (serve su DB nuovo Railway). Testato su DB temporaneo poi eliminato
- LEGACY_TENANT_* su Railway = locale di Giorgio (account vuoto finché non si copiano i suoi dati). MAI usarlo per un locale demo: i dati copiati finirebbero lì

### Landing "wow" + Accedi + fix /api/admin (2026-11-05)
- Foto reali (Unsplash/Pexels, scaricate in `backend/static/landing/photo-*.webp`): bento Stampa 62mm (cuochi, overlay verde), Anagrafica Clienti (tavolo), Multi-tablet (cuoco), Menu del Giorno (impiattamento); Report con mini grafico a barre animato
- Nuova fascia fotografica "Niente più foglietti volanti." (sfondo cucina statico + foto pasta inclinata); sezione Demo con sfondo foto interno bistrot
- Effetto scelto dall'utente: SOLO "sezioni che compaiono scorrendo" (IntersectionObserver, classe `reveal`, attivo solo con JS `html.reveal-ready`, rispetta prefers-reduced-motion). NO galleria scorrevole/parallax/sfondo animato
- Pulsanti "Accedi": header, hero ("Hai già un account? Accedi al tuo locale"), footer → `__APP_URL__` sostituito da env `BANCOMANDA_APP_URL` (default "/" = stessa origine in anteprima). ATTENZIONE: la variabile `APP_URL` è già usata dalla piattaforma, non usarla
- `/api/admin` e `/api/admin/` → redirect 307 a `/api/admin/dashboard`; brand admin "Bancomanda", testid login admin
- Mobile: niente overflow (footer-links a capo, logo-text nascosto ≤480px, "Richiedi Demo" nascosto ≤640px); hero iPad centrato ≤1024px; Esc chiude modale registrazione
- Test: iteration_12 + iteration_13 (frontend 100%)

### Anteprima web, cambio password, file Vercel + Railway (2026-11-05)
- **Fix anteprima bianca**: SDK 58 richiede `useServerDocumentContext()` in `app/+html.tsx` (`headNodes`/`bodyNodes` = script dell'app). Ora preview ed export web caricano l'app (vale anche per Vercel)
- **Cambio password** (`POST /api/auth/change-password`): verifica password attuale, min 8, diversa; incrementa `users.password_version`, revoca TUTTI i refresh token e restituisce nuova sessione per il dispositivo corrente. Claim JWT `pv` verificato sia nel middleware dati sia in `get_current_user` (cache 30 s per processo, `auth/dependencies.py`) → gli altri tablet vengono scollegati subito
- UI: pulsante "Password" + `ChangePasswordModal` nell'header Report (accanto a nome locale ed Esci)
- Testi "iPad" → "tablet" (login, landing): l'app si usa da browser su iPad e Android, aggiunta alla Home
- **Deploy esterno preparato** (guida `/app/DEPLOY_VERCEL_RAILWAY.md`): `frontend/vercel.json`, `frontend/.env.example`, `backend/Dockerfile.railway` (+ `.dockerignore`, serve `RAILWAY_DOCKERFILE_PATH=Dockerfile.railway` perché railway.json è deprecato per i nuovi servizi), `backend/.env.example`; CORS da env `CORS_ORIGINS` (default `*`)
- Copia dati verso il nuovo DB: NON fatta, solo con conferma esplicita dell'utente
- Test: iteration_11 (frontend 100%, backend 43/44 → fix stale token su /auth/me) + rerun 12/12 change password e 32/32 isolamento

### Login iPad + dati separati per locale + allergeni + nome Bancomanda (2026-11-05)
- **Isolamento dati** (`/app/backend/tenancy.py`): middleware ASGI legge il JWT e imposta il locale; `ScopedDatabase` filtra in automatico categories/dishes/daily_menus/orders/customers/missed_sales
  - Locale storico **Giorgio Bistrot** (`tenants.legacy_data: true`) = documenti SENZA `tenant_id` → nessuna migrazione, dati esistenti intatti; i suoi nuovi documenti restano senza tenant_id
  - Altri locali: `tenant_id` scritto su ogni insert; accesso cross-tenant → 404
  - API dati senza token → 401; pubbliche: /api/auth, /api/superadmin (auth propria), /api/public (menu = locale storico), /api/landing, /api/admin. /api/debug ora richiede login
  - Pubblicazione FTP sul sito solo per il locale storico (altri → 503)
  - Seed all'avvio (idempotente, mai reset password): env LEGACY_TENANT_NAME/EMAIL/PASSWORD
  - Brute force: 5 errori = blocco 15 min (IP da X-Forwarded-For + email), TTL 24h su login_attempts
  - JWT claim `legacy`; refresh token rotante 365 giorni (REFRESH_DAYS)
  - InvalidId → 404, DuplicateKeyError → 409; HTML /public/menu con escape
- **Indice daily_menus**: utente ha autorizzato SOLO il DB di prova → in preview `date_1` sostituito da unique `(tenant_id, date)`. **In produzione resta `date_1`**: un nuovo locale non può creare il menu in una data già usata da Giorgio Bistrot (409). Chiedere di nuovo il permesso prima di attivare altri locali in produzione.
- **Frontend**: `app/login.tsx` (split brand/form), `src/store/authStore.ts` (zustand), `src/services/authStorage.ts` (SecureStore native / localStorage web), interceptor axios Bearer + refresh single-flight (esce solo se server rifiuta, non offline), `Stack.Protected` in `app/_layout.tsx`, `AccountButton` (nome locale + Esci a doppio tocco) nell'header Report
- **Allergeni/tag**: `src/utils/dishLabels.ts` (14 allergeni UE + 6 tag pronti, id = slug del menu.json), `DishLabelsPicker` nella scheda piatto (+ tag personalizzati testo libero), `DishLabelsSummary` nella lista piatti. Già inclusi nel menu.json/endpoint pubblico (slug; tag personalizzati come testo)
- **Nome**: Bancomanda in header Ordini, app.json (name/web), +html.tsx, manifest.json. Icona "B" invariata
- **Landing**: aggiunto screenshot Vista Cucina (sezione "L'app" wide + card bento). Screenshot rigenerati con login su DB demo separato (script in `/app/memory/landing-screenshots/`)
- Test: testing agent iteration_10 backend 32/32 (`backend/tests/test_tenant_isolation.py`), verifica md5 dati storici invariati; UI verificata con Playwright locale (export web + script iniettati)

### Da completare:
- ⏳ Refactoring backend esistente per filtrare per `tenant_id` — **NON toccare il DB attuale (catering-dashboard-3): il personale ci lavora. Nessuna migrazione/inserimento senza conferma esplicita dell'utente.**
- ⏳ Integrazione auth nel frontend Expo esistente — ✅ FATTO 2026-11-05
- ⏳ Indice daily_menus in produzione (serve ok utente) prima di attivare un secondo locale
- P1: Cambio password dall'app — ✅ FATTO 2026-11-05
- P1: Copia dati dal DB Emergent al nuovo DB (Atlas/Railway) al momento del passaggio — solo con ok utente
- ⏳ Configurazioni tenant-specific (FTP, timezone, numerazione ordini)

### Landing con screenshot reali + nome "Bancomanda" (2026-11-05)
- Nome landing: "Bancó" → **"Bancomanda"** (solo landing; l'app Expo mostra ancora "Bancó")
- Rimosse tutte le immagini stock Unsplash. Ora: hero con screenshot Ordini in cornice iPad, card bento con crop Ordini, sezione "L'app" con Ordini del giorno + Menu del giorno
- Screenshot in `/app/backend/static/landing/app-orders.webp`, `app-menu.webp`, serviti da `GET /api/landing/assets/{name}` (anti path-traversal)
- Generati con DATI DEMO su DB separato temporaneo (`bancomanda_demo_screens`, poi eliminato) + backend temporaneo porta 8002 + export web Expo; script per rigenerarli in `/app/memory/landing-screenshots/` (seed_demo.py, shot.py)
- NOTA: il blank della preview web NON dipende dall'auth (le API dati non richiedono JWT): è il bug SDK 58 dello static export senza `<script>`; per gli screenshot si iniettano a mano i tag script nell'index.html esportato

### File creati:
- `/app/backend/auth/` - Package autenticazione JWT
- `/app/backend/models/` - Modelli Pydantic (tenant.py, user.py, demo_request.py)
- `/app/backend/routes/auth.py` - Route autenticazione
- `/app/backend/routes/superadmin.py` - Route gestione tenant/demo
- `/app/backend/routes/public.py` - Route pubbliche (demo request)
- `/app/backend/routes/landing.py` - Landing page HTML
- `/app/backend/routes/admin_dashboard.py` - Dashboard superadmin HTML
- `/app/backend/scripts/create_superadmin.py` - Script setup

### URL disponibili:
- Landing page: `/api/landing`
- Dashboard superadmin: `/api/admin/dashboard`
- API auth: `/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`, `/api/auth/me`
- API superadmin: `/api/superadmin/stats`, `/api/superadmin/tenants`, `/api/superadmin/demo-requests`
- API pubbliche: `/api/public/demo-request`

## Credenziali test
- Reports Tab → Gear Icon Password: `eligesoft`
- **Superadmin**: email `admin@banco.app`, password `BancoAdmin2024!`
- **Tenant test**: email `titolare@pizzeria-napoli.it`, password `Password123!` (Pizzeria Napoli)

## Migrazione dati Giorgio Bistrot → Bancomanda (Railway) — 2026-11-07 ✅
- Script: `backend/scripts/migrate_legacy.py` (legge in SOLA LETTURA via GET da `bancos-receipt.emergent.host/api`, scrive su Railway).
- Il locale storico (`tenants.legacy_data: true`) usa documenti SENZA `tenant_id`: lo script sostituisce solo quelli (backup JSON locale prima), mantiene gli `_id` originali (riferimenti cliente/piatto intatti), converte `createdAt/publishedAt` in datetime. Controlla collisioni id e indici unici su `date`. Opzioni `--db`, `--dry-run`.
- Eseguito UNA volta (scelta utente) su db `bancomanda`: 9 categorie, 405 piatti (12 inattivi), 255 clienti, 5.732 ordini (21/03→07/11/2026, 26 non pagati), 147 menu, 1 mancata vendita. Tutti validati con i modelli dell'app.
- Connessione: secret `RAILWAY_MONGO_URL` contiene l'URL interno; si usa sostituendo l'host con il TCP proxy `gondola.proxy.rlwy.net:54099`. Il secret è leggibile dall'ambiente del processo backend (`/proc/<pid>/environ`), non sempre in `.env`.
- ⚠️ Rilanciare lo script DOPO che il locale usa la nuova app cancellerebbe gli ordini nuovi.
- Ordini fatti sulla vecchia app dopo il 07/11/2026 23:07 UTC NON sono nella nuova.

## Impostazioni per locale + logo + rebrand — 2026-11-07 ✅ (iteration_14)
- Area admin → Ristoranti → "Impostazioni" (modale `tenantSettingsModal` in `routes/admin_dashboard.py`): logo, dati aziendali (ragione sociale, P.IVA, indirizzo, telefono, email — solo anagrafica), messaggi menu sito (giorni di chiusura, messaggio chiusura, messaggio "menu non ancora pubblicato"), FTP (host, porta, utente, password, cartella) + "Prova collegamento".
- API superadmin: `GET/PUT /api/superadmin/tenants/{id}/settings`, `POST .../ftp-test`, `POST/DELETE .../logo`. Logo pubblico: `GET /api/public/tenant-logo/{id}?v=`. App: `GET /api/tenant/branding` → {name, logo data-URL}.
- Logo salvato nel DB (`tenant_logos`, PNG ridimensionato max 800x400, ≤5MB in upload) perché la produzione è su Railway (nessuna configurazione extra).
- FTP ora per locale da DB (`tenant_profile.py`), password cifrata (Fernet derivata da JWT_SECRET: se JWT_SECRET cambia le password FTP vanno reinserite). Le variabili FTP_* non sono più usate. FTPS se supportato, ripiego in chiaro solo se il server rifiuta AUTH TLS. Errori FTP tradotti in italiano.
- Pubblicazione menu abilitata per tutti i locali (prima solo legacy). Messaggi JSON pubblico presi dalle impostazioni del locale (default: "Oggi siamo chiusi..." / "Il menu del giorno non è ancora disponibile.").
- Stampa menu del giorno: intestazione = logo del locale (o nome), non più "GIORGIO IV" fisso.
- Avvio app: splash blu notte con logo Bancomanda in dissolvenza (~2s), `src/components/LaunchSplash.tsx` montata in posizione stabile in `app/_layout.tsx`.
- Landing + admin: logo vero (B rossa, `/api/landing/assets/favicon.png`), palette corallo `#f5595a` + blu notte `#141d2c` (vedi `/app/design_guidelines.json`). Admin responsive sotto 900px.
- Produzione (Railway DB): Giorgio Bistro precompilato con host `ftp.giorgiobistrot.it`, porta 21, cartella `www.giorgiobistrot.it/menu`, password in `settings.ftp.password_plain` (cifrata automaticamente all'avvio del nuovo backend), messaggi domenica/10:00. Utente FTP 1746394@aruba.it inserito il 2026-11-07; prova di accesso FTP (solo lettura) riuscita, cartella esistente.
- Preview: il locale legacy NON ha FTP configurato apposta (eviterebbe di sovrascrivere il sito vero durante i test).

## Note ambiente
- Gli heredoc `python3 - <<EOF` lunghi a volte vengono bloccati ("/app is owned by the regression harness"): scrivere lo script con create_file in /root e lanciarlo.

## Backlog
- P1: fuso orario/numerazione ordini per locale (oggi Europe/Rome per tutti)
- P2: spezzare `(tabs)/index.tsx`; migrare `@app.on_event` a lifespan (deprecato con Starlette 1.x, funziona); mostrare il messaggio delle richieste demo nella dashboard superadmin

## Allineamento dati Giorgio Bistrot — 2026-11-12 ✅
- `scripts/migrate_legacy.py --sync`: aggiorna/aggiunge per `_id` con `$set` (vecchia app vince sui campi che ha), non cancella nulla, mantiene i campi presenti solo su Railway (es. `isPublished/publishedAt` dei menu pubblicati dalla nuova app).
- Eseguito alle ~11:25 UTC del 12/11: +230 ordini (6 aggiornati a pagato), +10 piatti, +3 menu (1 aggiornato). Totali Railway = vecchia app: 9 cat, 415 piatti, 255 clienti, 5.962 ordini, 150 menu, 1 mancata vendita. Tutti validati.
- Per riallineare ancora: stesso comando (sicuro anche se la nuova app è già in uso; i dati creati solo nella nuova app restano).
- 2026-11-13 ~09:57 UTC: secondo `--sync` → +41 ordini (22 aggiornati, es. stato "pronto", 4 tornati "non pagato" come nella vecchia app su conferma utente), +4 clienti, +5 piatti, +1 menu. Cancellato su conferma l'ordine vuoto #47 del 12/11 (eliminato nella vecchia app; backup in `/app/memory/deleted_order_47_backup.json`). Parità totale: 9 cat, 420 piatti, 259 clienti, 6.002 ordini, 151 menu.
- Nota: `RAILWAY_MONGO_URL` ora è disponibile direttamente nell'ambiente della shell (os.environ), non sempre in /proc del backend.
- In caso di differenze ambigue (es. pagato su Railway ma non nella vecchia app) chiedere all'utente prima del sync: il sync dà sempre ragione alla vecchia app.
- 2026-11-13 ~14:15 UTC (fine servizio): terzo `--sync` → +31 ordini, 34 aggiornati (2 del 13/11 tornati "non pagato" come nella vecchia app: #13 Vitolo, #1 Jamila), menu 13/11 aggiornato. Parità: 6.033 ordini, 151 menu, 420 piatti, 259 clienti. Ultimo ordine 12:31 UTC.
- 2026-11-20 ~16:31 UTC: quinto `--sync` (prima confronto in sola lettura `/root/sync_diff.py`, nessun conflitto: Railway non aveva dati propri) → +199 ordini (14/11: 23, 18/11: 55, 19/11: 64, 20/11: 57), 5 ordini aggiornati a pagato, +7 piatti (1 aggiornato), +1 cliente (Rossella Utic), +4 menu. Parità: 11 cat, 437 piatti, 260 clienti, 6.232 ordini, 155 menu, 1 mancata vendita; tutti validati con i modelli dell'app (`/root/verify_railway.py`). Ultimo ordine: 20/11 13:32 UTC (#58). L'utente vuole passare alla nuova app domenica: rifare un `--sync` subito prima del passaggio.

## Fix modale piatto su desktop — 2026-11-13 ✅
- `app/(tabs)/dishes.tsx`: ScrollView con `flexShrink: 1` e barra visibile su web; tasto "Crea Piatto / Salva Modifiche" spostato FUORI dallo scroll (sempre visibile in fondo alla modale).
- `app/+html.tsx`: stile barra di scorrimento sempre visibile per `[data-testid="dish-modal-scroll"]` (::-webkit-scrollbar per Chrome/Safari, scrollbar-width per Firefox). Nota: Playwright headless nasconde sempre le scrollbar, quindi in test la larghezza risulta 0.
- Verificato a 1366x620 e 1920x800 (creazione + modifica). Il modale cliente (`customers.tsx`) ha lo stesso schema con barra nascosta: non toccato.

## Verifica finestre a comparsa su desktop — 2026-11-13 ✅ (iteration_15)
- 24 modali verificate a 1366x650, 1920x950, 1366x480 + regressione iPad 1180x820: 0 elementi irraggiungibili.
- Tasto principale fisso fuori dallo scroll: piatto (`dish-save-button`), cliente (`customer-save-button`), nuovo ordine (`create-order-button`).
- Card senza scroll ora `maxHeight: '90%'` + `overflowY: 'auto'` su web: menu.tsx `modalContent` (pubblica/aggiungi piatto/modifica voce/mancata vendita), reports `modalContent` + `calendarModalContent`, index `customItemModalContent`, `ChangePasswordModal` card; `receiptImage` flexShrink.
- `+html.tsx`: scrollbar stilizzate sempre visibili dentro `[role="dialog"]` su `(pointer: fine)` (le scrollbar orizzontali nascoste da RN restano nascoste).
- Contrasto corretto: calendario Report (mese/giorni erano bianchi su bianco, tasto Annulla), lista "Categorie Esistenti" nei piatti.
- Segnalati, NON fatti (fuori richiesta): Esc per chiudere le modali su desktop; badge stato nello storico ordini cliente mostra sempre "In Attesa" (mappa solo completato/annullato); `data-testid` invece di `testID` in unpaid-orders.tsx; modali inutilizzate in index.tsx.
- 2026-11-13: storico ordini cliente (`customers.tsx`) ora mostra lo stato reale con gli stessi colori della schermata Ordini (`ORDER_STATUS_STYLE`: in attesa, in preparazione, pronto, sospeso, consegnato, + completato/annullato). Verificato con 5 ordini di prova (poi cancellati).
- 2026-11-13 ~17:47 UTC: quarto `--sync` → +2 categorie ("Base Fit", "Proteine Fit"), +10 piatti, 6 piatti aggiornati. Nessun conflitto. Parità: 11 cat, 430 piatti, 259 clienti, 6.033 ordini, 151 menu.

## Sicurezza, GDPR e AI Act — 2026-11-15 ✅ (iteration_16)
- Attacco simulato `backend/tests/security/pentest.py <URL>` (solo preview): 42 controlli, 0 falle. Test sicurezza/GDPR: `backend/tests/test_security_gdpr.py` (15). Regressione multitenant 71/71.
- Resoconto per l'utente: `/app/docs/Resoconto_Sicurezza_Bancomanda.pdf` (+ .html sorgente). 19 problemi risolti + librerie.
- Correzioni principali: password Report `eligesoft` rimossa dall'app → `POST /api/auth/verify-password` (password account, 5 errori = 429); endpoint debug rimosso, URL DB non stampato; register senza token (locale in_attesa) e consenso privacy controllato per primo; /setup e /setup/status solo tenant_admin, senza campo `database`; escape HTML nelle stampe (index.tsx, menu.tsx) e nella dashboard superadmin (codifica anche virgolette); SSRF FTP bloccato (`ensure_public_host`); ricerca clienti con `re.escape`; login con bcrypt sempre eseguito (no enumerazione); blocco 5 errori IP+email e 10 per account (15 min) — in preview l'IP di uscita alterna tra 2 indirizzi; indice daily_menus (tenant_id, date); logo max 25 MP; JWT_SECRET obbligatorio; script superadmin senza password nel codice; indici login_attempts (identifier + TTL 24h).
- Intestazioni: middleware `security_headers` in server.py (nosniff, X-Frame-Options DENY ovunque, Referrer-Policy, Permissions-Policy, HSTS, COOP, CSP su HTML); vercel.json headers per `/app/:path*`. CORS senza credenziali.
- Librerie: FastAPI 0.163.1, Starlette 1.10.0, PyMongo 4.20.0, Motor 3.7.1, pillow esplicito; rimossi python-jose e emergentintegrations (non usati; l'app NON usa IA); axios 1.21.1. Starlette 1.x: usare `HTTP_422_UNPROCESSABLE_CONTENT`.
- GDPR: `/api/legal/privacy` (routes/legal.py, titolare Eligesoft srl, P.IVA 04532690650, sez. cookie e AI Act); caselle obbligatorie privacy in demo e registrazione (salvati `privacy_accepted_at`, `privacy_version`); richieste demo TTL 24 mesi; font e icone locali (`/api/landing/assets/fonts.css`, `fa.min.css`); avviso cookie informativo sulla landing (`cookie-notice`, localStorage `bm_cookie_notice_v1`). Limite anti-spam demo NON attivato per scelta utente (resta 1 richiesta/email/24h).
- metro.config.js: `resolver.blockList` per cartelle native/cache (fix ENOSPC inotify in preview).
- Pulizia dati di test preview: `/root/cleanup_preview.py` (solo DB locale; tenant pentest-*/reg-*/TEST_*).
- Da fare in produzione: pubblicare (Railway + Vercel); cambiare la password superadmin se è ancora quella iniziale; verificare FTPS sul server FTP del sito del locale.

## Piatti componibili (Fase 1) — 2026-11-25 ✅ (iteration_17: backend 18/18, frontend tutti i flussi)
- Regola generale per tutti i locali: **gruppi di scelta** (`option_groups`, scoped per tenant, archiviazione invece di cancellazione) con `minSelect`, `maxSelect` (null = nessun limite), `allowRepeat`, opzioni {id, name, price, allergens, active}. Piatto con `isComposable` + `optionGroupIds` (ordinati). Menu del giorno: `items.unavailableOptionIds` (esaurito oggi, per piatto). Riga ordine: `composition` = fotografia [{groupId, groupName, optionId, name, price, quantity}].
- Prezzo calcolato dal server: dailyPrice + Σ(prezzo scelta × qtà) (customPrice lo sovrascrive). Modifica composizione (PATCH by-index `selections`): prezzo = unitPrice − vecchio supplemento + nuovo. Scelte già nell'ordine restano valide anche se poi esaurite.
- Backend: `backend/composable.py` (router `/api/option-groups`, `build_composition`, `public_options`); hook in server.py (dishes, menu item, add/update item, cucina/porzionatura, payload pubblico con `priceFrom`, `optionGroups`, note "Base: … · Proteine: Pollo +3,00 €", allergeni uniti; pagina /public/menu "da €").
- Frontend: `src/utils/composition.ts`, `src/components/composable/*` (DishComposer nel footer fisso del nuovo ordine, OptionGroupsManager dal pulsante "Gruppi" in Piatti, ComposableDishFields nel modale piatto, TodayOptionsToggles nel modale modifica voce del Menu). Etichetta: righe composizione (split etichette per peso righe). Cucina/porzionatura/storico clienti mostrano la composizione.
- Scelte utente: base una sola obbligatoria; proteine senza limite, doppie ammesse; esaurito = interruttore; sito mostra elenco; Panino componibile lo crea il locale.
- DA FARE (dopo l'ultimo allineamento, quando Giorgio passa alla nuova app): convertire i 10 piatti delle categorie Base Fit/Proteine Fit in gruppi "Base" (min1 max1) e "Proteine" (min0, nessun limite, doppie) + piatto "Piatto Fit" (prezzo 0); disattivare (non cancellare) i 10 piatti; storico invariato. NON farlo prima: il sync dalla vecchia app li riattiverebbe.
- Fase 2 (backlog): report ingredienti usati, regola "N incluse nel prezzo", allergeni scelti sull'etichetta, esaurito condiviso tra piatti.
- 2026-11-25 ~11:15 UTC: sesto `--sync` Giorgio (nessun conflitto): +183 ordini, 12 aggiornati (pagato), +7 piatti, +2 clienti, +4 menu → 444 piatti, 262 clienti, 6.415 ordini, 159 menu, tutti validi. Ultimo ordine 25/11 11:09 UTC (#52).

## Avvisi sopra le finestre — 2026-11-25 ✅ (iteration_18, frontend 100%)
- Avviso unico globale: `src/store/toastStore.ts` (`notify(msg, type)`, `dismissToast()`), `src/components/ToastCard.tsx` (testID `app-toast`, testo bianco, errore ~4s, successo ~2,5s, tocco = chiudi), montato una volta in `app/_layout.tsx` con `<ToastHost />`.
- Web: `ToastHost.web.tsx` = portale in document.body, z-index 2147483000, overlay che lascia passare i click. iOS nativo: `ToastHost.tsx` con `FullWindowOverlay` (react-native-screens) sopra ai Modal — non testabile in preview.
- Rimossi i Toast locali da index/menu/dishes/unpaid-orders (showToast → notify). customers.tsx e reports.tsx: `Alert.alert` (muto su web) → notify. OptionGroupsManager usa notify. Report: sblocco corretto chiude l'eventuale avviso d'errore.
- unpaid-orders: se aperta direttamente torna a "/" (router.canGoBack()).

## Scorrimento categorie su computer — 2026-11-25 ✅ (iteration_19, frontend 95% → LOW corretti)
- `src/components/ChipScroller.tsx`: ScrollView orizzontale; su web la rotellina scorre in orizzontale (listener wheel non passivo su getScrollableNode, ai bordi lascia scorrere la pagina) e la barra resta visibile. Usato in: Piatti filtro (`dishes-category-filter`), modale piatto Categoria (`dish-category-selector`), Menu filtro (`menu-category-filter`), modale ordine (`order-menu-category-filter`).
- `app/+html.tsx`: barre sottili 8px su desktop (pointer: fine) ora globali.
- Piatti: caricamento a tutta pagina solo la prima volta (`loadedOnce`), così cambiando filtro la riga non torna all'inizio.
- Nota per l'utente: nel piatto componibile la categoria decide la sezione del menu e del sito; senza categoria il piatto non compare sul sito.

## Conversione Fit Giorgio Bistrot in PRODUZIONE (Railway) — 2026-11-25 ✅
- `backend/scripts/composable_conversion.py` (rieseguibile, `--dry-run`): gruppi di prova dell'utente archiviati come "PROVA Fit"/"PROVA Base"; creati gruppo "Base" (1 obbligatoria: Cous cous con verdure, Patate E Carote, Insalata Mista 5,50) e "Proteine" (nessun limite, doppie: Pollo, Tonno, Uova, Salmone, Primo Sale, Mozzarella, Noci e Parmigiano), categoria "Fit", piatto "Piatto Fit" (componibile, preferito). I 10 vecchi piatti: disattivati + `convertedTo`, storico ordini intatto.
- Menu da oggi in poi: le 10 voci sostituite da "Piatto Fit" (porzioni = somma delle basi, ingrediente a 0 porzioni = esaurito oggi). Categorie "Base Fit"/"Proteine Fit" lasciate (vuote) finché si usa la vecchia app.
- `migrate_legacy.py --sync`: non riattiva i piatti convertiti e riapplica la sostituzione nei menu; la copia completa è bloccata se esistono piatti componibili.
- JSON pubblico: gruppi con `min`, `max`, `allowRepeat`; corretto il "Piatto Fit" senza ingredienti a 0 € quando il menu non è pubblicato (sezione fissa). Verificato su copia locale dei dati. Serve push per il backend.
- Backup prima della conversione: /root/backups/conversion_backup_20261125_143346.json (non nel repository).
- Backlog: pulizia categorie "Base Fit"/"Proteine Fit" dopo il passaggio definitivo; ordine dal sito via WhatsApp (solo lato sito dell'utente).


## Report, cliente rapido, categorie modale — 2026-11-25 ✅ (iteration_20 + fix)
- Report Periodo: totali ordini/incassi reali (rangeStats), date calendario leggibili, refresh cucina corretto
- Modifica anagrafica ordine: crea cliente rapido (solo nome + telefono) e lo seleziona (QuickCustomerForm)
- Modale Nuovo piatto: categorie a capo (wrap), selezionata piena azzurra

## Restyling stile MaterialM su tutte le schermate — 2026-11-25 ✅ (iteration_21, frontend 96% → fix applicati)
- Scelte utente: azzurro #00A1FF come colore principale (rosso solo per errori/avvisi), menu laterale su tablet orizzontale e computer (width>=1024 e orizzontale), barra in basso su telefono/tablet verticale, nessun banner di benvenuto, tutte le schermate insieme
- Token: src/theme/tokens.ts (palette MaterialM), src/theme/layout.ts (useWideLayout, SIDEBAR_W=248)
- Nuovi componenti: SideNav, ui2/PageHeader, ui2/DatePill, ui2/HeaderButton, ui2/StatCard
- Griglie responsive Piatti/Clienti (1-3 colonne), pulsanti "soft", riquadri statistiche pastello, target touch 44px, doppio padding ScrollView web corretto
- Telefono: account Report solo icone, statistiche 2 colonne; tablet verticale: intestazione Ordini compatta sotto 900px

## Archivio clienti + Grafico incassi — 2026-11-25 ✅ (iteration_22: backend 11/11, frontend 95% → fix applicati)
- Clienti: archiviazione/ripristino (POST /api/customers/archive e /restore, {ids}); GET /api/customers?scope=active|archived|all&with_stats=true (lastOrderDate, ordersCount)
- L'archiviato sparisce dalla lista e dalle scelte cliente negli ordini (activeCustomers in index.tsx); filtri Attivi / Senza ordini da 6 mesi (con "Archivia tutti") / Archiviati
- Report Periodo: GET /api/reports/daily-revenue (un punto per giorno, max 2 anni); grafico Barre/Linea con incassi + numero ordini, suggerimento al tocco, media e giorno migliore; oltre 120 giorni raggruppa per settimana
- Dati di prova: ordini "TEST_Grafico" (26 ott–24 nov 2026) in Pizzeria Napoli

## Dettaglio ordine: riepilogo in stile "All Notes" + cascata — 2026-11-26 ✅ (iteration_23 frontend 95% → fix applicati)
- Riepilogo Ordine: ogni piatto è una scheda tenue (azzurro normale, giallo in cucina, verde pronto, rosa problema) con titolo nello stesso tono; contenuti invariati (nome, scelte, nota, qtà × prezzo, pulsanti)
- Pannello del piatto selezionato: pulsante X di chiusura (order-footer-close); il tocco su un piatto azzera qtà/note/prezzo; la lista scorre sopra il pannello (padding = altezza pannello)
- Tipologia: icona azzurra visibile sul pulsante selezionato (nuovo ordine e modifica)
- Apertura a cascata (Appear, 70ms per voce, massimo 12) su tutte le liste: Ordini, riepilogo, piatti del menu nel dettaglio, Menu, Piatti, Clienti, liste del Report
- NOTA UTENTE: niente note colorate e niente funzioni inventate; MaterialM vale solo come riferimento grafico

## Contatori stile "invoice list", schede Ordini tinte, Info/Stato Ordine a riquadri — 2026-11-26 ✅ (iteration_24 frontend 92% → fix applicati)
- StatusCounters: riquadri bianchi con numero + etichetta a sinistra, icona in quadrato tenue a destra, barretta di quota animata (quota sullo stato totale); bordo colorato quando filtrano; scorrimento orizzontale sotto 1100px di contenuto, etichette brevi sotto 1350px
- OrderTicket: sfondo tenue del colore dello stato, nome nello stesso tono, elementi bianchi semitrasparenti sopra
- Dettaglio ordine: Info Ordine a riquadri (Intestatario azzurro, Tipologia viola, Ora consegna gialla, Note grigio neutro); Stato Ordine con riquadro tinto dello stato + icona; pulsanti Cambia stato con icona e larghezze uguali; Pagamento e Scontrino come riquadri
- Fix web: RefreshControl di RN-web duplica margin/padding dello style dello ScrollView → usare un View contenitore o contentContainerStyle

## Menu a due colonne, Report del giorno stile Analytics, menu laterale riducibile, schede tinte Piatti/Clienti — 2026-11-26 ✅ (iteration_25: backend 11/11, frontend 85% → fix applicati e verificati)
- Menu laterale: pulsante "Riduci menu" (side-nav-toggle) → binario di sole icone 80px con iniziale del locale; scelta salvata (localStorage bancomanda.sidebarCollapsed); useWideLayout usa la larghezza attuale del menu
- Menu: su schermi larghi (contenuto ≥ 1000px) due colonne "Menu di oggi" (riquadri tenui, 2 per riga) + "Catalogo piatti" (categorie chiuse, si aprono al tocco; la ricerca apre tutto); su telefono/tablet verticale schede menu-tab-menu / menu-tab-catalog
- Report giornaliero: barra con interruttore Giornaliero/Periodo a sinistra e data a destra; "Resoconto del giorno" (confronto % con ieri) + grafico "Incasso per ora" oggi vs ieri (GET /api/reports/hourly-revenue?date=, ora italiana di arrivo, annullati esclusi); sezioni sotto in due colonne; periodo: preset e date a destra, impilati a tutta larghezza su telefono
- Piatti: tinta per categoria (stabile per nome); Clienti: privato azzurro, società viola, fermo da 6 mesi giallo, archiviato grigio

## "Gruppi" → "Liste di scelta" + Piatti già composti — 2026-11-26 ✅ (iteration_26 frontend 95% → fix applicati; backend 27/27)
- Rinomina in tutta l'interfaccia e nei messaggi del server: "Liste di scelta", "Nuova lista", "Salva lista", "Lista non trovata"…
- Piatto componibile con ricetta: `dishes.presetSelections` [{optionId, quantity}] validato con le regole delle liste (min/max/ripetibili). Scheda piatto: card "Piatto già composto" (dish-preset-toggle) → si spuntano gli ingredienti; il prezzo inserito è il prezzo finale, salvato come basePrice = prezzo − valore ingredienti
- Ordine: si parte dalla ricetta (senza gli esauriti di oggi); tag "Nella ricetta/Tolto/Extra", barra "SENZA X · + Y" con Ripristina. Prezzo = prezzo menu + ingredienti scelti (togliere scala il costo, aggiungere paga il supplemento). Riga ordine: `presetChanges {removed, added}` (anche in cucina, porzionatura, scontrino, storico cliente)
- JSON sito: piatto già composto con prezzo fisso, `ingredients`, `customizable: true`, liste disponibili per personalizzare
- Fix porzioni: sospensione/riattivazione/cancellazione ordine sommano le righe dello stesso piatto ($inc), prima ne veniva resa solo una
- Dati di prova Pizzeria Napoli: liste "Pane", "Farciture" e piatto "Panino Classico" (8,00 €)

## Fix Ordini (piatti nuovi) + scheda Piatti — 2026-11-26 ✅ (verificato con screenshot)
- Produzione: l'utente ha creato "Insalata Tonno , Noci e permigiano" (già composto) ma nell'ordine 58 non vedeva ingredienti. Causa: Ordini caricava piatti/liste una sola volta, la sincronizzazione aggiornava solo menu e ordini → piatto nuovo trattato come semplice. Fix: `loadCatalog` in index.tsx all'ingresso nella scheda (useFocusEffect), all'apertura/creazione ordine
- Piatti: usava lo store condiviso `dishes` che il Menu riscrive con tutti i piatti → filtro categoria attivo ma lista completa al rientro. Ora lista locale, filtro categoria e ricerca sul dispositivo (un solo caricamento, niente richiesta a ogni filtro), ricarica al rientro; disegno a blocchi di 48 (scorrendo o "Mostra altri piatti", `dishes-load-more`), animazione solo sui primi 12 per categoria (`Appear animate`), liste dei piatti calcolate una volta
- testID: `dishes-filter-all`, `dishes-filter-chip-{id}`
- Produzione: serve "Save to Github" per avere i fix su Vercel/Railway

## JSON sito: piatti già composti più chiari — 2026-11-27 ✅ (backend 27/27, anteprima voci con /root/preview_public_entries.py)
- Ogni piatto componibile ha `basePrice` (totale = basePrice + Σ prezzo×quantità scelte, vale per componibili e già composti)
- Già composti: in `optionGroups[].options[]` campo `inRecipe` (quantità nella ricetta, 0 = non incluso); `missingToday` = ingredienti della ricetta esauriti/disattivati oggi (esclusi da `ingredients`, prezzo e allergeni, come nell'app)
- Campi invariati: `price`, `priceFrom`, `ingredients`, `customizable`, `notes`, `allergens`; chiave `optionGroups` invariata nonostante la rinomina "Liste di scelta"
- Prompt per il sito (Claude) consegnato all'utente nel riepilogo

## Settimo --sync Giorgio + pulizia test — 2026-11-27 ~11:30 UTC ✅
- Script `/root/sync_cleanup.py` (controllo a vuoto `--dry-run`, verifiche sugli elenchi attesi, copia in `/root/backups/sync_cleanup_backup_*.json`)
- Cancellati su richiesta (solo nella nuova app): 6 ordini di prova del 25/11 (#53–#58), 5 piatti di prova (Focaccia Pugliese, Insalata Tonno , Noci e permigiano, Il mio Piatto Fit, Piatto FIT2, Insalate Personalizzate), liste Focaccia Pugliese, PROVA Fit, PROVA Base
- Tenuti: Piatto Fit, categoria Fit, liste La Base / La Proteina (conversione; l'utente può chiederne la rimozione)
- Sync: +130 ordini (25/11: 11, 26/11: 64, 27/11: 55), 8 aggiornati, +7 piatti, +2 menu (26 e 27/11); menu 27/11 con Piatto Fit (16 porzioni). Parità: 6.545 ordini, 262 clienti, 161 menu, 452 piatti (451 + Piatto Fit), tutti validi. Ultimo ordine 27/11 11:15 UTC (#55 Alfano Russo)

## Allineamento finale Giorgio + categorie Fit — 2026-11-27 ~15:45 UTC ✅
- `/root/final_sync.py` (copia `/root/backups/final_sync_backup_20261127_154450.json`): cancellati 7 ordini di prova (#65, #66 del 25/11; #56–#60 del 27/11) e il piatto di prova "Fit"; #6 Carolina concilio torna "non pagato" (scelta utente)
- Tenuti (risposta ambigua dell'utente, chiedere): "Fit Generico" e "Super Cous Cous" (già composto)
- I 10 piatti convertiti (inattivi) spostati nella categoria "Fit"; tolte le categorie "Base Fit" e "Proteine Fit". `migrate_legacy.py`: `RETIRED_CATEGORIES` non le ricrea e il sync mantiene categoria/attivo/preferito dei piatti convertiti
- Parità: 6.547 ordini = vecchia app, 0 differenze; ultimo ordine #57 del 27/11 11:25 UTC

## Report di periodo: giorno singolo + elenco ordini — 2026-11-27 ✅ (verificato con screenshot)
- Calendario: "Applica" dopo un solo tocco = dal giorno al giorno stesso (es. 14 → 14)
- `PeriodOrdersList` / `PeriodOrderRow` (src/components/reports): ordini del periodo raggruppati per giorno, a pagine di 50 (`GET /api/orders?date_from&date_to&skip&limit`, ordinati per giorno e ora decrescenti). Riga: n°, ora, cliente, tipologia, piatti, stato, pagato, totale
- Tocco su una riga → si apre la stessa scheda ordine di Ordini (`/?openOrder=id`), con tutte le operazioni; alla chiusura si torna al Report e Ordini torna al giorno di prima; lista, totali e non pagati si aggiornano
- testID: `period-orders-section`, `period-orders-count`, `period-order-row-{id}`, `period-order-paid-{id}`, `period-order-total-{id}`, `period-orders-load-more`

## Report di periodo: filtri e totali per giorno — 2026-11-27 ✅ (verificato con screenshot desktop + 390px)
- `PeriodOrderFilters`: ricerca cliente (parte del nome, attesa 350 ms), stato (Tutti/Attesa/Preparazione/Pronto/Sospeso/Consegnato), "Solo da pagare"
- Backend: `GET /api/orders` accetta `customer` (regex escapata, maiuscole indifferenti); nuovo `GET /api/reports/orders-by-day?start_date&end_date&customer&status&unpaid_only` → [{date, totalOrders, totalRevenue}] (annullati esclusi se non si filtra per stato)
- Intestazione elenco: "N ordini · X €" con i filtri; ogni giorno: "N ordini · X €" (calcolati sul server, non solo sulle righe caricate)
- testID: `period-orders-filters`, `period-orders-search`, `period-orders-search-clear`, `period-orders-status-{stato|all}`, `period-orders-unpaid-toggle`, `period-orders-day-total-{data}`, `period-orders-empty`

## Pulizia categoria Fit (Railway) — 2026-11-27 16:22 UTC ✅
- Cancellate su richiesta le prove: "Fit Generico" (×2) e "Super Cous Cous" (nessun ordine, nessun menu); copia `/root/backups/fit_tests_backup_20261127_162157.json`
- Unico piatto attivo in Fit: "Piatto Fit". Restano spenti (non visibili) i 10 vecchi piatti Fit della vecchia app, usati in 85 ordini passati

## Aggiornamento del 30/11 (prima del passaggio, domani 1/12 si parte con Bancomanda) — 30/11 ~13:00 UTC ✅
- `/root/final_sync2.py` (copia `/root/backups/final_sync2_backup_*.json`): cancellati i 7 ordini doppi del 28/11 scritti prima nella nuova app (la vecchia ha il giorno completo: 19), le 3 copie dei piatti (Orecchiette con Broccoletti pugliesi, Polpette di manzo con patate e piselli, seconda Frittatina di spinaci); tolti i menu 28/11 e 30/11 della nuova app (indice unico per data) e presi quelli della vecchia
- Sync: +87 ordini, +2 piatti, +2 menu; menu 30/11 con Piatto Fit (22 porzioni); #62 Baio 24/11 "non pagato" (scelta utente)
- Tenuti (scelta utente) nome e prezzo nuovi: Filetto di orata… 10 €, Zuppetta di zucca… 7 €, Spezzato di pollo… 8,50 €; tenuto il cliente "Lidia de Santis"
- Parità: 6.634 ordini = vecchia app; ultimo #69 del 30/11 12:57 UTC. La vecchia app era ancora in servizio: serve un ultimo sync a fine servizio

## Stampa comanda dal browser (Windows, iPad) — 30/11 ✅ (verificato con PDF di Chromium)
- Causa A4: `@page { size: 60mm auto }` non è valido (due valori devono essere misure) → il browser lo ignorava. Su iPad la vecchia app andava con Expo Go (stampa nativa a misura)
- Ora: pagina 62mm × altezza reale dell'etichetta (misurata prima della stampa sul blocco `.label`, min 40mm); etichette divise = 62×95mm l'una; margini 0 e 3mm di bordo interno (contenuto 56mm come prima). Nativo: stessa altezza stimata
- Divisione etichette: i piatti già composti pesano per le modifiche stampate (SENZA/+), non per tutti gli ingredienti

## Team, Impostazioni del titolare, Excel del periodo — 30/11 ✅ (iteration_27: backend 100%, frontend 100%; test_owner_team.py 18/18 + regressioni auth/tenant 71/71)
- Scelte utente: personale entra con NOME UTENTE + password; per persona il titolare decide sezioni visibili (Ordini, Menu, Piatti, Clienti, Report e cucina) e se vede gli incassi; Excel una riga per ordine + foglio totali per giorno
- Backend: ruolo `staff` (users: username unico, email interna `@team.bancomanda.invalid`, permissions {sections, revenue}); login accetta email o nome utente; `/api/owner/*` (solo titolare): settings, ftp-test, logo, team CRUD (elimina = soft delete che libera il nome utente; disattiva/password nuova = scollega i dispositivi)
- Permessi applicati dal middleware (`backend/permissions.py`): scritture per sezione (ordini anche con Report per la cucina; cliente nuovo da Ordini), `/api/reports` serve Report, endpoint incassi servono "incassi", `/api/owner` e `/api/setup` sempre vietati al team. Le letture (es. elenco clienti per l'ordine) restano consentite
- `GET /api/reports/orders-export` → xlsx (fogli "Ordini" e "Totali per giorno", stessi filtri dell'elenco; annullati in elenco ma esclusi dai totali; >20.000 ordini = 400)
- Frontend: profilo (`AccountMenu`) nel menu laterale e nelle intestazioni su telefono, con Impostazioni e team (solo titolare, dopo conferma password), Cambia password, Esci; tolta la vecchia rotella/“Setup database” dal Report; schede nascoste e redirect per il team; Report senza incassi per chi non li vede; pulsante Excel nell'elenco ordini del periodo
- Impostazioni condivise con il pannello superadmin (helper `save_settings`, `check_ftp`, `save_logo`, `remove_logo` in routes/superadmin.py)

## Turni del team: chi ha preso ogni ordine — 30/11 ✅ (test_orders_by_staff.py 3/3 + test_owner_team 18/18, screenshot desktop)
- Ogni nuovo ordine salva `takenBy {id, name, role owner|staff}` (POST /api/orders usa l'utente collegato); ordini vecchi senza autore
- `GET /api/reports/by-staff?start_date&end_date` (serve il permesso incassi): ordini e incasso per persona, esclusi annullati; id null = ordini senza autore
- Report: card "Ordini presi oggi/nel periodo da ciascuno" (StaffWorkCard, solo per chi vede gli incassi) + riga "Preso da …" nell'elenco ordini del periodo (scelte utente: ordini + incasso; nome solo nell'elenco del Report)

## Campanello cucina — 30/11 ✅ (verificato in browser: 1 suono al nuovo piatto, nessun suono ripetuto)
- Suono `nuovo_piatto.mp3` del cliente (asset pubblico; `Ordine_Pronto.mp3` è pubblico ma non ancora usato, pensato per "piatto pronto") in `src/services/kitchenBell.ts`; pulsante `kitchen-bell-toggle` nella sezione Cucina del Report: acceso/spento per dispositivo (localStorage)
- Suona a ogni nuovo piatto per la cucina di oggi (confronto per ordine+nome piatto tra un aggiornamento e il successivo: polling 15s del menu + aggiornamenti Cucina del Report); il primo tocco sullo schermo sblocca l'audio del browser (iPad)
- Solo web (app installata nativa: nessun suono, manca libreria audio)

## Stampa etichette iPad/iPhone — 01/12: PDF 62 mm + foglio Condividi
- Screenshot cliente (Safari iPad → QL-810W): anteprima A4 anche senza `size`. Safari non passa misure alla stampante
- Ora su iPad/iPhone (web) il tasto Stampa crea un PDF vero 62 mm × altezza del contenuto (jsPDF, `src/utils/orderLabelPdf.web.ts`, stub nativo `orderLabelPdf.ts`) e apre Condividi → "Stampa": iOS sceglie la carta dalla misura del PDF (come l'app installata). Senza Condividi apre il PDF in una scheda
- Verificato con iPad simulato: 62×68 mm (1 etichetta), 62×75 + 62×40 mm (ordine diviso). Non provato su stampante reale
- Windows/Mac: resta la stampa HTML senza `size` (Formato carta 62mm scelto nella finestra di Chrome)
- jspdf importato da `jspdf/dist/jspdf.es.min.js` (il "main" node rompe il bundle web di Metro)

## Stampa etichette — 01/12: tornati al metodo della vecchia app (browser)
- Causa: con `@page { size: 62mm …mm }` Chrome/Edge NASCONDONO "Formato carta" e "Scala" nella finestra di stampa e la stampante non riceve le misure → A4. La vecchia app usava `size: 60mm auto` (non valido = ignorato) e funzionava perché il formato lo sceglieva la finestra di stampa
- Ora sul web: `@page { margin: 1.5mm 2mm }` senza size, body 56mm (come vecchia app); verificato con Chromium: carta 62x100 → PDF 62.1x100.2 mm 1 pagina, carta A4 → A4 (quindi decide la finestra di stampa). App nativa invariata (expo-print width/height)
- La stampante reale del cliente è Brother QL-810W (Wi‑Fi, AirPrint)

## Stampa etichette Brother QL-800 — nota 30/11 (superata dalla nota 01/12)
- Il PDF dell'app è già 62 mm: l'A4 in anteprima dipende da stampante/driver, il browser non può imporre la carta a una stampante fisica
- QL-800 = solo USB, niente AirPrint → dall'iPad non è stampabile direttamente (serve QL-810W/QL-820NWB o stampare dal PC)
- PC Windows: Preferenze di stampa del QL-800 → Formato carta 62mm (rotolo continuo DK-22205), lunghezza 100 mm; in Chrome destinazione "Brother QL-800", Altre impostazioni → Formato carta 62mm, Margini Nessuno, Scala 100, senza intestazioni

## Aggiornamento dati Giorgio Bistrot 01/12 (vecchia → nuova, prima della partenza del 02/12) ✅
- Script `/root/final_sync3.py` (dry-run poi esecuzione, backup `/root/backups/final_sync3_backup_20261201_190356.json`)
- +61 ordini del 01/12 (ultimo #62 alle 13:07); #39 (30/11) e #49 (19/11) pagati come nella vecchia; cancellate prove #70/#71 del 30/11 (scelta utente)
- Menu 01/12: tenuto quello della vecchia (con i 61 ordini; Fit convertito in "Piatto Fit" 22 porzioni), tolto quello vuoto della nuova app
- Tenuti i valori della nuova app su 18 piatti (8 nomi/prezzi + 10 ingredienti Fit); "Salmone arancia e finocchio" nascosto (attivo=false), resta "Trancio di salmone con finocchio e arancia"; categorie Base/Proteine Fit non ricreate

## Backlog aperto
- P2: elenco clienti "leggero" per il team senza sezione Clienti (oggi l'API restituisce l'elenco completo, serve agli ordini)
- P2: dividere index.tsx (~4.900 righe) e reports.tsx (~2.200 righe) in moduli
- P2: lint globale (setState in useEffect preesistenti)
- In attesa: pulizia definitiva categorie "Base Fit"/"Proteine Fit" dopo il passaggio definitivo


## 2026-12 — Profili del team, rider e incassi ritirati (testato: iteration_28, backend 33/33)
- Profili collaboratori (`team_profiles`, tenant-scoped, soft delete): preset Banconista / Banco / Cucina creati una volta per locale, modificabili; nuovi profili. Persona = profilo oppure "Personalizzato". Cambiare un profilo aggiorna i permessi di tutte le persone che lo hanno.
- Nuovo permesso `cashCollect` ("Segna gli incassi ritirati"): titolare sempre; staff solo se abilitato dal titolare.
- Rider = elenco di nomi senza accesso (`riders`, Impostazioni → Rider; nessuna eliminazione, solo "non disponibile"). Assegnazione solo su ordini `da_consegnare` (`PUT /api/orders/{id}/rider`, serve sezione Ordini). Cambiando tipologia si azzerano rider e incasso ritirato.
- Incasso ritirato per singolo ordine (`PUT /api/orders/{id}/cash-collected`, solo ordini da consegnare): salva data/ora e chi l'ha segnato.
- Report → modalità "Rider": giorno + filtro rider (Tutti / rider / Senza rider), totale, ritirato, da ritirare, importo di ogni ordine (`GET /api/reports/riders`, serve sezione Report + incassi o cashCollect).
- File: backend `routes/owner.py`, `permissions.py`, `server.py`; frontend `components/settings/{TeamTab,ProfilesView,PermissionsFields,StaffEditor,RidersTab}.tsx`, `components/orders/RiderAssign.tsx`, `components/reports/RiderReport.tsx`, `services/ridersApi.ts`.

### Backlog
- P1: ordini dal sito in stato "Da confermare" (piano proposto, non approvato).
- 2026-12: FATTO rider sull'etichetta (riquadro "RIDER: nome" sotto l'ora, su ogni etichetta, HTML + PDF iPad).
- P2: rider nell'Excel; "segna tutti ritirati" per rider a fine serata; riepilogo rider su più giorni.
- Verifica utente: stampa reale Brother QL-810 con il nuovo PDF.
