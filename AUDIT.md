# Audit complet du code — Application Canode (physio-app)

> **Date** : 3 juin 2026  ·  **Périmètre** : 100 % du code source (`src/` + `api/` + `supabase/`), 150 fichiers, 54 262 lignes.
> **Méthode** : audit automatisé multi-agents en **lecture seule** (48 agents, 13 dimensions), avec **revérification adversariale indépendante** de chaque finding critique/élevé (lecture du code cité, confirmation ou rejet). Aucun fichier modifié pendant l'audit.
> **Destinataire** : présentable à un juriste / avocat en droit du numérique (conformité HDS, RGPD, nLPD, statut dispositif médical).

## Synthèse exécutive

| Sévérité | Nombre | Statut vérification |
|---|---|---|
| 🔴 CRITICAL | 10 | tous contre-vérifiés et **confirmés** |
| 🟠 HIGH | 24 | tous contre-vérifiés et **confirmés** |
| 🟡 MEDIUM | 44 | observations (non contre-vérifiées) |
| 🔵 LOW | 22 | observations (non contre-vérifiées) |
| ⚪ INFO | 8 | constats / bonnes pratiques |
| **Total** | **108** | **35 confirmés, 0 faux positif** |

**Lecture rapide** : la base est saine sur de nombreux fondamentaux (CORS strict, clés IA jamais exposées au client, pseudonymisation des courriers, scrubbing des transcriptions, RLS par praticien, refs anti-stale-closure, idempotence Stripe). Les blocages se concentrent sur **4 axes** :

1. **Paiement Stripe** — deux failles permettant de fausser le provisioning de plan.
2. **Conformité données de santé** — hébergement non certifié HDS, transfert hors-UE non maîtrisé, RLS incomplet, effacement non effectif.
3. **Statut dispositif médical** — deux moteurs d'inférence clinique encore actifs en production.
4. **Intégrité des données** — risque de perte dans le moteur de synchronisation offline-first.

## 🔴 Les 10 points CRITIQUES confirmés (à traiter avant commercialisation)

### sync-1 — replaceStore() supprime tout puis ré-insère sans transaction — perte définitive de données cloud si l'insert échoue ou est interrompu
*Dimension : Bugs sync offline-first · effort L (chantier) · risque de régression : moyen*

**Fichiers** : `src/lib/syncEngine.ts`, `src/hooks/useSync.ts`

**Constat (preuve)** : src/lib/syncEngine.ts:990-995 `export async function replaceStore(...) { await supabase.from(table).delete().eq('practitioner_id', userId); if (rows.length > 0) await batchInsert(table, rows) }`. Le DELETE et l'INSERT sont deux requêtes réseau distinctes (pas de RPC/transaction Postgres). Appelé pour chaque store changé dans useSync.ts:323/337/350/357/371 etc. Si la connexion tombe, l'onglet est fermé, ou batchInsert jette (ex: un patient_id manquant fait échouer un FK au milieu) APRÈS le delete, toutes les lignes du store (ex: tous les bilans du praticien) sont supprimées du cloud sans remplacement. batchInsert lui-même n'est pas atomique (boucle de 500, syncEngine.ts:169-175) : un échec au 2e batch laisse le cloud partiellement peuplé.

**Recommandation** : Remplacer le pattern delete-then-insert par une RPC Postgres transactionnelle (BEGIN; DELETE; INSERT; COMMIT) ou par un upsert idempotent (onConflict sur une clé naturelle stable + suppression ciblée des rows réellement disparues localement). À minima : insérer d'abord dans une table/colonne temporaire, valider, puis swap — ne jamais laisser une fenêtre où le store cloud est vide alors que des données existent.

**Vérification indépendante** : The finding is real and verified in the codebase.

`replaceStore` at src/lib/syncEngine.ts:990-994 performs two completely separate network calls with no transactional envelope:
1. `supabase.from(table).delete().eq('practitioner_id', userId)` — unconditional, always fires
2. `if (rows.length > 0) await batchInsert(table, rows)` — only fires if rows exist, and can fail mid-way

`batchInsert` at lines 169-174 loops in chunks of 500 with individual `supabase.from(table).insert(batch)` calls — each call is independent. A failure at the second batch leaves the cloud partially populated.

The call sites in useSync.ts (lines 323, 330, 337, 344, 350, 357, 364, 371, 384, 397, 429, 435) all invoke `replaceStore` from inside an async lambda that is wrapped only in a generic `try/catch` (line 462) that logs the error. That catch fires AFTER the DELETE has already committed to Postgres — there is no rollback path.

No Supabase RPC wrapping a BEGIN/COMMIT transaction exists anywhere in src/lib/syncEngine.ts or in supabase/ migrations. There is no compensating mechanism (e.g., insert-first-then-delete, idempotent upsert with targeted deletes, or staging table).

The data-loss window is real: if the tab is closed, the network drops, or a FK constraint fails mid-batchInsert (e.g., patient_id missing) AFTER the DELETE, the entire store for that practitioner is wiped from the cloud with no local fallback trigger to restore it. The local IndexedDB copy survives, but a second device or a fresh install will see empty data on next cloud pull.

---

### dep-1 — @google/genai : dépendance runtime directe inutilisée tirant la SEULE vuln CRITICAL (protobufjs RCE)
*Dimension : Dépendances · effort S (<1h) · risque de régression : faible*

**Fichiers** : `package.json`, `api/gemini.ts`, `src/utils/geminiClient.ts`

**Constat (preuve)** : package.json:17 « "@google/genai": "^1.48.0" » déclaré en dependencies. Or `grep -rn 'google/genai|GoogleGenAI'` sur src+api → 0 résultat (exit 1). Tout l'appel Gemini passe par REST : api/gemini.ts:52 « return await fetch(url, ... ) » et src/utils/geminiClient.ts:38 « res = await fetch('/api/gemini', ... ) ». pnpm why protobufjs : « protobufjs@7.5.4 ├─┬ @google/genai@1.49.0 » et l'audit classe protobufjs <7.5.5 en CRITICAL « Arbitrary code execution in protobufjs » + 7 autres advisories high/moderate sur le même paquet.

**Recommandation** : Supprimer @google/genai de package.json (dépendance morte). Cela élimine un des deux chemins vers protobufjs vulnérable et allège le bundle. NB : protobufjs reste tiré aussi par posthog-js→@opentelemetry/otlp-transformer ; vérifier après suppression si pnpm peut résoudre une version corrigée (pnpm.overrides protobufjs >=7.5.8 si nécessaire). Re-tester `pnpm install` + `npm run build`.

**Vérification indépendante** : The finding is fully confirmed by reading the actual code. `package.json` line 17 declares `"@google/genai": "^1.48.0"` as a runtime dependency. A complete grep across `src/` and `api/` returns zero results for any import or usage of `@google/genai`, `GoogleGenerativeAI`, or any symbol from that SDK. Both Gemini call sites use plain `fetch()`: `api/gemini.ts:52` (`return await fetch(url, { ...rest, signal: ... })`) and `src/utils/geminiClient.ts:38` (`res = await fetch('/api/gemini', ...)`). The lockfile at `pnpm-lock.yaml:4210-4214` shows `@google/genai@1.49.0` directly depends on `protobufjs: 7.5.4`, the critically-vulnerable version. A second path to the same vulnerable version exists via `@opentelemetry/otlp-transformer` (pnpm-lock.yaml:4388), so removing `@google/genai` eliminates one of the two dependency paths but a `pnpm.overrides` pin to protobufjs >= 7.5.8 would be needed to close the remaining path. The dependency is dead weight carrying a CRITICAL CVE (arbitrary code execution in protobufjs < 7.5.5).

---

### DM-1 — buildClinicalPrompt génère diagnostic + probabilités chiffrées + plan de traitement phasé + pronostic — inférence clinique caractérisée (Règle 11 MDR)
*Dimension : Conformité Dispositif Médical · effort L (chantier) · risque de régression : élevé*

**Fichiers** : `src/utils/clinicalPrompt.ts`, `src/components/BilanAnalyseIA.tsx`, `src/App.tsx`

**Constat (preuve)** : clinicalPrompt.ts:178 « Tu es un kinésithérapeute expert en musculo-squelettique. Analyse ce bilan clinique et fournis une évaluation précise et personnalisée. » ; clinicalPrompt.ts:202 « Les 3 hypothèses doivent avoir des probabilités RÉELLES calculées à partir des données cliniques... La somme des 3 probabilités DOIT être exactement égale à 100 » ; clinicalPrompt.ts:211-224 schéma JSON imposant un `diagnostic` (titre+description), `hypotheses` avec `probabilite` chiffrée, et `priseEnCharge` phasée datée « Phase aiguë (J1–J7) / subaiguë (J8–J21) / fonctionnelle (J22–J42) » avec techniques+doses ; clinicalPrompt.ts:225 `alertes` = « Red flag CLINIQUE critique nécessitant orientation médicale urgente ». Ce prompt est appelé en production via BilanAnalyseIA (BilanAnalyseIA.tsx:114 `userPrompt: buildClinicalPrompt(mergedContext)`) rendu à App.tsx:4245 (branche fallback `: ( <BilanAnalyseIA ... /> )`).

**Recommandation** : Cesser de produire diagnostic, probabilités chiffrées, plan de traitement personnalisé daté et alertes d'orientation. Soit router la branche live vers le moteur déjà mitigé (voir DM-3) qui reformule uniquement les hypothèses saisies par le thérapeute et liste des rappels documentaires génériques (probabilités=0, phases sans jalons J1-J7, techniques sans dose), soit retirer buildClinicalPrompt/BilanAnalyseIA du flux. Le test mental « un assistant administratif pourrait-il produire ça sans jugement clinique ? » échoue ici sur chaque champ.

**Vérification indépendante** : The finding is fully confirmed by reading the actual source code.

1. `src/utils/clinicalPrompt.ts` lines 176-226: `buildClinicalPrompt` constructs a prompt that explicitly instructs the AI to "Analyse ce bilan clinique et fournis une évaluation précise et personnalisée" (line 178), then requires — via INSTRUCTIONS STRICTES — that the AI produce: (a) a `diagnostic` object with a precise clinical title and description (lines 211-213), (b) three ranked hypotheses each with a REAL numeric probability where the sum MUST equal exactly 100 (line 202, lines 215-218), (c) a phased treatment plan with exact date brackets J1–J7 / J8–J21 / J22–J42 including named techniques and dosages (lines 221-223), and (d) `alertes` for critical clinical red flags requiring urgent medical referral (line 225). This is unambiguously clinical inference — diagnostic labeling, quantified differential probabilities, phased therapeutic prescriptions — none of which a purely administrative assistant could produce from data entry alone.

2. `src/components/BilanAnalyseIA.tsx` line 114 calls `buildClinicalPrompt(mergedContext)` as the `userPrompt` parameter in a real Claude API call — confirmed.

3. `src/App.tsx` lines 4244-4276: `BilanAnalyseIA` is rendered in the else-branch (`currentRecord ? ... : <BilanAnalyseIA .../>`) at line 4245. The condition `currentRecord` is `null` when `currentBilanId` is null or the bilan ID is not yet present in the local db — this is the standard new-bilan creation path. The comment at App.tsx line 774 explicitly says "BilanAnalyseIA reste en fallback (cas: pas encore de record sauvegardé)" confirming this is acknowledged live code, not dead code.

The MDR Rule 11 concern is real: the app generates AI output containing a named physiotherapy/physiotherapy diagnosis, numeric differential probabilities summing to 100%, a personalised phased treatment plan with dose/frequency, and clinical red-flag alerts for urgent referral. The "administrative assistant" test fails on every output field. This is a dispositif médical characteristic under Rule 11 MDR if the output influences clinical decisions, which it is explicitly designed to do (it is presented as a clinical analysis aid to the treating therapist).

---

### DM-2 — BilanChatBubble : le system prompt autorise explicitement l'aide à la décision clinique (hypothèses, tests, drapeaux rouges)
*Dimension : Conformité Dispositif Médical · effort M (qq h) · risque de régression : moyen*

**Fichiers** : `src/components/BilanChatBubble.tsx`, `src/App.tsx`

**Constat (preuve)** : BilanChatBubble.tsx:147 « Pour les questions cliniques (« quelles hypothèses penser ? », « tests à faire ? », « critères de drapeaux rouges ? »), tu réponds en t'appuyant sur la littérature et les recommandations existantes — comme un confrère senior répondrait. » ; le disclaimer L148 « éléments de réflexion, pas une prescription » ne neutralise pas la fonction d'aide à la décision. De plus BilanChatBubble.tsx:136 `return buildClinicalPrompt(ctx)` injecte tout le prompt diagnostique (DM-1) comme contexte de chaque réponse. Composant rendu sur chaque dossier sauvegardé : App.tsx:4234 `<BilanChatBubble ... />`.

**Recommandation** : Restreindre l'assistant à la mise en forme/synthèse des données saisies et aux définitions générales non personnalisées, ou supprimer l'autorisation des questions cliniques de raisonnement (hypothèses/tests/red-flags appliqués au cas). Remplacer l'injection de buildClinicalPrompt par un bloc de contexte purement descriptif (données saisies, sans diagnostic ni probabilités). Fournir des hypothèses/tests « à penser » pour CE patient est précisément l'inférence clinique interdite.

**Vérification indépendante** : The finding is confirmed by the actual code. BilanChatBubble.tsx:147 explicitly instructs the AI: "Pour les questions cliniques (« quelles hypothèses penser ? », « tests à faire ? », « critères de drapeaux rouges ? »), tu réponds en t'appuyant sur la littérature et les recommandations existantes — comme un confrère senior répondrait." This authorizes case-specific clinical decision support. Line 136 injects the full buildClinicalPrompt(ctx) output as context, which includes the patient's EVN pain scores, positive/negative red and yellow flags, specific clinical test results, and even instructions to compute differential hypotheses with calculated probabilities (clinicalPrompt.ts lines 202-203). The disclaimer at line 148 ("Tu rappelles que ce sont des éléments de réflexion, pas une prescription") only instructs the AI to add a caveat in its output — it does not restrict the AI from generating the clinical inference in the first place. The combination of (a) a patient-specific structured clinical context injected from buildClinicalPrompt and (b) an explicit authorization to answer hypothesis/test/red-flag questions applied to that specific patient constitutes personalized clinical decision support — inférence clinique — which the app's DM compliance principle explicitly forbids. The mental test ("un assistant administratif pourrait-il produire ça?") clearly fails for case-specific differential diagnoses derived from this patient's clinical data. The component is actively rendered in App.tsx:4234.

---

### hds-1 — Hebergement PHI sur Supabase non certifie HDS (non-conformite bloquante France)
*Dimension : Conformité HDS / RGPD / nLPD · effort L (chantier) · risque de régression : élevé*

**Fichiers** : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/docs/compliance.md`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/supabase/migrations/001_initial_schema.sql`

**Constat (preuve)** : docs/compliance.md:100 'Supabase ne peut pas legalement heberger des donnees de sante francaises pour un tiers ... risque penal direct'. syncEngine uploadAll ecrit patients (nom, prenom, date_naissance) + bilans dans Supabase ; 001_initial_schema.sql cree toutes les tables PHI sur Supabase.

**Recommandation** : Migrer le stockage PHI vers un hebergeur certifie HDS (Postgres/AWS/OVH/Scaleway HDS) avant tout lancement FR, ou restreindre Supabase aux donnees non-sante. Inscrire le n HDS au contrat de sous-traitance.

**Vérification indépendante** : The finding is real and verified by reading the actual code and documentation.

1. `/Users/arnaudtrilles/Desktop/physio-app-version-finale/docs/compliance.md` lines 93-100 explicitly states: "Supabase n'est pas listé dans la liste des hébergeurs certifiés HDS de l'ANS" and "Supabase ne peut pas légalement héberger des données de santé françaises pour un tiers ... risque pénal direct pour Arnaud". This is the project's own compliance analysis acknowledging the non-conformity.

2. `src/lib/syncEngine.ts` lines 237-239, 346-353, 357-400 confirm that `uploadAll()` writes patient PHI (nom, prenom, date_naissance) and all clinical records (bilans with `bilan_data` jsonb, bilans_intermediaires, notes_seance) to Supabase tables.

3. `supabase/migrations/001_initial_schema.sql` lines 31-41, 46-66, 70-80+ confirm the schema creates PHI tables (patients, bilans, bilans_intermediaires, notes_seance, etc.) directly on Supabase.

There is no mitigation in place: no conditional routing to a certified HDS provider, no data anonymization before upload, no feature flag restricting sync to non-French users. The project's own documentation acknowledges the problem but no code fix has been applied. The sync architecture actively writes health data (including clinical assessment data in `bilan_data` jsonb) to a non-HDS-certified host.

---

### hds-2 — Flux Claude vers Anthropic US sans pinning region UE
*Dimension : Conformité HDS / RGPD / nLPD · effort L (chantier) · risque de régression : moyen*

**Fichiers** : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/api/claude.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/claudeClient.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/docs/compliance.md`

**Constat (preuve)** : api/claude.ts:73 'new Anthropic({ apiKey })' = api.anthropic.com (US) sans baseURL UE, contrairement a api/gemini.ts:20 REGION='europe-west9'. Documents patients base64 (api/claude.ts:133-163) transitent hors EEE. docs/compliance.md:63 confirme l absence de DPA = violation art 28 + chapitre V RGPD.

**Recommandation** : Router Claude via region UE (Bedrock eu-west-3 ou Vertex europe-west sous DPA), signer DPA Anthropic + SCC, inscrire Anthropic comme sous-traitant ulterieur. Base legale art 9 hors EEE sinon non couverte.

**Vérification indépendante** : The finding is fully confirmed by the source code and the project's own compliance documentation.

1. api/claude.ts:73 — `new Anthropic({ apiKey })` is instantiated with no `baseURL` parameter. The Anthropic Node SDK defaults to `https://api.anthropic.com`, which resolves to US infrastructure. No AWS Bedrock eu-west-3 routing, no Vertex AI Europe routing, and no custom baseURL pointing to an EEA endpoint exist anywhere in the codebase.

2. api/gemini.ts:20 — By contrast, the Gemini proxy explicitly pins to `europe-west9` via `const REGION = process.env.GCP_REGION || 'europe-west9'`. This confirms that the developer was aware of the need to pin to European regions for health data flows and applied it to Gemini but not to Claude/Anthropic.

3. api/claude.ts:133-163 — Patient documents (images as base64, PDFs as base64) are embedded directly in Anthropic API requests as `image` and `document` content blocks. These health documents therefore transit to Anthropic US servers without any contractual or technical EEA safeguard.

4. docs/compliance.md:63 — The project's own compliance document explicitly identifies this as one of three blocking issues before launch: "Sans DPA signé + SCC + information explicite du patient + minimisation, c'est une violation directe de l'art. 28 et du chapitre V RGPD." No DPA with Anthropic has been signed; no SCC (Standard Contractual Clauses) are in place.

The asymmetry between Gemini (EU-pinned via Vertex AI, covered by Google's DPA/SCC framework) and Claude (US-only via api.anthropic.com, no DPA) is a concrete, confirmed GDPR Chapter V violation for a health data application targeting French and Swiss practitioners. The severity is CRITICAL because: (a) the data involved is Article 9 special-category health data; (b) the transfer to a third country (US) without adequate safeguards (adequacy decision, SCCs, or BCRs) is prohibited under GDPR art. 46; (c) the project's own documentation acknowledges this as a pre-launch blocker.

---

### rls-1 — Table profiles (plan, identifiants Stripe) sans Row Level Security
*Dimension : Conformité HDS / RGPD / nLPD · effort S (<1h) · risque de régression : faible*

**Fichiers** : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/scripts/supabase-plans.sql`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/api/admin-stats.ts`

**Constat (preuve)** : supabase-plans.sql:7 'ALTER TABLE profiles ADD COLUMN ... stripe_customer_id, stripe_subscription_id' mais aucun ENABLE ROW LEVEL SECURITY ni CREATE POLICY sur profiles dans tout le SQL (seules organizations/organization_members l.37-61 en ont). Requetee via admin-stats.ts:70. Sans RLS, tout user authentifie avec la cle anon lit/ecrit toutes les lignes.

**Recommandation** : ALTER TABLE profiles ENABLE ROW LEVEL SECURITY + create policy own_profile on profiles for all using (id = auth.uid()). Verifier pg_tables.rowsecurity en prod.

**Vérification indépendante** : The finding is confirmed by reading all SQL files in the codebase.

In scripts/supabase-plans.sql (lines 7-12), columns including stripe_customer_id and stripe_subscription_id are added to the profiles table via ALTER TABLE. The file defines RLS only for organizations (line 37) and organization_members (line 38), with no ENABLE ROW LEVEL SECURITY or CREATE POLICY for profiles anywhere.

In supabase/migrations/001_initial_schema.sql (lines 230-257), the RLS section explicitly enables and creates policies for 13 tables (practitioners, patients, bilans, bilans_intermediaires, notes_seance, objectifs, prescriptions, closed_treatments, letters, patient_documents, exercice_bank, letter_audit, ai_call_audit). The profiles table is entirely absent from this list — no ALTER TABLE profiles ENABLE ROW LEVEL SECURITY appears anywhere.

A global search across all .sql files for any "row level security" mention on profiles returns no results.

On the client side, src/hooks/usePlanSync.ts (line 17) queries profiles using the anon Supabase client with .select('plan').eq('id', user.id). Without RLS, any authenticated user with the anon key can read (and potentially write) all rows in profiles, exposing plan status, stripe_customer_id, and stripe_subscription_id of all users to each other.

The admin-stats.ts usage at line 70 goes through the service-role key (line 50), which bypasses RLS by design — that part is acceptable for a server-side admin endpoint protected by an email whitelist. However, the client-side gap in usePlanSync.ts and the complete absence of any RLS protection on profiles remain a real exposure.

The finding is not a false positive: no RLS is defined on profiles anywhere in this codebase's SQL files.

---

### sec-api-1 — Webhook Stripe : bodyParser Vercel non désactivé → vérification de signature non fiable
*Dimension : Sécurité serverless (api/) · effort S (<1h) · risque de régression : faible*

**Fichiers** : `api/stripe-webhook.ts`

**Constat (preuve)** : api/stripe-webhook.ts:1-31 — le fichier n'exporte AUCUN `config = { api: { bodyParser: false } }` (contrairement à api/transcribe.ts:16-22 qui le fait correctement), mais lit le corps brut manuellement : `const rawBody = await getRawBody(req)` (l.26) puis `stripe.webhooks.constructEvent(rawBody, sig, webhookSecret)` (l.27), avec getRawBody qui écoute `req.on('data')` (l.98-105). Sur @vercel/node v5, sans bodyParser:false la runtime consomme/parse le stream avant le handler : `req.on('data')` ne reçoit plus les octets originaux signés par Stripe → la signature ne correspond plus aux bytes effectivement signés.

**Recommandation** : Ajouter `export const config = { api: { bodyParser: false } }` en tête de api/stripe-webhook.ts (même pattern que transcribe.ts). Tester avec `stripe trigger checkout.session.completed` / `stripe listen` pour prouver que constructEvent réussit. Tant que ce n'est pas vérifié de bout en bout, considérer que la voie webhook (et donc le provisioning de plan) est cassée ou contournable.

**Vérification indépendante** : The finding is confirmed by direct code inspection. api/stripe-webhook.ts (lines 1-105) exports no `config` object at all — there is no `bodyParser: false` directive. The file relies on a manual `getRawBody()` helper (lines 98-105) that listens to `req.on('data')` to reconstruct the raw body for `stripe.webhooks.constructEvent()` (line 27). However, with @vercel/node v5.7.4 (confirmed in package.json) the default is `bodyParser: true`: Vercel's runtime consumes and parses the stream before the handler is invoked, so `req.on('data')` never fires and `getRawBody()` returns an empty Buffer. This makes `constructEvent` either throw (signature mismatch on empty body) or — worse — silently accept a forged payload if the error is somehow swallowed. The contrast with api/transcribe.ts (lines 16-22), which correctly sets `bodyParser: false` and is on the same runtime version, makes this a clear omission rather than an intentional design. The fix is a one-line export addition, identical to the pattern already used in the same codebase.

---

### sec-api-2 — create-checkout-session : userId attaqueur-contrôlé → provisioning de plan payant sur compte arbitraire
*Dimension : Sécurité serverless (api/) · effort M (qq h) · risque de régression : moyen*

**Fichiers** : `api/create-checkout-session.ts`, `api/stripe-webhook.ts`

**Constat (preuve)** : api/create-checkout-session.ts:35 `const { priceId, userId, userEmail, ... } = req.body` puis l.65-69 `client_reference_id: userId, ... metadata: { userId: userId ?? '' }, subscription_data: { metadata: { userId } }`. Le `userId` n'est JAMAIS comparé à `extractUserId(req)` (qui est pourtant calculé l.27 mais utilisé uniquement pour le rate-limit). Côté webhook, ce metadata pilote `supabase.from('profiles').update({ plan, ... }).eq('id', userId)` (stripe-webhook.ts:57-62). Un appelant peut donc lancer un checkout en injectant le userId d'un autre compte (ou n'importe quel UUID).

**Recommandation** : Exiger un token Bearer valide, le vérifier réellement via `supabase.auth.getUser(token)` (comme admin-stats.ts:42), et forcer `userId = user.id` côté serveur — ignorer tout userId du body. Idem pour userEmail (le reprendre de user.email). Ne jamais faire confiance au userId client pour des metadata qui pilotent une mutation de DB.

**Vérification indépendante** : The vulnerability is real and unambiguous in the code.

In `api/create-checkout-session.ts`:
- Line 27: `tokenUserId = extractUserId(req)` is computed from the JWT but used exclusively for rate-limiting (line 28). The comment in `_auth.ts` lines 3-8 explicitly states this function does NOT perform real auth — it decodes the JWT without cryptographic verification.
- Line 35: `userId` is destructured directly from `req.body` and is NEVER compared to `tokenUserId`.
- Lines 65-69: This body-supplied `userId` is placed verbatim into `client_reference_id`, `metadata.userId`, and `subscription_data.metadata.userId` in the Stripe checkout session.

In `api/stripe-webhook.ts`:
- Lines 50-62: The webhook reads `session.metadata?.userId` (attacker-controlled) and calls `supabase.from('profiles').update({ plan, stripe_customer_id, stripe_subscription_id }).eq('id', userId)` using the service role key, which bypasses all RLS policies.

Attack path: An attacker calls POST /api/create-checkout-session with `{"priceId": "<valid_price>", "userId": "<victim_uuid>", ...}`, completes payment using their own card, and the webhook upgrades the victim's account to a paid plan — or conversely, the attacker could provision a paid plan on any account without paying by exploiting timing/webhook replays (the idempotence check at line 36 only deduplicates by event.id, not by userId).

The proper pattern exists in `admin-stats.ts` line 42: `await userClient.auth.getUser()` — it is simply not applied here. The fix is to call `supabase.auth.getUser(bearerToken)`, reject unauthenticated requests, and force `userId = user.id` server-side, discarding any `userId` from the body.

---

### sec-client-1 — Aucune purge des données de santé locales à la déconnexion → fuite PHI inter-praticiens sur appareil partagé
*Dimension : Sécurité côté client · effort M (qq h) · risque de régression : moyen*

**Fichiers** : `src/App.tsx`, `src/hooks/useSync.ts`, `src/hooks/useIndexedDB.ts`, `src/utils/vocalRecoveryDB.ts`

**Constat (preuve)** : src/App.tsx:3001 — `onSignOut={() => { phCapture('user_signed_out'); phReset(); signOut() }}` : la déconnexion ne fait QUE reset PostHog + Supabase. Aucun `indexedDB.deleteDatabase`/`.clear()` n'existe dans src/ (grep deleteDatabase|.clear() = vide). Les stores PHI restent : src/App.tsx:241-251 `useIndexedDB('physio_db', ...)`, `'physio_patient_docs'`, etc. (noms patients, dates de naissance, bilans cliniques, documents). Conséquence dans le sync initial : src/hooks/useSync.ts:217-221 lit `rawLocal` = données IndexedDB résiduelles du praticien A ; si le praticien B (nouveau compte) se connecte sur le même poste, useSync.ts:241-244 `if (!cloudExists) { await uploadAll(userId=B, localData=données de A) }` UPLOAD les patients de A dans le cloud de B, puis useSync.ts:260 `mergeWithLocalDocs(cloud, localData)` fait une UNION qui expose les enregistrements locaux de A à B.

**Recommandation** : Sur signOut, purger explicitement tout l'état PHI local AVANT le signOut Supabase : `indexedDB.deleteDatabase('physio_app')`, `indexedDB.deleteDatabase('physio_vocal')`, et supprimer les clés localStorage sensibles (voice_dictation_cache, etc.). Idéalement, encapsuler dans une fonction `wipeLocalPHI()` appelée aussi au changement de user.id détecté dans useAuth (si le user connecté diffère du dernier user ayant écrit localement, purge avant chargement). Bloquer le `uploadAll` du flux first-login tant que l'identité du propriétaire des données locales n'est pas confirmée = celle de l'utilisateur courant (stocker un `ownerUserId` à côté des données).

**Vérification indépendante** : The finding is confirmed by the code.

1. App.tsx line 3001: `onSignOut={() => { phCapture('user_signed_out'); phReset(); signOut() }}` — the signOut handler does only PostHog reset + Supabase session invalidation.

2. src/hooks/useAuth.ts lines 70-74: `signOut` does only `supabase.auth.signOut()`. No IndexedDB or localStorage cleanup whatsoever.

3. src/App.tsx lines 241-251: 13 IndexedDB stores are opened unconditionally (`physio_db`, `physio_intermediaires_db`, `physio_notes_seance_db`, `physio_objectifs_db`, `physio_exercice_bank`, `physio_patient_docs`, `physio_letters`, `physio_letter_audit`, `physio_ai_call_audit`, `physio_prescriptions`, `physio_closed_treatments`, `physio_patient_sexe`, `physio_profile`). None of these are namespaced by user ID. All of them persist on disk across signOut.

4. src/hooks/useSync.ts lines 217-244: On initial sync, `rawLocal` is built from whatever is in IndexedDB (line 217-221). If `!cloudExists` (line 241) — i.e., user B has no cloud data — `uploadAll(userId=B, localData=données_de_A)` is called unconditionally. This uploads patient A's PHI to user B's Supabase account.

5. src/hooks/useSync.ts lines 258-261: Even when cloudExists, `mergeWithLocalDocs(cloud, localData)` at line 260 performs a UNION of cloud data + local-only records, meaning A's residual local records get merged into B's in-memory state.

6. `initDone` is a `useRef(false)` (line 176) that is never reset when the user changes, but this is a secondary concern — the primary problem is that the IndexedDB data itself is never purged on signOut, so it persists across page reloads too.

7. A grep for `deleteDatabase|\.clear()|wipeLocal|purge|ownerUserId` across the entire src/ directory returns zero hits relevant to PHI purge at logout.

The combination of no-purge-on-signOut + uploadAll-on-first-login + mergeWithLocalDocs creates a real cross-practitioner data contamination path: practitioner A's patient PHI can be uploaded to practitioner B's cloud, and displayed in B's session. Given HDS/RGPD constraints and imminent FR+CH commercialization, this is a genuine CRITICAL severity issue.

---

## 🟠 Les 24 points ÉLEVÉS confirmés

### sec-api-3 — Rate-limiting par utilisateur contournable : JWT décodé sans vérification de signature
*Sécurité serverless (api/) · effort M (qq h) · régression : moyen · fichiers : `api/_auth.ts`, `api/_ratelimit.ts`, `api/claude.ts`, `api/gemini.ts`, `api/transcribe.ts`*

**Preuve** : api/_auth.ts:9-31 décode le payload JWT (`JSON.parse(Buffer.from(parts[1], 'base64'))`) et renvoie `payload.sub` SANS vérifier la signature (commentaire l.6-8 l'assume). Dans _ratelimit.ts:108-117, dès qu'un userId est présent on n'applique QUE la limite per-user (60/min) et jamais le fallback IP (10-15/min). Un attaquant forge un JWT non signé avec un `sub` aléatoire par requête → chaque sub a son propre bucket de 60/min, quota effectivement illimité sur des endpoints LLM/transcription payants (claude.ts:95, gemini.ts:181, transcribe.ts:182).

**Recommandation** : Soit vérifier réellement le token (supabase.auth.getUser ou validation JWKS) avant de l'utiliser comme clé de rate-limit, soit appliquer TOUJOURS aussi une limite IP plafond même quand un userId est fourni (min(user, ip)). Préférer la vérification réelle sur les endpoints coûteux.

<details><summary>Vérification indépendante</summary>

The vulnerability is real and confirmed by reading both files.

In `api/_auth.ts` lines 18-27, `extractUserId` decodes the JWT payload using only base64 (`JSON.parse(Buffer.from(parts[1]...,'base64').toString('utf8'))`) and checks the `exp` claim, but performs zero cryptographic signature verification. Any string of the form `<any>.<base64({"sub":"random-uuid","exp":9999999999})>.<any>` is accepted as a valid userId.

In `api/_ratelimit.ts` lines 108-117, the `rateLimit` function branches exclusively: when `userId` is truthy it calls `checkScope` with the per-user config and **returns immediately**. The IP-based limit (lines 119-127) is only reached when `userId` is `null`. The comment in `_auth.ts` (lines 6-8) explicitly claims the IP-fallback protects against forged subs, but that claim is factually wrong: the IP branch is dead code when any userId — forged or legitimate — is supplied.

Concrete attack: an attacker generates a fresh UUID per request, encodes it as a JWT payload, and sends it as a Bearer token. Each request creates a new bucket with a full 60-token allowance. The cost endpoints (`api/claude.ts` line 95, `api/transcribe.ts` line 182) are thus effectively unthrottled from a single IP. The only constraint is the IP limit, which never fires because `userId` is always non-null.

This is a genuine HIGH-severity finding on paid LLM/transcription endpoints: forged JWTs defeat the entire rate-limiting scheme with no mitigation in place.

</details>

---

### erasure-1 — Droit a l effacement non effectif en cloud — lignes patients jamais supprimees
*Conformité HDS / RGPD / nLPD · effort M (qq h) · régression : moyen · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/hooks/useSync.ts`*

**Preuve** : syncEngine.ts:990-995 replaceStore = delete+insert pour les enfants, mais la table patients n est jamais nettoyee (creee via ensurePatient/uploadAll, aucun from('patients').delete()). La suppression locale d un patient laisse la ligne (nom, prenom, date_naissance en clair) indefiniment en cloud.

**Recommandation** : Suppression cloud explicite du patient (cascade FK on delete cascade) declenchee a la suppression locale + action UI 'supprimer definitivement le dossier'.

<details><summary>Vérification indépendante</summary>

The finding is confirmed by real code inspection. In App.tsx lines 2886-2894, the "Supprimer le patient" UI button only adds the patientKey to a localStorage array (`physio_deleted_patients`) via `setDeletedPatientKeys`. The toast message at line 2894 reads "Patient archivé (données conservées 30 jours)", confirming this is a soft-delete with no cloud deletion. The `deletedPatientKeys` state is stored via `useLocalStorage` and is not included in the `useSync` hook's dependency array or data payload — it is never synced to Supabase. In syncEngine.ts:990-995, `replaceStore` performs `delete().eq('practitioner_id', userId)` only on child tables (bilans, notes_seance, etc.), never on the `patients` table. The `ensurePatient` function (lines 199+, 237+) only inserts or fetches — no deletion. Searching the entire codebase for `from('patients').delete` yields zero results. The schema (001_initial_schema.sql:31-43) shows the `patients` table stores `nom`, `prenom`, `date_naissance` in plaintext and has `ON DELETE CASCADE` FK from all child tables — meaning the FK cascade mechanism exists but is never triggered because the `patients` row is never deleted. The net result: deleting a patient locally leaves the patient's nom/prenom/date_naissance row in Supabase indefinitely, with no cloud erasure path. RGPD Article 17 (right to erasure) and nLPD Article 32 cannot be honoured.

</details>

---

### consent-1 — Preuve de consentement non persistee en cloud — opposabilite fragile
*Conformité HDS / RGPD / nLPD · effort M (qq h) · régression : faible · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/pdfPersistence.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`*

**Preuve** : pdfPersistence.ts:67-86 buildVerbalConsentDoc cree un PatientDocument JSON SANS storagePath ; syncEngine n envoie pour patient_documents que les metadonnees (pas le champ data). Le marqueur (consentedAt, scriptVersion, praticien) ne vit qu en IndexedDB local : perte si appareil reinitialise, non-restitution sur un autre poste.

**Recommandation** : Persister le consentement en base (colonne sur patients ou table consents avec consented_at, script_version, practitioner_id, RLS) pour opposabilite art 7.1 RGPD.

<details><summary>Vérification indépendante</summary>

The finding is real and verified against the actual code.

pdfPersistence.ts lines 67-86: `buildVerbalConsentDoc` constructs a `PatientDocument` with `source: 'consentement'`, `mimeType: 'application/json'`, and a base64-encoded `data` field containing the full `VerbalConsentMarker` (consentedAt, scriptVersion, practitionerName). No `storagePath` is set (field is absent from the returned object).

syncEngine.ts lines 503-516 (uploadAll step 13): the upload mapper sends `name`, `mime_type`, `storage_path: d.storagePath || null`, `masked`, `added_at`. Because `storagePath` is undefined on consent docs, `storage_path` is always `null`. The `data` payload, `source`, and `generated` fields are never included.

supabase/migrations/001_initial_schema.sql lines 163-172: the `patient_documents` table has no `source`, `generated`, `data`, `consented_at`, or `script_version` columns. The only way to recover the consent payload would be via `storage_path` (Supabase Storage), but that path is null for verbal consent docs.

syncEngine.ts lines 726-733 (downloadAll step 13): on download, `data` is reconstructed as `''` (empty string). The `source` field is re-attached from local IndexedDB in `mergeWithLocalDocs` (line 871: `source: ld.source`), but only when a local record exists. On a new device or after IndexedDB reset, there is no local record to merge from.

Consequence: the `VerbalConsentMarker` payload — which constitutes the sole legal proof of consent (who consented, when, which script version, which practitioner) — is irretrievably lost on device reset or multi-device access. The cloud record only preserves a filename like `Consentement_verbal_2026-06-02.json` with an empty storage path, which is insufficient for Art. 7.1 RGPD opposability (burden of proof on controller). The finding is confirmed at HIGH severity — this is a genuine RGPD traceability gap, not a false positive.

</details>

---

### DM-3 — La mitigation hors-DM BilanAnalyseNiveau1 est du code mort — jamais importée ni rendue
*Conformité Dispositif Médical · effort S (<1h) · régression : moyen · fichiers : `src/components/BilanAnalyseNiveau1.tsx`, `src/App.tsx`*

**Preuve** : BilanAnalyseNiveau1.tsx:84-96 documente explicitement la mitigation DM (« reframant l'analyse comme une synthèse documentaire et pédagogique... on sort de la Règle 11 ») et son prompt force probabilités=0, phases sans jalons datés, techniques sans dose, reformulation des seules hypothèses du thérapeute (L133-201). MAIS grep sur tout src ne trouve aucun import du symbole `BilanAnalyseNiveau1` hors de son propre fichier ; App.tsx n'importe que BilanAnalyseIA (App.tsx:30 `const BilanAnalyseIA = lazy(...)`) et le rend à App.tsx:4245. Aucun feature-flag/route `Niveau1` n'existe (grep niveau1/dmLevel = 0 résultat hors composant). La version conforme existe donc mais n'a aucun effet runtime ; c'est la version non conforme (DM-1) qui tourne.

**Recommandation** : Câbler BilanAnalyseNiveau1 à la place de BilanAnalyseIA dans la branche App.tsx:4245 (et supprimer/retirer BilanAnalyseIA), ou documenter et tracker explicitement que la bascule est en attente. Tant que Niveau1 n'est pas branché, considérer la mitigation comme inexistante pour l'audit de conformité.

<details><summary>Vérification indépendante</summary>

The finding is fully confirmed by code inspection.

1. `src/components/BilanAnalyseNiveau1.tsx` defines and exports `BilanAnalyseNiveau1` (lines 97–695). Lines 84–96 and 133–201 document the DM mitigation rationale (no clinical inference, probabilities forced to 0, no dated phases, no personalised hypothesis).

2. A grep across the entire `src/` tree for `BilanAnalyseNiveau1` returns exactly two hits — both inside the component's own file (the Props interface at line 9 and the export at line 97). There is no import of this symbol anywhere else in the codebase.

3. `src/App.tsx` line 30 imports `BilanAnalyseIA` (the non-mitigated version) via `lazy()`, and line 4245 unconditionally renders `<BilanAnalyseIA …>` in the relevant branch. There is no feature-flag, no `dmLevel`, no `niveau1` variable, and no routing that would ever activate `BilanAnalyseNiveau1`.

4. The comment on App.tsx line 774 ("BilanAnalyseIA reste en fallback") confirms that `BilanAnalyseIA` is the intentional runtime path, with no reference to the compliant version.

Conclusion: the DM-compliant component (`BilanAnalyseNiveau1`) is unreachable dead code. The non-compliant `BilanAnalyseIA` — which produces clinical inference outputs (probabilistic differential diagnoses, personalised treatment plans) — is the only version actually executed at runtime. The mitigation documented in the code is therefore non-operational from an audit standpoint.

</details>

---

### DM-4 — Les sorties d'inférence clinique sont persistées au dossier patient et exportées en PDF (document clinique durable)
*Conformité Dispositif Médical · effort M (qq h) · régression : moyen · fichiers : `src/App.tsx`, `src/components/BilanAnalyseIA.tsx`*

**Preuve** : App.tsx:4263-4268 `onResult={(analyse) => { setCurrentAnalyseIA(analyse); ... setDb(prev => prev.map(r => r.id === currentBilanId ? { ...r, analyseIA: analyse } : r)) ... }}` — le diagnostic + probabilités + plan généré par DM-1 est écrit dans le record. App.tsx:4272 `onExport={handleExportPDF}` exporte « le bilan + analyse ». BilanAnalyseIA.tsx:163-165 reconstruit pour le refinement `Diagnostic : ${analyse.diagnostic.titre}... Hypothèses : H${h.rang} (${h.probabilite}%)... Prise en charge`. La sortie d'inférence n'est donc pas éphémère : elle devient un document clinique stocké et partagé.

**Recommandation** : Une fois DM-1/DM-3 traités, s'assurer que ce qui est persisté/exporté ne contient plus de diagnostic ni de probabilités chiffrées ni de plan personnalisé. Si une synthèse documentaire neutre est conservée, vérifier que le PDF n'étiquette pas la sortie comme « diagnostic » / « analyse clinique ».

<details><summary>Vérification indépendante</summary>

The finding is confirmed by direct code inspection.

1. **Persistence to patient record** (App.tsx:4266): `setDb(prev => prev.map(r => r.id === currentBilanId ? { ...r, analyseIA: analyse } : r))` — the full `AnalyseIA` object is written into the BilanRecord stored in IndexedDB/Supabase. The type (types/index.ts:230-236) contains `diagnostic: { titre, description }`, `hypotheses: Array<{ rang, titre, probabilite: number, justification }>`, `priseEnCharge`, and `alertes`.

2. **Direct PDF rendering of clinical inference** (pdfGenerator.ts:1258-1323): the `generatePDF` fallback path adds a full page titled "Analyse clinique assistée par IA" with subsections "Diagnostic principal" (rendering `analyseIA.diagnostic.titre` and `.description`), "Hypothèses cliniques" (rendering `H${h.rang} : ${h.titre}` + justification), and "Prise en charge suggérée" (each phase + titre + detail). This is the raw AI-inferred clinical content — diagnostic hypothesis ranking, treatment proposals — labeled and exported in a durable PDF attached to the patient record.

3. **LLM-reprocessed PDF path** (clinicalPrompt.ts:953-959, App.tsx:1699-1727): `buildPDFReportPrompt` injects the stored analyseIA (diagnosis title, qualitative hypothesis ranking, treatment plan) into an LLM that then produces a clinical report with an explicit section 7 "Synthèse diagnostique" embedding the inferred diagnosis and section 8 "Projet thérapeutique" embedding the treatment plan. The resulting markdown is then saved via `attachPdfToPatient` with source `'analyse-ia'`.

4. **Refinement loop** (BilanAnalyseIA.tsx:162-165): the `runRefinement` function feeds back the stored `analyse.diagnostic.titre`, `analyse.hypotheses` (with explicit `probabilite` percentages), and `analyse.priseEnCharge` into a new API call — confirming these clinical inference fields are not ephemeral but are reused as ground truth for further clinical reasoning.

The audit finding is therefore accurate: clinical inference output (diagnosis, probabilistic hypotheses, treatment plan) is not ephemeral — it becomes a persistent, labeled, exportable clinical document. This directly engages the DM classification risk: the stored and exported content includes diagnostic hypotheses with probability values and personalized treatment plans, which are the hallmarks of a clinical decision support device under MDR Rule 11/Article 2(1). The PDF section title "Analyse clinique assistée par IA" and subsection "Diagnostic principal" / "Hypothèses cliniques" make the clinical nature of the output unambiguous to any reader (including a regulatory assessor).

</details>

---

### bug-1 — Violation des Rules of Hooks : useState appelé après un return conditionnel (HypothesisBlock)
*Bugs cœur (App, hooks, state) · effort S (<1h) · régression : faible · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/components/BilanCompteRendu.tsx`*

**Preuve** : BilanCompteRendu.tsx:824-837 — fonction HypothesisBlock : `const blocks = parseHypothesesBlocks(text)` puis L826-834 `if (!blocks.fallback) { return ( ... ) }` (early return) AVANT L837 `const [expanded, setExpanded] = useState(false)`. Le useState n'est donc appelé que dans la branche fallback. Si `text` alterne entre le format structuré (return anticipé, 0 hook) et le format fallback (1 hook), le nombre de hooks change entre deux rendus du même composant.

**Recommandation** : Déplacer `const [expanded, setExpanded] = useState(false)` tout en haut de HypothesisBlock, AVANT le `if (!blocks.fallback) return (...)`. Les hooks doivent être appelés de façon inconditionnelle et dans le même ordre à chaque rendu, sinon React lève « Rendered fewer hooks than expected » et démonte l'arbre.

<details><summary>Vérification indépendante</summary>

The code in BilanCompteRendu.tsx lines 824-837 confirms the finding exactly. The function HypothesisBlock calls `parseHypothesesBlocks(text)` at line 825, then has an early return at lines 826-834 (`if (!blocks.fallback) { return (...) }`), and only AFTER that early return does it call `const [expanded, setExpanded] = useState(false)` at line 837.

This is a genuine React Rules of Hooks violation: when `blocks.fallback` is false (i.e., the text follows the structured format), the component returns early without calling useState. When `blocks.fallback` is true (fallback mode), it calls useState. This means the number of hook calls differs between renders depending on the value of `text`, which React strictly prohibits. React will throw "Rendered fewer hooks than expected" or similar errors when the text format changes between renders, potentially causing component unmounting or state corruption.

</details>

---

### bug-2 — Logique d'épisode de soin : comparaison d'id de records contre des timestamps ms de clôture (espaces d'id incompatibles)
*Bugs cœur (App, hooks, state) · effort M (qq h) · régression : moyen · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/App.tsx`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`*

**Preuve** : App.tsx:1205 `latest` provient de `new Date(c.closedAt).getTime()` (≈1.7e12 ms). App.tsx:1218-1221 (bilans), 1224-1228 (interms), 1230-1234 (notes), 1236-1239 (prescriptions) et 1253 (isPrescriptionCurrent) testent tous `r.id > latest`. Or les bilans reçoivent un id petit entier : App.tsx:1570 `const newId = Math.max(0, ...db.map(r => r.id)) + 1` en local, et syncEngine.ts:580 `id: b.id as number` (BIGSERIAL Supabase) après sync. `r.id > latest` (petit entier > ~1.7e12) est donc TOUJOURS faux pour un bilan → un traitement clôturé ne se rouvre jamais à la création d'un nouveau bilan. Pour interms/notes/prescriptions l'id local est `Date.now()` (ms) et la comparaison marche hors-ligne, mais après synchro l'id devient un serial Supabase (syncEngine.ts:602 interms, 619 notes, 651 prescriptions) → la comparaison casse aussi pour eux. L'upload n'envoie pas l'id local (syncEngine.ts:359-368) donc l'id change après round-trip.

**Recommandation** : Ne pas mélanger l'espace des id avec celui des timestamps. Introduire un champ de date de création explicite (ex. `createdAt` ISO, déjà présent pour objectifs via syncEngine.ts:641) sur bilans/interms/notes/prescriptions et comparer `new Date(r.createdAt).getTime() > latest`. Sinon, persister un `episodeId`/`closureSeq` explicite par record au lieu d'inférer l'appartenance d'épisode depuis un ordre d'id non garanti entre local et cloud.

<details><summary>Vérification indépendante</summary>

The bug is fully confirmed by reading the actual code.

1. App.tsx:1217 — `latest = closureTimes[closureTimes.length - 1]` is a Unix timestamp in milliseconds (~1.748e12 for 2026).

2. App.tsx:1221 — `r.id > latest` for bilans: bilan local IDs come from `Math.max(0, ...db.map(r => r.id)) + 1` (line 1570) — small sequential integers starting at 1. After Supabase sync (syncEngine.ts:580 `id: b.id as number`), the id becomes the Supabase BIGSERIAL row number, still a small integer (e.g. 1, 2, 3...). Neither local nor synced bilan IDs are ever near 1.7e12. The comparison `small_int > 1.748e12` is always false. Result: a closed treatment is NEVER detected as re-opened by a new bilan.

3. App.tsx:956 and 1064 — intermediaires and notes use `id: Date.now()` locally (ms-scale, comparable to `latest`). The comparison works offline. But syncEngine.ts lines 602 and 619 map them back to Supabase BIGSERIAL IDs after sync, breaking the comparison post-sync.

4. App.tsx:1319 — `closeTreatment` also uses `id: Date.now()` for the closure record itself, which is consistent for the `closedAt` timestamp extraction. The problem is the id-space mismatch on the record side, not the closure side.

5. The same broken pattern appears in `getTreatmentEpisodes` (lines 1285-1304), so both `isTreatmentClosed` and episode boundary detection are affected.

There is no counter-mitigation. No fallback compares by date or createdAt. The `closedAt` field exists on `ClosedTreatment` but is only used to extract the timestamp; `createdAt` does not exist on bilans, intermediaires, notes, or prescriptions. The audit finding is accurate on every claim.

</details>

---

### sync-2 — Sync ongoing = full-replace dernier-écrivain-gagne : aucun versioning/timestamp, perte silencieuse des éditions concurrentes (multi-appareils / multi-onglets)
*Bugs sync offline-first · effort L (chantier) · régression : moyen · fichiers : `src/hooks/useSync.ts`, `src/lib/syncEngine.ts`*

**Preuve** : useSync.ts:320-323 — quand `db` change localement, on pousse `replaceStore('bilans', convertBilans(db,...))` qui efface TOUS les bilans cloud et réinsère l'état local complet. Il n'y a aucune lecture/merge du cloud avant push, aucun champ updated_at/version comparé. downloadAll() ne tourne qu'au boot (initDone.current, useSync.ts:210). Conséquence : appareil A (offline 2j) revient en ligne, son ongoing-sync écrase intégralement les bilans/notes/objectifs créés entre-temps par appareil B. Idem deux onglets ouverts du même praticien. mergeWithLocalDocs n'intervient qu'au boot, pas en régime permanent.

**Recommandation** : Ajouter une colonne updated_at par row côté cloud (le schéma l'a déjà pour bilans, ligne 65) et remplacer le full-replace par un upsert par-row avec résolution last-write-wins basée sur updated_at, ou re-télécharger + mergeWithLocalDocs avant chaque push. Documenter explicitement la garantie (mono-appareil ?) si le multi-device n'est pas supporté, et bloquer/alerter en cas de session concurrente.

<details><summary>Vérification indépendante</summary>

The finding is real and unmitigated. Three code facts confirm it:

1. syncEngine.ts lines 993–994: `replaceStore` does `DELETE WHERE practitioner_id = userId` then `batchInsert`. It is a full store wipe-and-rewrite with no read step.

2. useSync.ts lines 320–323: the ongoing-sync path calls `replaceStore('bilans', convertBilans(db, userId, pm))` — directly from the current local state with no prior `downloadAll`, no `mergeWithLocalDocs`, and no `updated_at` comparison.

3. useSync.ts lines 209–284: `mergeWithLocalDocs` and `downloadAll` are gated behind `initDone.current` which is set to `true` after the initial boot sync. Once set, the ongoing-sync hook (lines 299–470) runs on every state change, with nothing that reads from cloud first.

The `fromSync.current` guard on line 320 (`!fromSync.current.has('db')`) only breaks the push-trigger-download-trigger-push cycle; it does not protect against a second device or tab that also pushes. The comment in syncEngine.ts line 12 explicitly documents this design: "Ongoing → debounced full-replace per changed store".

Concrete failure scenario: practitioner uses the app on tablet (device A) while offline for several hours. Meanwhile, on the desktop (device B), they create 3 new bilans and they sync normally to Supabase. When device A regains connectivity, its state-change debounce fires and calls `replaceStore('bilans', ...)` with only the bilans it knew about — it has never seen the 3 new bilans from device B. Supabase cloud now contains only device A's bilans. The 3 bilans from device B are permanently deleted with no warning or recovery path.

The same scenario applies to two browser tabs open simultaneously for the same practitioner.

</details>

---

### sync-3 — Le registre dbPatientSexe n'est jamais synchronisé — donnée patient perdue sur tout nouvel appareil pour les patients sans bilan
*Bugs sync offline-first · effort M (qq h) · régression : faible · fichiers : `src/App.tsx`, `src/hooks/useSync.ts`, `src/lib/syncEngine.ts`*

**Preuve** : App.tsx:257 `const [dbPatientSexe, setDbPatientSexe] = useIndexedDB('physio_patient_sexe', {})` — stocké en IndexedDB local uniquement. App.tsx:1114-1116 le désigne comme « source de vérité unique » du sexe. Or il n'est PAS dans UseSyncParams (useSync.ts:28-43) ni dans LocalData (syncEngine.ts:32-45). Le seul transport cloud du sexe est l'embarquement dans bilan_data._patientSexe (syncEngine.ts:1010-1012), qui n'existe QUE si le patient a au moins un bilan. Un patient créé avec sexe mais sans bilan (ou dont le sexe a été corrigé dans le registre après coup) perd cette donnée au download sur un autre appareil — et renvoie le popup « Complétion requise » que ce registre était censé supprimer.

**Recommandation** : Soit ajouter une colonne sexe à la table patients et la synchroniser via ensurePatient/downloadAll, soit inclure dbPatientSexe dans LocalData + un store cloud dédié. Le sexe ne doit pas dépendre de l'existence d'un bilan.

<details><summary>Vérification indépendante</summary>

The finding is real and verified against the actual code.

Key evidence:

1. `dbPatientSexe` is declared at App.tsx:257 using `useIndexedDB('physio_patient_sexe', {})` — it is IndexedDB-only local state.

2. `UseSyncParams` (useSync.ts:28-43) lists every synced store explicitly: db, dbIntermediaires, dbNotes, dbObjectifs, dbExerciceBank, dbPatientDocs, dbLetters, dbLetterAudit, dbAICallAudit, dbPrescriptions, dbClosedTreatments, profile. `dbPatientSexe` is absent.

3. `LocalData` (syncEngine.ts:32-45) similarly has no `dbPatientSexe` field.

4. The only cloud path for sexe is the `_patientSexe` key embedded inside `bilan_data` JSONB on bilan rows (syncEngine.ts:1010-1012). On download, this is extracted back to `r.sexe` on each BilanRecord (syncEngine.ts:573-574). The startup migration effect (App.tsx:1138-1172) then re-seeds `dbPatientSexe` from all downloaded bilans — but only for patients who have at least one bilan carrying `_patientSexe`.

5. The codebase itself acknowledges the gap at syncEngine.ts:307-308: "newSexe : pas de colonne `sexe` dans la table patients (registre local dbPatientSexe seulement). Rien à faire côté cloud pour ce champ."

6. Failure scenario: a patient is created, sexe is set (dbPatientSexe populated locally, no bilan created yet — or all bilans were deleted/rewritten and the new ones have no `_patientSexe`). On a second device, `downloadAll` restores bilans without `_patientSexe`, so the startup migration effect finds nothing, `dbPatientSexe[key]` stays empty, and the "Complétion requise" popup fires again. This is the exact regression the dbPatientSexe registry was supposed to prevent.

Severity is HIGH rather than CRITICAL: no hard data loss (the practitioner can re-enter the sex), but it's a systematic UX regression for a field that was explicitly designed to persist independently of bilans, and it affects health data in a HDS context.

</details>

---

### type-1 — Parsers de réponses IA : cast `as AnalyseIA` sur JSON non fiable + accès tableau sans garde Array.isArray
*Sûreté de typage · effort M (qq h) · régression : faible · fichiers : `src/utils/clinicalPrompt.ts`*

**Preuve** : src/utils/clinicalPrompt.ts:555-560 — `const parsed = JSON.parse(jsonMatch[0]) as AnalyseIA; if (!parsed.diagnostic || !parsed.hypotheses || !parsed.priseEnCharge) return null; if (parsed.hypotheses.length > 0) { const total = parsed.hypotheses.reduce(...) }`. Le cast `as AnalyseIA` fait croire au compilateur que `hypotheses` est `Array<{...probabilite:number...}>`, mais la garde ligne 556 ne teste que la véracité (truthy). Si l'IA renvoie `"hypotheses": {}` ou une string, `.length`/`.reduce` partent en vrille ou lèvent. Idem ligne 504 `as Partial<EvolutionIA>` et ligne 766 `as AnalyseIAIntermediaire` (`if (!parsed.priseEnChargeAjustee)` puis aucun Array.isArray avant usage downstream). Le même fichier de types pourtant : parseCompteRendu (src/utils/compteRendu.ts:723-772) traite la sortie IA comme `unknown`, fait `typeof === 'object'` + `Array.isArray` + filtres prédicats typés — c'est le pattern correct, non appliqué ici.

**Recommandation** : Aligner ces 3 parsers sur le pattern de parseCompteRendu : typer `JSON.parse` en `unknown`, garder via `typeof === 'object'`, et notamment `if (!Array.isArray(parsed.hypotheses)) parsed.hypotheses = []` AVANT tout `.length`/`.reduce`/`.map`. Idéalement réutiliser un schéma Zod (analyseIASchema) comme déjà fait pour analyseSeanceMiniSchema (src/utils/validation.ts:72).

<details><summary>Vérification indépendante</summary>

The finding is confirmed. The three parsers in src/utils/clinicalPrompt.ts do use unsafe `as Type` casts on `JSON.parse` output without proper `Array.isArray` guards before array operations.

**parseAnalyseIA (lines 551-597):** Line 555 casts to `AnalyseIA` unsafely. Line 556 uses a truthy guard (`if (!parsed.hypotheses)`) which passes for any non-null value including strings and plain objects. Line 559 then calls `.length` on `parsed.hypotheses` — for a string, this returns the string length (truthy), so line 560 calls `.reduce(...)` on it, which throws `TypeError: parsed.hypotheses.reduce is not a function`. The outer `try/catch` at line 594 catches this and returns `null`, so the app does not hard-crash, but the IA result is silently discarded. Importantly, `priseEnCharge` is correctly guarded with `Array.isArray` at line 576, but `hypotheses` is not — an inconsistency within the same function.

**parseAnalyseIAIntermediaire (lines 762-772):** Line 766 casts to `AnalyseIAIntermediaire` unsafely. Line 767 uses a truthy guard for `priseEnChargeAjustee`. If the AI returns `"priseEnChargeAjustee": {}` (plain object, truthy), the parser returns this object with `priseEnChargeAjustee: {}`. Downstream in BilanNoteIntermediaire.tsx lines 268-269, `note.priseEnChargeAjustee.map(...)` is called unconditionally — this throws `TypeError: note.priseEnChargeAjustee.map is not a function` in the React render, which is NOT caught by the parser's try/catch, causing a component crash.

**parseEvolutionIA (line 504):** `pointsForts` and `pointsVigilance` use `?? []` fallback but no `Array.isArray` check. If AI returns them as strings, the string passes the nullish check, and downstream `.map()` calls would fail. This is a lesser variant of the same pattern.

The reference pattern (parseCompteRendu in src/utils/compteRendu.ts) using `typeof === 'object'`, `Array.isArray`, and typed predicates is documented in the finding and not applied here. The severity is correctly HIGH: for `parseAnalyseIAIntermediaire` the error escapes the try/catch and can cause a React render crash visible to the user; for `parseAnalyseIA` the silent null return means the IA result is lost without any user feedback.

</details>

---

### type-2 — Import de backup de données de santé : `as unknown as Type[]` sur données validées seulement comme `z.record(z.unknown())`
*Sûreté de typage · effort L (chantier) · régression : faible · fichiers : `src/App.tsx`, `src/utils/validation.ts`*

**Preuve** : src/App.tsx:2555-2561 — `if (parsed.dbIntermediaires) setDbIntermediaires(parsed.dbIntermediaires as unknown as BilanIntermediaireRecord[])` (idem dbNotes/dbObjectifs/dbExerciceBank/dbPatientDocs/dbPrescriptions/profile). Or backupSchema (src/utils/validation.ts:83-89) ne valide ces champs que comme `z.array(z.record(z.string(), z.unknown()))` : AUCUNE validation de forme (pas de garantie que `id`, `patientKey`, etc. existent ou aient le bon type). Le double cast `as unknown as` efface le trou entre le type Zod laxiste et le type strict de l'app : TS croit les records complets/typés alors qu'ils sont arbitraires. Données de santé importées depuis un fichier utilisateur, persistées ensuite en IndexedDB → corruption silencieuse possible.

**Recommandation** : Définir des schémas Zod réels pour BilanIntermediaireRecord / NoteSeanceRecord / SmartObjectif / etc. (réutiliser bilanRecordSchema comme modèle) et remplacer les `as unknown as` par le résultat typé de `schema.parse`. À défaut, au minimum valider les champs critiques (id, patientKey, dates) avant setState.

<details><summary>Vérification indépendante</summary>

The finding is confirmed by direct code inspection.

In src/utils/validation.ts lines 83-89, `backupSchema` validates `dbIntermediaires`, `dbNotes`, `dbObjectifs`, `dbExerciceBank`, `dbPatientDocs`, `dbPrescriptions` only as `z.array(z.record(z.string(), z.unknown()))` and `profile` as `z.record(z.string(), z.unknown())`. This means Zod accepts any JSON object/array for these fields — there is no structural validation whatsoever.

In src/App.tsx lines 2555-2561, after `backupSchema.parse(raw)` succeeds, all six arrays and the profile are cast via `as unknown as BilanIntermediaireRecord[]` (and sibling types). This double cast erases the type gap between the Zod-inferred type (`Record<string, unknown>[]`) and the app's strict TypeScript interfaces.

The target types are highly structured (e.g., `NoteSeanceRecord` has a required nested `data` object with `eva`, `observance`, `interventions: string[]`, etc.; `SmartObjectif` has required `id: number`, `patientKey: string`, `status` enum; `ExerciceBankEntry` has required `occurrences: number`, etc.). None of these structural constraints are validated before the cast.

Since the import path reads user-supplied files (FileReader on a user-chosen file), a corrupted or maliciously crafted backup will silently pass Zod validation and be stored into IndexedDB with missing or wrong-typed health data fields — potentially causing silent data corruption, runtime crashes on field access, or logic errors when computing or rendering health data downstream. This is especially concerning given the health data context (HDS/RGPD compliance).

</details>

---

### perf-1 — pdfjs-dist (~976 Ko brut) importé statiquement dans le chemin critique
*Performance · effort S (<1h) · régression : faible · fichiers : `src/App.tsx`, `src/utils/pdfToImages.ts`*

**Preuve** : src/App.tsx:54 `import { pdfToImages } from './utils/pdfToImages'` (import statique en tête de App) alors que l'unique usage est en src/App.tsx:3670 `const images = await pdfToImages(dataUrl)` dans un handler onChange de file input. pdfToImages.ts:3 `import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'`. L'analyse du sourcemap du chunk principal confirme `node_modules/pdfjs-dist/legacy/build/pdf.mjs` présent dans index-B5SCwEcV.js avec ~976 Ko de source brute — de loin le plus gros contributeur du bundle de 1,73 Mo.

**Recommandation** : Remplacer l'import statique par un import dynamique à l'endroit de l'appel : supprimer la ligne 54 et faire `const { pdfToImages } = await import('./utils/pdfToImages')` juste avant l'appel ligne 3670. pdfjs-dist sortira alors du chunk principal vers un chunk séparé, chargé uniquement quand l'utilisateur uploade un PDF. Gain estimé : ~250-300 Ko gzip sur le premier chargement.

<details><summary>Vérification indépendante</summary>

The finding is verified and real in this codebase.

1. `/src/App.tsx:54` contains a static top-level import: `import { pdfToImages } from './utils/pdfToImages'`
2. `/src/utils/pdfToImages.ts:3` contains a static top-level import: `import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'` — this pulls the entire pdfjs-dist legacy build into the module graph unconditionally at startup.
3. The sole call site in App.tsx is line 3670, inside a `FileReader.onload` async callback that only runs when the user explicitly uploads a PDF file. This is clearly a rare, on-demand interaction.
4. There is no dynamic import, no `React.lazy`, no `import()` wrapper, and no other deferred loading mechanism anywhere around this code path. pdfjs-dist (~976 KB raw source) ends up in the main bundle chunk for every user on every page load, regardless of whether they ever upload a PDF.

The recommended fix — removing the static import at line 54 and replacing it with `const { pdfToImages } = await import('./utils/pdfToImages')` just before line 3670 — is straightforward. The call is already inside an `async` callback so no async plumbing changes are needed. Regression risk is low since the behavior is functionally identical; the only change is when the module is loaded.

</details>

---

### perf-2 — Les 11 composants de bilan (~470 Ko brut) importés statiquement alors qu'un seul est monté à la fois
*Performance · effort M (qq h) · régression : moyen · fichiers : `src/App.tsx`*

**Preuve** : src/App.tsx:8-29 importent statiquement BilanEpaule, BilanCheville, BilanGenou, BilanHanche, BilanCervical, BilanLombaire, BilanGenerique, BilanGeriatrique, BilanDrainageLymphatique, BilanIntermediaire, BilanIntermediaireGeriatrique. Le rendu est pourtant exclusif : src/App.tsx:846-882 `if (bilanType === 'cheville') {...} else if (bilanType === 'epaule') {...}` etc. — un seul composant est monté par session. Le sourcemap du chunk principal liste les 14 fichiers bilans/*.tsx (BilanEpaule ~69 Ko, BilanIntermediaire ~59 Ko, BilanGeriatrique ~46 Ko, BilanVocalMode ~44 Ko…), soit ~470 Ko de source embarqués au boot. wc -l : 7360 lignes au total.

**Recommandation** : Convertir ces imports en `lazy(() => import(...))` comme c'est déjà fait pour BilanAnalyseIA/BilanCompteRendu (App.tsx:30-36), et wrapper le rendu conditionnel dans le <Suspense> déjà présent (LazyFallback existe ligne 90). Les refs forwardRef (bilanEpauleRef etc., lignes 780-790) restent compatibles avec lazy. Chaque type de bilan devient un chunk à la demande ; le boot ne charge plus que le composant réellement ouvert.

<details><summary>Vérification indépendante</summary>

The finding is verified against real code. Lines 8-29 of src/App.tsx contain 11 static imports of bilan components (BilanEpaule, BilanCheville, BilanGenou, BilanHanche, BilanCervical, BilanLombaire, BilanGenerique, BilanGeriatrique, BilanDrainageLymphatique, BilanIntermediaire, BilanIntermediaireGeriatrique). The disk sizes of the source files total ~428 KB (72K+64K+52K+48K+40K+36K+36K+32K+32K+28K+20K+16K), consistent with the ~470 KB claim. Lines 3579-3587 confirm the rendering is strictly exclusive: each component is gated by a `getBilanType(selectedBodyZone) === '...'` condition, so only one can ever be mounted per session. The contrast with lines 30-36 is real: BilanAnalyseIA, BilanCompteRendu, BilanChatBubble, BilanNoteIntermediaire, BilanEvolutionIA, and LetterGenerator are already converted to `lazy()`. The Suspense infrastructure (LazyFallback at line 90) is already present. The refs at lines 780-790 use typed handles but this is compatible with lazy+forwardRef as long as the imported modules already use forwardRef internally (which they do, since the Handle types are exported from the same files). The finding is a genuine, unmitigated performance issue: all 11 bilan chunks are bundled into the main entry chunk and parsed at boot, even though only 1 of 11 will ever be used in any given session.

</details>

---

### arch-app-3 — App.tsx : logique documents (backfill Storage + repair + delete + attach) à extraire en hook useDocumentSync
*Découpe App.tsx & gros fichiers · effort M (qq h) · régression : faible · fichiers : `src/App.tsx`, `src/lib/documentStorage.ts`*

**Preuve** : src/App.tsx:306-353 useEffect backfill Storage (patient docs + bilan docs) ; :369-374 useMemo `cloudDocsPending` ; :383-443 `repairDocuments` (useCallback) ; :448-462 `deleteLostDocuments` (useCallback) ; :470-483 `attachPdfToPatient` (useCallback) ; :779 `uploadInFlightRef`. Bloc cohésif ~170 lignes ne dépendant que de db/dbPatientDocs/setDb/setDbPatientDocs/user.id.

**Recommandation** : Créer `src/hooks/useDocumentSync.ts` exposant `{ cloudDocsPending, repairDocuments, deleteLostDocuments, attachPdfToPatient }`, prenant en paramètres `{ user, allDataLoaded, db, setDb, dbPatientDocs, setDbPatientDocs }`. Déplacer le useEffect, le useMemo, les 3 useCallback et le uploadInFlightRef à l'identique dans le hook. Domaine bien isolé (déjà appuyé sur documentStorage.ts). Risque low car les setters sont passés tels quels — bien tester le backfill au démarrage et le bouton Réparer après extraction (cf. memory project_documents_introuvables_fix).

<details><summary>Vérification indépendante</summary>

All cited code is verified in the real codebase. Lines 306-353 contain the backfill useEffect uploading patient docs and bilan docs to Storage; lines 369-374 contain the `cloudDocsPending` useMemo; lines 383-443 contain the `repairDocuments` useCallback (tri-state reconciliation); lines 448-462 contain `deleteLostDocuments`; lines 470-483 contain `attachPdfToPatient`; line 779 declares `uploadInFlightRef`. This is ~170 lines of cohesive document-sync logic with a clear dependency surface (user.id, allDataLoaded, db/setDb, dbPatientDocs/setDbPatientDocs) all embedded directly in App.tsx. No existing `useDocumentSync` hook exists in src/hooks/ — the directory contains 10 hooks, none covering this domain. The finding is a genuine architectural debt: a well-defined, cohesive domain that should live in its own hook is instead inline in App.tsx. The severity as HIGH is justified for a health-data app heading to production in FR+CH — the documents feature was already the source of a past regression (project_documents_introuvables_fix memory entry), meaning this domain is fragile and hard to reason about when buried in App.tsx. Extraction into a dedicated hook with clear inputs/outputs would reduce regression risk on future changes.

</details>

---

### arch-app-5 — App.tsx : handlers d'export PDF (~900 lignes) à extraire en hook usePdfExport
*Découpe App.tsx & gros fichiers · effort L (chantier) · régression : élevé · fichiers : `src/App.tsx`, `src/utils/pdfGenerator.ts`*

**Preuve** : src/App.tsx:1659-1765 `handleExportPDF` (~106 l.) ; :2403-2534 `exportBilanFromRecord` (~131 l.) ; plus le bloc PDF preview state :754-763 (pdfPreviewMarkdown/Zone/Title/Source/PatientKey…) et les 3 prompts (cf arch-app-1). handleExportPDF gère cache (hashInputs/getCachedAnalysePDF), appel IA (callClaudeWithDocGuard), fallback generatePDF et attach. exportBilanFromRecord fait de même pour initial/intermediaire/sortie.

**Recommandation** : Extraire `handleExportPDF` + `exportBilanFromRecord` (et les helpers de cache/entries qu'ils utilisent) dans `src/hooks/usePdfExport.ts`. Le hook prend en entrée les setters de preview + les getters de données (getBilanData, getPatientBilans, patientGeneralScore, attachPdfToPatient, recordAIAudit) et expose `{ handleExportPDF, exportBilanFromRecord, exportingPDF, exportingRecordId }`. Combiner avec arch-app-1 (les prompts deviennent des imports). Risque high : c'est le chemin critique de génération de documents (DM/RGPD) avec beaucoup de dépendances de fermeture — extraire en gardant exactement les mêmes paramètres, et re-tester chaque mode (analyse-IA avec cache hit/miss, fallback sans IA, sortie, intermédiaire).

<details><summary>Vérification indépendante</summary>

The code cited in the evidence is real and matches exactly. App.tsx is 4627 lines total. handleExportPDF (lines 1659-1765, ~106 lines) and exportBilanFromRecord (lines 2403-2533, ~131 lines) both exist as large async functions embedded directly in the component body. They close over a substantial number of App.tsx-scoped variables: apiKey, formData, selectedBodyZone, bilanNotes, currentAnalyseIA, bilanDocuments, currentBilanId, profile, plus all the pdf-preview setters (setPdfPreviewMarkdown, setPdfPreviewZone, setPdfPreviewTitle, setPdfPreviewSource, setPdfPreviewPatientKey) and loading-state setters (setExportingPDF, setExportingRecordId). The 7 pdf-preview useState declarations at lines 754-763 and the 2 export loading states at 1650-1651 are also confirmed. Both handlers duplicate the same cache-hash/AI-call/fallback pattern with slightly different parameters, which is a real code-quality issue. The severity label HIGH is justified for an architectural dimension: the handlers are on the critical path for document generation (PDF with patient health data), they are difficult to test in isolation inside a 4627-line component, and any regression in the cache or AI-call logic would directly impact document production. The finding is not a false positive.

</details>

---

### arch-app-6 — App.tsx : bloc render bilan_zone (~217 lignes, tous les composants de bilan + refs) à extraire en <BilanZoneScreen/>
*Découpe App.tsx & gros fichiers · effort L (chantier) · régression : élevé · fichiers : `src/App.tsx`*

**Preuve** : src/App.tsx:3548-3765 bloc `{selectedBodyZone && (<GeneralInfoProvider…><div className="general-info-screen" style={{ display: step === 'bilan_zone' ? … }}>` qui monte BilanEpaule/Cheville/Genou/Hanche/Cervical/Lombaire/Generique/Geriatrique/DrainageLymphatique via les ~10 refs déclarées :781-790 (bilanChevilleRef, bilanCervicalRef, …). En-tête, switch de zone, et footer d'enregistrement inline.

**Recommandation** : Extraire en `src/components/bilans/BilanZoneScreen.tsx` recevant en props : selectedBodyZone, step, formData, les refs de bilan (ou les créer en interne et exposer un handle), bilanZoneBackStep, et les callbacks (onBack, saveBilan, handleSaveAndAnalyse, getBilanData). Le `display:none` conditionnel doit être préservé (état des bilans gardé au montage). Risque high : les refs impératifs (BilanEpauleHandle etc.) doivent rester accessibles depuis App pour saveBilan/getBilanData — passer les refs en props plutôt que les recréer, sinon getBilanData casse.

<details><summary>Vérification indépendante</summary>

The cited block at src/App.tsx:3548-3763 is real and exactly as described. Lines 3548-3763 constitute a ~215-line self-contained UI section rendered inline inside App.tsx's return statement. It includes: a `GeneralInfoProvider` wrapper, a full `<div className="general-info-screen">` with header (back button, title, quit button), progress bar, a scroll area containing 9 conditional bilan components (BilanEpaule/Cheville/Genou/Hanche/Cervical/Lombaire/Generique/Geriatrique/DrainageLymphatique), a note textarea, a diagnostic textarea, a full document attachment section (camera/gallery/files inputs, PDF conversion logic, file list UI), and 3 action buttons (Compte rendu / Enregistrer uniquement / Télécharger le PDF). The 11 imperative refs (bilanEpauleRef through bilanIntermediaireGeriatriqueRef) are declared at lines 780-790 in App's component scope and used both inside this block and by other App-level functions (saveBilan, getBilanData), which is confirmed by reading the block itself referencing `bilanEpauleRef`, `bilanChevilleRef`, etc. at lines 3579-3588 without any local redeclaration. The `display: step === 'bilan_zone' ? 'flex' : 'none'` pattern at line 3558 confirms the keep-mounted architectural constraint is real. App.tsx is 4627 lines total, making this a genuine architecture/maintainability problem. The severity HIGH and effort L are appropriate: there is no bug or data loss today, but the block is clearly an extraction candidate whose implementation requires careful ref-prop threading to avoid breaking saveBilan/getBilanData callers.

</details>

---

### arch-db-1 — DatabasePage.tsx (1906 l.) : second God Component — un seul JSX géant à découper en sous-vues
*Découpe App.tsx & gros fichiers · effort L (chantier) · régression : élevé · fichiers : `src/components/database/DatabasePage.tsx`, `src/components/database/DatabaseContext.tsx`*

**Preuve** : src/components/database/DatabasePage.tsx:21 `export function DatabasePage() {` puis :128 `} = useDatabaseContext()` (≈100 valeurs déstructurées du contexte) ; :130 `return (` — un unique return de ~1775 lignes, profondément imbriqué (jusqu'à :1517 `return (() => {` à ~30 niveaux d'indentation visibles). Sections identifiables : liste patients (:182), header patient (:358), graphe d'évolution EVN/EVA (:900 commentaire `// Graphique d'évolution`), timeline épisode (:1289 commentaire), groupes de prescriptions.

**Recommandation** : Découper le render en sous-composants par bloc visuel, tous consommant `useDatabaseContext()` (pas de prop-drilling supplémentaire) : `PatientListView.tsx` (vue liste, :182-357), `PatientDetailHeader.tsx` (:358-497), `ZoneEvolutionSection.tsx` (graphe EVN + timeline, :900-1300), `PrescriptionGroup.tsx`. DatabasePage devient un shell qui choisit liste vs détail. Le contexte existant (DatabaseContext) rend l'extraction propre — chaque sous-vue importe juste le hook. Risque high par la profondeur d'imbrication : extraire bloc par bloc en vérifiant l'UI à chaque étape (la liste, puis le détail, puis le graphe).

<details><summary>Vérification indépendante</summary>

The finding is fully confirmed by reading the actual code. DatabasePage.tsx is exactly 1906 lines. The function `DatabasePage()` opens at line 21, destructures approximately 106 values from `useDatabaseContext()` across lines 22–128, then has a single `return (` at line 130 that closes at line 1905 — roughly 1775 lines of JSX in one return statement. The specific sections cited in the evidence are present at the exact line numbers claimed: patient list area starts near line 182, patient detail/header near line 358, the evolution chart comment `// Graphique d'évolution EVN/EVA` appears at line 900, and the timeline comment `// Timeline chronologique` appears at line 1289. The nesting depth is real — the timeline `return (() => {` at line 1517 is inside multiple nested `.map()` callbacks and conditionals. The DatabaseContext already provides a clean shared-state mechanism (useDatabaseContext hook), so sub-components could be extracted without prop-drilling. This is a genuine God Component anti-pattern with high cognitive overhead and a high regression risk during any refactor due to the deep nesting.

</details>

---

### dead-1 — Répertoire physio-app/ : clone complet et obsolète de l'application, git-tracké
*Code mort & duplication · effort S (<1h) · régression : nul · fichiers : `physio-app/src/App.tsx`, `physio-app/package.json`, `physio-app/pnpm-lock.yaml`, `physio-app/src/components/BodySilhouette.tsx`, `physio-app/src/utils/clinicalPrompt.ts`*

**Preuve** : git ls-files physio-app renvoie 43 fichiers trackés (16 .tsx, 9 .ts, ses propres package.json/package-lock.json/pnpm-lock.yaml). physio-app/src/App.tsx, physio-app/src/components/{BilanAnalyseIA,BilanEpaule,BodySilhouette,StaticBodyVisual,...}.tsx et physio-app/src/utils/{clinicalPrompt,pdfGenerator,geminiClient}.ts dupliquent l'app réelle. tsconfig.app.json n'inclut que "src" (pas physio-app). grep "physio-app/" dans src/ et api/ => 0 import. C'est une ancienne copie figée (dates Apr 21) jamais buildée ni importée.

**Recommandation** : Supprimer entièrement le répertoire physio-app/ du dépôt (git rm -r physio-app). Aucun code vivant ne le référence ; il dilue les recherches, double les lockfiles et entretient une confusion sur la source de vérité. Si une archive est souhaitée, la sortir du dépôt git plutôt que de la garder trackée.

<details><summary>Vérification indépendante</summary>

All evidence checks out. `git ls-files physio-app` returns exactly 43 tracked files including own package.json, package-lock.json, pnpm-lock.yaml, 16 .tsx components and 9 .ts utilities. Zero grep hits for "physio-app/" imports in src/ or api/. The root tsconfig.app.json includes only "src", so physio-app/ is never compiled as part of the real build. Last commits touching physio-app/ date from 2026-03-31 and 2026-04-03 — a frozen snapshot from ~2 months ago. Files like clinicalPrompt.ts (17.6K), pdfGenerator.ts (19.6K), BilanEpaule.tsx (33.0K) are large orphaned duplicates with zero live references. The subdirectory is a dead, git-tracked clone of an earlier version of the app that duplicates lockfiles, inflates search results, and creates a false source-of-truth. The finding is real and unambiguous.

</details>

---

### test-1 — Aucun test unitaire ni runner unitaire — fonctions PII/RGPD critiques non garanties
*Tests & qualité outillage · effort M (qq h) · régression : nul · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/package.json`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/transcriptionScrub.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/pseudonymize.ts`, `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/piiScanner.ts`*

**Preuve** : package.json:6-14 ne déclare que dev/build/lint/preview/test:e2e/bots:personas — aucun script de test unitaire ; devDependencies (l.32-49) ne contiennent ni vitest, ni jest, ni @testing-library, ni node:test. Pourtant transcriptionScrub.ts:70-95 (scrubTranscription) décide via regex de ce qui part vers Anthropic, pseudonymize.ts:36-71/91-93 gère placeholders + hasLeftoverPlaceholders, piiScanner.ts:102-157 détecte les patronymes — toute régression silencieuse de ces regex = fuite de données identifiantes de santé vers un sous-traitant IA, sans aucune alerte.

**Recommandation** : Ajouter vitest + script "test:unit". Tests prioritaires (fonctions pures, déterministes) : (1) transcriptionScrub.scrubTranscription — vérifier que tél FR / email / NIR / adresse sont masqués et que nom+prénom du hint sont remplacés par [PATIENT] (cas avec accents, casse mixte) ; (2) pseudonymize.pseudonymizeForm/rehydrateText/hasLeftoverPlaceholders — round-trip placeholder→réinjection, détection de placeholder oublié ; (3) piiScanner.scanFormForPII — vrais positifs (DUPONT, 06 12..., NIR) et non-déclenchement sur whitelist clinique (EVN, LCA, THOMAS). Ces 3 modules forment le rempart RGPD art.5.1.c/32 et doivent viser ~100% de branches.

<details><summary>Vérification indépendante</summary>

The finding is fully confirmed by direct code inspection. package.json (lines 6-14, 32-49) contains no unit test script and no unit test framework (no vitest, jest, @testing-library, or node:test) in devDependencies — only @playwright/test for E2E. The only test files found are E2E/Playwright specs (e2e/smoke.spec.ts, e2e/letter-buttons.spec.ts, e2e/bilan-resume-modal.spec.ts, bots/personas/*.spec.ts), none of which exercise the three PII/RGPD modules. transcriptionScrub.ts (lines 70-96) applies five regex patterns before sending audio transcriptions to Anthropic — a silent regex regression would leak patient phone numbers, emails, NIR, or names to a third-party AI processor. pseudonymize.ts (lines 36-93) handles the full pseudonymization round-trip for letter generation, including the hasLeftoverPlaceholders guard. piiScanner.ts (lines 102-157) relies on a whitelist of ~60 medical acronyms and multiple heuristics to avoid false positives — bugs in this logic could suppress real PII alerts. All three modules are pure functions with deterministic outputs and are exactly the kind of code that benefits most from unit tests. The absence of unit coverage means any regex edit, whitelist change, or refactor in these RGPD-critical modules produces no automated signal of breakage. The finding is genuine, the severity HIGH is appropriate given the health-data context and the imminent FR+CH commercialization under RGPD art. 5.1.c and art. 32.

</details>

---

### test-2 — syncEngine (dédup / merge / clé patient) non testé — risque de perte ou fusion cross-patient de données
*Tests & qualité outillage · effort M (qq h) · régression : nul · fichiers : `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`*

**Preuve** : syncEngine.ts (1076 lignes) contient des fonctions pures à fort enjeu intégrité : deduplicateLocalData (l.58-87, fingerprints normalisés), pk (l.104-108, clé patient avec/sans DOB), extractPatients (l.128-159, désambiguïsation homonymes — commentaire l.131-132 « sans ça, deux homonymes fusionneraient leurs records et seraient uploadés comme un seul patient en cloud (cross-patient leak) »), mergeWithLocalDocs (l.761) et les converters convertBilans/Notes/Objectifs (l.999-1065). Aucun test ne couvre ces chemins, alors qu'un bug y entraîne soit duplication, soit fusion de dossiers patients distincts (fuite de PHI inter-patients).

**Recommandation** : Tester unitairement les parties pures (pas besoin de Supabase) : pk() (génération clé long/short, casse, DOB), deduplicateLocalData (collapse des doublons case-insensitive sur chaque store, non-suppression de records distincts), extractPatients (deux homonymes 1980/1995 → 2 entrées distinctes), mergeWithLocalDocs (préservation des docs locaux, pas d'écrasement). Mocker `supabase` pour isoler ces fonctions des appels réseau.

<details><summary>Vérification indépendante</summary>

The finding is confirmed. Reading the codebase directly shows:

1. The functions cited exist and are non-trivial: `deduplicateLocalData` (lines 58-87), `pk` (lines 104-108), `extractPatients` (lines 128-159), `mergeWithLocalDocs` (line 761+), and the converters (lines 999-1065) are all present in `/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/syncEngine.ts`.

2. The cross-patient leak risk is explicitly documented in the code itself. Lines 130-132 contain the comment: "sans ça, deux homonymes (Pierre Martin 1980 / 1995) fusionneraient leurs records dans la Map et seraient uploadés comme un seul patient en cloud (cross-patient leak)". The developer is aware this invariant must hold — it is a load-bearing correctness property with no automated verification.

3. There are zero unit tests for these functions. A search across the entire project (excluding node_modules) found only E2E Playwright specs in `e2e/` and `bots/` directories (`e2e/smoke.spec.ts`, `e2e/letter-buttons.spec.ts`, `e2e/bilan-resume-modal.spec.ts`, `bots/personas/01-kine-fr-lombaire-vocal.spec.ts`). None reference `syncEngine`, `deduplicateLocalData`, `mergeWithLocalDocs`, `extractPatients`, or any converter function.

4. The `package.json` only has a `test:e2e` script (Playwright); there is no unit test runner (no vitest, no jest) configured at all.

5. The functions are exported (`export function deduplicateLocalData`, `export function pk`, `export function mergeWithLocalDocs`, `export function convertBilans`, etc.), meaning they are already structured for unit testing without needing to mock Supabase for most paths.

The severity is correctly HIGH. A regression in these deduplication/merge/key functions on PHI data in a healthcare app (HDS/RGPD regulated) without any test safety net is a genuine integrity risk. The finding is not a false positive.

</details>

---

### dep-2 — protobufjs encore vulnérable même après retrait de genai (via posthog-js → OpenTelemetry)
*Dépendances · effort S (<1h) · régression : moyen · fichiers : `package.json`*

**Preuve** : pnpm why protobufjs : second chemin « └─┬ @opentelemetry/otlp-transformer@0.208.0 ... └─┬ posthog-js@1.372.9 ». Audit : protobufjs <=7.5.5 → high « Code injection through bytes field defaults », « Code generation gadget after prototype pollution », « Process-wide denial of service », « unbounded protobuf recursion ». Version installée = 7.5.4 (pnpm-lock.yaml).

**Recommandation** : Ajouter un override dans package.json : pnpm.overrides « protobufjs: >=7.5.8 » (dernière patchée du range 7.5.x) pour forcer toute la chaîne transitive, puis pnpm install + build + smoke test posthog. Bumper aussi posthog-js (1.372.9 → 1.378.1) qui peut déjà avoir avancé OpenTelemetry.

<details><summary>Vérification indépendante</summary>

The finding is confirmed by direct evidence in the codebase:

1. pnpm-lock.yaml line 2784: protobufjs@7.5.4 is the installed version (vulnerable range <=7.5.5).
2. pnpm-lock.yaml lines 4379-4388: @opentelemetry/otlp-transformer@0.208.0 explicitly lists `protobufjs: 7.5.4` as a dependency.
3. pnpm-lock.yaml lines 4370-4377: @opentelemetry/exporter-logs-otlp-http@0.208.0 depends on @opentelemetry/otlp-transformer@0.208.0, itself pulled in by posthog-js.
4. package.json line 27: posthog-js@^1.372.9 is a direct dependency.
5. package.json has NO `pnpm.overrides` section — there is no override forcing a patched protobufjs version.

The full chain is: posthog-js → @opentelemetry/exporter-logs-otlp-http@0.208.0 → @opentelemetry/otlp-transformer@0.208.0 → protobufjs@7.5.4.

protobufjs 7.5.4 is affected by multiple CVEs in the <=7.5.5 range: code injection through bytes field defaults, code generation gadget after prototype pollution, process-wide DoS, and unbounded protobuf recursion. The fix requires adding `pnpm.overrides: { "protobufjs": ">=7.5.8" }` in package.json and running pnpm install.

</details>

---

### dep-6 — vite-plugin-pwa → workbox-build : serialize-javascript RCE + fast-uri path traversal + @babel arbitrary code (high, build-time)
*Dépendances · effort M (qq h) · régression : faible · fichiers : `package.json`*

**Preuve** : Audit : « serialize-javascript <=7.0.2 via .>vite-plugin-pwa>workbox-build>@rollup/plugin-terser>serialize-javascript | ...Vulnerable to RCE via RegExp.flags » (high) ; « fast-uri <=3.1.1 via .>vite-plugin-pwa>workbox-build>ajv>fast-uri » (high) ; « @babel/plugin-transform-modules-systemjs ... generates arbitrary code » (high). Chaîne entière sous vite-plugin-pwa (package.json:48).

**Recommandation** : Bumper vite-plugin-pwa (1.2.0 → 1.3.0 dispo) ; si workbox-build reste sur les versions vulnérables, ajouter des pnpm.overrides ciblés (serialize-javascript >=7.0.5, fast-uri >=3.1.2). Impact uniquement à la compilation (génération du service worker), mais à corriger avant mise en prod. Re-build + vérifier le SW PWA.

<details><summary>Vérification indépendante</summary>

All three vulnerability chains are confirmed real in this codebase via direct lockfile inspection and npm audit:

1. serialize-javascript@6.0.2 (vulnerable range <=7.0.2, RCE via RegExp.flags, CVSS 8.1) — lockfile line 2917/4541 — installed via workbox-build@7.4.0 → @rollup/plugin-terser@0.4.4 → serialize-javascript@6.0.2.

2. fast-uri@3.1.0 (vulnerable range <=3.1.0 for path traversal, <=3.1.1 for host confusion, CVSS 7.5 each) — lockfile line 1987/4981 — installed via workbox-build@7.4.0 → ajv@8.18.0 → fast-uri@3.1.0.

3. @babel/plugin-transform-modules-systemjs@7.29.0 (vulnerable range >=7.12.0 <=7.29.3, arbitrary code generation, CVSS 8.2) — lockfile line 435/3781 — installed via workbox-build@7.4.0 → @babel/preset-env → @babel/plugin-transform-modules-systemjs@7.29.0.

The entire chain flows from vite-plugin-pwa@1.2.0 (package.json line 48, devDependency), which pulls workbox-build@7.4.0. These vulnerabilities are strictly build-time (devDependency, service worker generation) — they do not affect the deployed runtime app. However they are real, confirmed by npm audit, and represent a supply-chain risk during CI/build execution: a compromised or malicious input at build time could exploit these to execute code in the build environment or poison the generated service worker bundle. The finding is not a false positive.

</details>

---

### dep-7 — @vercel/node : pile transitive vulnérable (undici smuggling/DoS, minimatch ReDoS high, ajv, smol-toml) — runtime serverless
*Dépendances · effort M (qq h) · régression : faible · fichiers : `package.json`, `api/`*

**Preuve** : Audit : « undici <6.24.0 via .>@vercel/node>undici » → high « HTTP Request/Response Smuggling » + « Unbounded Memory Consumption in WebSocket » ; « minimatch >=10.0.0 <10.2.3 via .>@vercel/node>@vercel/build-utils>... » → 3 advisories ReDoS high (CVE-2026-27903 CVSS 7.5) ; « ajv ... ReDoS », « smol-toml ... DoS ». @vercel/node 5.7.4 (devDependencies, mais fournit le runtime des fonctions api/).

**Recommandation** : Bumper @vercel/node (5.7.4 → 5.8.9 dispo) qui remonte undici/minimatch corrigés. Re-vérifier que les handlers api/*.ts compilent (types VercelRequest/VercelResponse). Si encore vulnérable, overrides undici >=6.24.0 / minimatch >=10.2.3.

<details><summary>Vérification indépendante</summary>

The finding is confirmed by direct code inspection.

1. package.json line 38: `"@vercel/node": "^5.7.4"` in devDependencies — installed version is 5.7.5 per node_modules/@vercel/node/package.json.

2. node_modules/@vercel/node/package.json shows `"undici": "5.28.4"` as a direct runtime dependency (in `dependencies`, not devDependencies). npm audit confirms undici 5.28.4 is installed at node_modules/undici/package.json.

3. npm audit reports multiple HIGH/moderate vulnerabilities on the installed undici 5.28.4:
   - GHSA-2mjp-6q6p-2qxm: HTTP Request/Response Smuggling (range <6.24.0) — moderate CVSS 6.5
   - GHSA-vrm6-8vpv-qv8q: Unbounded Memory Consumption in WebSocket (range <6.24.0) — HIGH CVSS 7.5
   - GHSA-v9p9-hfj2-hcw8: Unhandled Exception via invalid server_max_window_bits (range <6.24.0) — HIGH CVSS 7.5

4. node_modules/@vercel/python-analysis/node_modules/minimatch is at 10.1.1 (vulnerable range 10.0.0–10.2.2 for three ReDoS advisories with CVSS 7.5).

5. smol-toml at 1.5.2 (vulnerable range <1.6.1, moderate DoS).

6. All api/ handlers (api/claude.ts line 1, api/transcribe.ts line 1, api/gemini.ts, api/health.ts line 1) import from `@vercel/node` and run as Vercel serverless functions — undici is live in the runtime execution path on Vercel, not merely a build-time tool. These functions process health data (kinésithérapie/physio), making the smuggling vulnerability particularly concerning in the HDS/RGPD context.

7. No overrides, resolutions, or pnpm.overrides exist in package.json to pin safe versions.

8. @vercel/node 5.8.9 is available (confirmed via `npm show @vercel/node versions`) and should resolve the bundled undici and minimatch versions. The npm audit fix suggestion of v4.0.0 is a known artifact — v5.8.x is the correct upgrade path within the current major.

The finding is real, the vulnerable packages are installed and active at runtime on Vercel, and no mitigations are in place.

</details>

---

### coh-1 — App.tsx est un composant monolithique de ~4480 lignes (5,6x la limite projet de 800)
*Cohérence & conventions · effort L (chantier) · régression : moyen · fichiers : `src/App.tsx`*

**Preuve** : src/App.tsx : fonction `function App()` ligne 147 jusqu'à `export default App` ligne ~4625, soit ~4480 lignes dans un seul composant. `grep -c 'useState|useEffect|useCallback|useMemo'` = 101 hooks ; ~79 fonctions inline (`const x = (async )?(`). La règle projet (common-coding-style.md) impose « 200-400 lignes typique, 800 max » et « Functions are small (<50 lines) ».

**Recommandation** : Extraire par domaine : (1) les helpers purs hors-composant déjà identifiables (parseFrDate ligne 1429, calculs d'EVN/timeline lignes 1279-1457, génération markdown évolution lignes 3854-3933) vers src/utils/ ; (2) les sous-vues (dashboard, wizard, vue patient) en composants dédiés ; (3) la logique de sync/réparation docs (lignes 400-422) vers un hook. Cibler des fichiers <800 lignes. À faire incrémentalement pour limiter le risque.

<details><summary>Vérification indépendante</summary>

The finding is fully confirmed by direct code inspection. src/App.tsx has 4627 total lines; the `function App()` body runs from line 147 to `export default App` at line 4627 — 4480 lines, 5.6x the project's stated 800-line maximum (common-coding-style.md). Key evidence: (1) 101 occurrences of useState/useEffect/useCallback/useMemo in one file; (2) `parseFrDate` is defined as a pure helper inside the component at line 1429, yet is also duplicated independently in src/utils/letterPrompts.ts:442, src/utils/letterZonePrompts.ts:50, src/components/ScoreEvolutionChart.tsx:53, and src/components/EvolutionChart.tsx:29 — a clear sign it was never extracted; (3) the document repair logic (lines 383–447) is a long useCallback that should live in a dedicated hook; (4) the markdown generation for the evolution report (lines 3851–3939+) is ~90 lines of pure data transformation inlined directly in the JSX render path. The component violates every part of the project's own coding style rules: "200-400 lines typical, 800 max", "Functions are small (<50 lines)", and "High cohesion, low coupling". This is a genuine, significant maintainability and cohesion problem, not a false positive.

</details>

---

## Observations MEDIUM / LOW / INFO (par dimension)

*Non contre-vérifiées par un second agent (le budget de vérification a porté sur les critiques/élevés). À traiter en phase de nettoyage.*

### Sécurité serverless (api/)

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | sec-api-4 | getClientIp prend le 1er X-Forwarded-For (spoofable) → limite IP anonyme contournable | S | faible | api/_ratelimit.ts |
| 🟡 | sec-api-5 | Fuite d'infos : messages d'erreur bruts upstream/internes renvoyés au client | M | faible | api/_handler.ts<br>api/claude.ts<br>api/gemini.ts<br>api/admin-stats.ts<br>api/create-checkout-session.ts<br>api/transcribe.ts |
| 🟡 | sec-api-6 | Helpers de robustesse définis mais jamais utilisés : withHandler et validateEnv sont du code mort | S | faible | api/_handler.ts<br>api/_env.ts<br>api/stripe-webhook.ts |
| 🟡 | sec-api-7 | Webhook Stripe : idempotence fail-open + plan downgradé par défaut sur price inconnu | S | faible | api/stripe-webhook.ts |
| 🟡 | sec-api-8 | Pas de plafond sur la taille/nombre de documents et la longueur des prompts (claude/gemini) | M | faible | api/claude.ts<br>api/gemini.ts |
| 🔵 | sec-api-9 | admin-stats : pas de CORS sur OPTIONS échouées + rate-limit admin sur IP uniquement | S | faible | api/admin-stats.ts |

<details><summary><b>sec-api-4</b> — getClientIp prend le 1er X-Forwarded-For (spoofable) → limite IP anonyme contournable</summary>

- **Preuve** : api/_ratelimit.ts:155-159 `getClientIp` retourne `fwd.split(',')[0]?.trim()` — le PREMIER élément de X-Forwarded-For, qui est entièrement contrôlé par le client (l'entête peut contenir `X-Forwarded-For: <ip arbitraire>, <vraie ip Vercel>`). Un attaquant anonyme fait tourner l'IP à chaque requête pour échapper au fallback IP (perIp 10-15/min). Combiné à sec-api-3, le rate-limit est globalement contournable.
- **Recommandation** : Sur Vercel, utiliser l'entête de confiance fourni par la plateforme (`x-real-ip` ou `x-vercel-forwarded-for`) plutôt que le 1er XFF, ou prendre la valeur la plus à droite du XFF (celle injectée par le proxy de confiance). Ne jamais faire confiance au leftmost XFF.

</details>

<details><summary><b>sec-api-5</b> — Fuite d'infos : messages d'erreur bruts upstream/internes renvoyés au client</summary>

- **Preuve** : Renvoi direct de `err.message` ou du corps d'erreur du provider vers le client : _handler.ts:14 `res.status(500).json({ error: message })`; claude.ts:247 `error: message`; gemini.ts:259 `res.status(apiRes.status).json({ error: errorMessage })` et l.251 expose jusqu'à 1000 chars du corps d'erreur Vertex (`body.slice(0, 1000)`); admin-stats.ts:202; create-checkout-session.ts:76 (message Stripe brut); transcribe.ts:261/289. Ces messages peuvent contenir des détails d'infra (endpoints, IDs projet GCP, raisons d'auth) utiles à un attaquant.
- **Recommandation** : Renvoyer un message générique + un code d'erreur au client, et logger le détail côté serveur uniquement (console.error). Réutiliser le helper withHandler après l'avoir corrigé. Ne jamais relayer le corps d'erreur d'un provider tiers tel quel.

</details>

<details><summary><b>sec-api-6</b> — Helpers de robustesse définis mais jamais utilisés : withHandler et validateEnv sont du code mort</summary>

- **Preuve** : grep sur api/*.ts : aucune importation de `withHandler` (_handler.ts) ni de `validateEnv` (_env.ts) en dehors de leur fichier de définition. Conséquence : la validation d'env documentée dans _env.ts:4-10 (ex. webhook exige STRIPE_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY) ne s'exécute JAMAIS. stripe-webhook.ts:5,9,22 utilise des assertions non-null `process.env.STRIPE_WEBHOOK_SECRET!` sans garde : si la var manque, `webhookSecret` vaut undefined et constructEvent échouera de façon opaque au lieu d'un échec explicite au boot.
- **Recommandation** : Câbler validateEnv('webhook'|'claude'|...) en tête de chaque handler concerné, et envelopper les handlers avec withHandler (après correction de la fuite d'erreur, cf sec-api-5), ou supprimer ces fichiers s'ils sont abandonnés. Ne pas laisser de garde-fous de sécurité non branchés.

</details>

<details><summary><b>sec-api-7</b> — Webhook Stripe : idempotence fail-open + plan downgradé par défaut sur price inconnu</summary>

- **Preuve** : api/stripe-webhook.ts:38-45 : sur erreur d'insertion dans stripe_events autre que doublon (`23505`), le code logge et continue (`fail-open`, l.43-44) → en cas de panne DB, l'événement peut être retraité plusieurs fois. l.54-55 et 71-72 : `const plan = PLAN_BY_PRICE[priceId] ?? 'basique'` — si Stripe renvoie un priceId non mappé (nouveau tarif, changement d'ID), l'utilisateur est silencieusement rétrogradé à 'basique' malgré un abonnement actif payé.
- **Recommandation** : Pour l'idempotence, en cas d'erreur DB non-doublon répondre 500 pour que Stripe rejoue plus tard plutôt que de traiter sans dédup. Pour le mapping plan, ne PAS retomber sur 'basique' silencieusement : logger une alerte et conserver le plan existant (ou refuser) si le priceId est inconnu.

</details>

<details><summary><b>sec-api-8</b> — Pas de plafond sur la taille/nombre de documents et la longueur des prompts (claude/gemini)</summary>

- **Preuve** : claude.ts:133-156 itère sur `documents[]` (base64 PHI) sans limite de nombre ni de taille, et n'impose aucune borne sur la longueur de userPrompt/systemPrompt (l.103-113). gemini.ts:199-206 idem : `for (const doc of documents) parts.push({ inline_data: { mime_type: doc.mimeType, data: doc.data } })` sans cap. Seul transcribe.ts:212 impose une limite de taille (25 Mo). Un appelant authentifié (ou forgeant un sub, cf sec-api-3) peut envoyer des payloads énormes → coûts LLM massifs et risque OOM/timeout.
- **Recommandation** : Borner explicitement : taille max du body, nombre max de documents, taille base64 max par document, longueur max de userPrompt/systemPrompt. Rejeter en 413/400 au-delà. Valider doc.mimeType contre une whitelist avant de le transmettre (gemini transmet mimeType tel quel).

</details>

<details><summary><b>sec-api-9</b> — admin-stats : pas de CORS sur OPTIONS échouées + rate-limit admin sur IP uniquement</summary>

- **Preuve** : admin-stats.ts:16-21 appelle rateLimit avec `userId: null` → la limite admin est toujours per-IP (30/min) même pour un admin authentifié, et le bucket admin (perUser 60) n'est jamais atteint puisque userId est forcé à null. L'auth admin elle-même est correcte (getUser réel l.42 + whitelist l.44), mais le rate-limit ne distingue pas les appelants derrière une même IP/CGNAT. Mineur car endpoint admin à faible trafic.
- **Recommandation** : Passer `userId: extractUserId(req)` (ou user.id après vérification) à rateLimit pour segmenter correctement, et confirmer que les emails admin en dur (l.6) sont bien la stratégie voulue à long terme (préférer un flag is_admin en DB).

</details>

### Sécurité côté client

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | sec-client-2 | Cache de transcription clinique (PHI) en localStorage jamais effacé | S | faible | src/components/VoiceDictation.tsx |
| 🔵 | sec-client-3 | Accès admin gardé par une allowlist d'emails en dur côté client | M | faible | src/pages/AdminPage.tsx<br>src/main.tsx |
| 🔵 | sec-client-4 | Incohérence d'information patient : 'aucun audio conservé' alors que les blobs audio persistent en IndexedDB | S | faible | src/pages/PatientInfoPage.tsx<br>src/utils/vocalRecoveryDB.ts |
| ⚪ | sec-client-5 | Bonnes pratiques confirmées : secrets serveur hors bundle, pas de XSS, clés IA proxifiées | S | nul | src/lib/supabase.ts<br>src/utils/claudeClient.ts<br>src/utils/geminiClient.ts<br>src/utils/claudeSecure.ts<br>src/utils/pseudonymize.ts<br>src/lib/posthog.ts<br>src/main.tsx |

<details><summary><b>sec-client-2</b> — Cache de transcription clinique (PHI) en localStorage jamais effacé</summary>

- **Preuve** : src/components/VoiceDictation.tsx:13 `const CACHE_KEY = 'voice_dictation_cache'` ; :25-28 `saveCache` écrit `localStorage.setItem(CACHE_KEY, JSON.stringify({ text, bilanType, timestamp }))` où `text` est la transcription brute de la dictée (contenu clinique = PHI). Aucun `removeItem(CACHE_KEY)` n'existe (grep voice_dictation_cache|removeItem dans le fichier = seulement set/get). Le texte clinique persiste donc indéfiniment en clair dans localStorage, sans expiration ni effacement après usage/discard/déconnexion.
- **Recommandation** : Effacer le cache (`localStorage.removeItem('voice_dictation_cache')`) dès que la transcription a été consommée (onFill appliqué) ou explicitement abandonnée, et l'inclure dans la purge wipeLocalPHI() de la déconnexion (cf. sec-client-1). Ajouter une expiration TTL courte lue dans loadCache() (le `timestamp` est déjà stocké mais non utilisé pour invalider).

</details>

<details><summary><b>sec-client-3</b> — Accès admin gardé par une allowlist d'emails en dur côté client</summary>

- **Preuve** : src/pages/AdminPage.tsx:5 `const ADMIN_EMAILS = new Set(['elkamelelyes@gmail.com', 'arnaud.trilles@gmail.com'])` ; :229 `const isAdmin = user?.email && ADMIN_EMAILS.has(user.email)` ; :253 `if (!isAdmin) return <Screen403 />`. Le rendu et la décision d'afficher l'UID admin sont purement client : un utilisateur peut contourner le gate JS (DevTools/build modifié). La vraie protection doit être côté serveur sur /api/admin-stats (AdminPage.tsx:238 envoie bien un Bearer token), mais l'allowlist en dur dans le bundle expose aussi les emails admin et crée un faux sentiment de sécurité côté client.
- **Recommandation** : Confirmer que /api/admin-stats revérifie l'autorisation admin côté serveur (ne pas se fier au gate client). Déplacer la notion d'admin vers un claim/role serveur (ex. table `admins` ou custom claim Supabase) plutôt qu'une liste d'emails en dur dans le bundle. Le gate client peut rester pour l'UX mais ne doit jamais être l'unique barrière.

</details>

<details><summary><b>sec-client-4</b> — Incohérence d'information patient : 'aucun audio conservé' alors que les blobs audio persistent en IndexedDB</summary>

- **Preuve** : src/pages/PatientInfoPage.tsx:57-58 affirme « L'enregistrement audio est transcrit en texte, puis supprimé immédiatement. Aucun audio n'est conservé après la séance. » Or src/utils/vocalRecoveryDB.ts persiste les blobs audio bruts dans IndexedDB ('physio_vocal') : :98 `saveRecovery` stocke `chunks[].blob` (audio WebM), :35-51 `VocalRecovery` conserve l'audio tant que status != post-transcription, et en cas d'erreur (status='error', :22) l'audio reste stocké. Le commentaire :26-33 confirme que le blob n'est droppé qu'après consolidation de la transcription — donc l'audio peut survivre à la séance (échec réseau/transcription).
- **Recommandation** : Soit aligner le texte patient (préciser que l'audio peut être conservé temporairement en local sur l'appareil du praticien à des fins de reprise en cas d'échec, et supprimé dès transcription réussie), soit garantir une purge déterministe des blobs audio (TTL court + nettoyage à la déconnexion via wipeLocalPHI). Vérifier que `deleteCompletedRecoveries`/purge est bien déclenchée et borner la durée de vie des recoveries en status 'error'/'recorded'.

</details>

<details><summary><b>sec-client-5</b> — Bonnes pratiques confirmées : secrets serveur hors bundle, pas de XSS, clés IA proxifiées</summary>

- **Preuve** : Seules les vars VITE_ (publiques) sont référencées côté client (grep import.meta.env = VITE_SUPABASE_*, VITE_POSTHOG_*, VITE_SENTRY_DSN, MODE) ; aucune ref à ANTHROPIC/STRIPE_SECRET/SUPABASE_SERVICE/AZURE/GCP/UPSTASH ; .env.local gitignored (git check-ignore exit=0, ls-files = not tracked). Aucun sink XSS (grep dangerouslySetInnerHTML|innerHTML|document.write|eval = vide). claudeClient.ts:32-48 et geminiClient.ts:23-38 : `_apiKey` non utilisé, appel via /api/claude|/api/gemini avec authHeaders() Bearer. claudeSecure.ts:96-100 : scrub final nom/prénom → [PATIENT] avant envoi. posthog.ts:16 `disable_session_recording: true` ; main.tsx:16-18 Sentry `maskAllText:true, blockAllMedia:true, replaysSessionSampleRate:0`.
- **Recommandation** : Maintenir ces garde-fous. Documenter la règle « jamais de var non-VITE_ référencée côté client » et « session-replay PostHog/Sentry interdit sans DPA HDS + masquage strict » dans le CLAUDE.md projet pour éviter toute régression future.

</details>

### Conformité HDS / RGPD / nLPD

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | retention-1 | Module de retention present mais jamais branche — aucune purge | M | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/retention.ts |
| 🟡 | pii-1 | Generation de courriers contourne le wrapper securise | M | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/components/letters/LetterGenerator.tsx<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/pseudonymize.ts |
| 🟡 | pii-2 | Identite patient en clair dans les journaux d audit synchronises (patient_key) | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/supabase/migrations/001_initial_schema.sql<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/claudeSecure.ts |
| 🟡 | audit-1 | Aucun journal des acces en lecture aux dossiers patients | M | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/supabase/migrations/001_initial_schema.sql<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/scripts/supabase-plans.sql |
| 🟡 | transfer-1 | Audio brut (noms prononces) envoye a Azure avant tout scrubbing | M | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/api/transcribe.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/voiceBilanClient.ts |
| 🔵 | authz-1 | Whitelist admin en dur dupliquee client et serveur | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/api/admin-stats.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/pages/AdminPage.tsx<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/planGating.ts |
| ⚪ | info-1 | Mesures de protection effectivement en place (constats positifs) | S | nul | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/posthog.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/claudeClient.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/api/_auth.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/lib/documentStorage.ts |

<details><summary><b>retention-1</b> — Module de retention present mais jamais branche — aucune purge</summary>

- **Preuve** : retention.ts:16-17 'Aucun composant ne l utilise actuellement'. listExpiredPatients (20 ans FR / mineur 28 ans) jamais appele : aucune limite de conservation effective (RGPD art 5.1.e, art R.1112-7 CSP).
- **Recommandation** : Brancher le module : UI dossiers expires avec purge validee + job pg_cron de signalement. Tracer la duree au registre de traitement.

</details>

<details><summary><b>pii-1</b> — Generation de courriers contourne le wrapper securise</summary>

- **Preuve** : pseudonymize.ts remplace nom/prenom par placeholders puis rehydrateText cote client (correct), mais LetterGenerator.tsx appelle callClaude directement, contournant callClaudeSecure (scrub de defense en profondeur + audit ai_call_audit) ; les champs libres ne reposent que sur le scanner heuristique piiScanner acquittable manuellement.
- **Recommandation** : Passer la generation de courriers par callClaudeSecure (scrub final + audit) et empecher l acquittement aveugle de PII dans les champs libres.

</details>

<details><summary><b>pii-2</b> — Identite patient en clair dans les journaux d audit synchronises (patient_key)</summary>

- **Preuve** : 001_initial_schema.sql:198,211 ai_call_audit et letter_audit stockent patient_key text = 'NOM Prenom' en clair ; claudeSecure passe patientKey: patient.patientKey a l audit. Ces tables censees prouver la pseudonymisation contiennent l identite nominative, synchronisee sur Supabase non-HDS.
- **Recommandation** : Stocker un identifiant pseudonyme (hash sale du patientKey, ou patient_id UUID) dans l audit.

</details>

<details><summary><b>audit-1</b> — Aucun journal des acces en lecture aux dossiers patients</summary>

- **Preuve** : 001_initial_schema.sql:193-223 seuls letter_audit et ai_call_audit existent (generations IA), pas les consultations. Aucun mecanisme ne journalise qui a consulte/exporte quel dossier (art 32 RGPD + HDS), critique pour le forfait Cabinet multi-utilisateurs (supabase-plans.sql).
- **Recommandation** : Mettre en place un journal d acces (logs Supabase ou table access_log) pour exports/consultations sensibles avant d activer le partage en organisation.

</details>

<details><summary><b>transfer-1</b> — Audio brut (noms prononces) envoye a Azure avant tout scrubbing</summary>

- **Preuve** : Le scrubbing (scrubTranscription) n agit qu APRES la transcription sur le texte ; l audio brut (contenant potentiellement le nom du patient prononce) est poste tel quel a Azure OpenAI (transcribe.ts:224-235 form.append('file')). Azure France Central HDS (transcribe.ts:24) attenue mais la minimisation art 5.1.c est impossible sur l audio.
- **Recommandation** : Documenter le flux au registre + notice patient, confirmer contractuellement le DPA Azure HDS et la non-retention de l audio.

</details>

<details><summary><b>authz-1</b> — Whitelist admin en dur dupliquee client et serveur</summary>

- **Preuve** : admin-stats.ts:6 ADMIN_EMAILS code en dur, duplique dans AdminPage.tsx:5 et planGating.ts:4. Controle serveur correct (admin-stats.ts:42-44 getUser+whitelist) mais usage de service_role (l.50) qui bypasse la RLS, avec whitelist bundlee cote client.
- **Recommandation** : Centraliser la whitelist admin en variable d env serveur unique ; documenter l acces admin aux donnees agregees au registre et garantir l absence d exposition nominative par admin-stats.

</details>

<details><summary><b>info-1</b> — Mesures de protection effectivement en place (constats positifs)</summary>

- **Preuve** : posthog.ts session replay off + maskAllInputs + autocapture off + host EU + opt-out ; claudeClient.ts:58-60 envoie d.data (version masquee) ; api/_auth.ts:9-31 extractUserId decode sans verif crypto mais cantonne au rate-limit ; documentStorage.ts bucket prive patient-docs RLS par userId, paths deterministes ; Vertex europe-west9.
- **Recommandation** : Conserver ces garde-fous ; documenter extractUserId comme non-utilise pour l authz, getUser restant l unique source d autorisation.

</details>

### Conformité Dispositif Médical

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | DM-5 | BilanAnalyseIA présente la sortie comme un diagnostic clinique gradué (barres de probabilité, prise en charge), renforçant la finalité DM | M | faible | src/components/BilanAnalyseIA.tsx |
| 🔵 | DM-6 | Garde-fou termes interdits du compte rendu : détection non bloquante (console.warn uniquement) | S | faible | src/utils/compteRendu.ts |

<details><summary><b>DM-5</b> — BilanAnalyseIA présente la sortie comme un diagnostic clinique gradué (barres de probabilité, prise en charge), renforçant la finalité DM</summary>

- **Preuve** : BilanAnalyseIA.tsx:354 `<h4>Diagnostic principal</h4>` + L359 affichage `analyse.diagnostic.titre` sous label « Hypothèse retenue » ; L382 `Probabilité estimée : {h.probabilite}%` + L384 barre de progression `width: ${h.probabilite}%` ; L402 `<h4>Prise en charge suggérée</h4>` avec phases datées. La finalité revendiquée par l'UI (diagnostic gradué + plan) est ce qui qualifie un DM (MDR Art. 2(1)) ; le disclaimer L455 « à titre indicatif... ne remplace pas le jugement clinique » ne change pas la fonction effective.
- **Recommandation** : Si la branche live bascule vers Niveau1 (DM-3), cette UI disparaît avec le composant. Sinon, supprimer les libellés « Diagnostic principal / Hypothèse retenue », les pourcentages et barres de probabilité, et le titre « Prise en charge suggérée » au profit d'une présentation documentaire neutre sans hiérarchisation chiffrée.

</details>

<details><summary><b>DM-6</b> — Garde-fou termes interdits du compte rendu : détection non bloquante (console.warn uniquement)</summary>

- **Preuve** : compteRendu.ts:182-189 définit COMPTE_RENDU_FORBIDDEN_TERMS (probabilité, je recommande, je suggère, (il|elle) s'agirait, orient... vers un/le/une, suspicion de) et L191-198 detectForbiddenTerms. Mais à la consommation, compteRendu.ts:924-928 : `for (const t of textsToScan) { const hits = detectForbiddenTerms(t); if (hits.length > 0) { console.warn('[compteRendu] termes interdits détectés', ...) } }` — la sortie est retournée telle quelle (L931 `return parsed`) même si un terme interdit (ex. « suspicion de », « probabilité ») est détecté. Le garde-fou hors-DM n'a aucun effet bloquant.
- **Recommandation** : Sur détection d'un terme interdit dans un champ libre, soit régénérer avec instruction de correction, soit nettoyer/rejeter le champ fautif, soit a minima remonter l'incident (audit) plutôt qu'un simple console.warn invisible en production. Un garde-fou réglementaire doit empêcher la sortie non conforme, pas seulement la logger.

</details>

### Bugs cœur (App, hooks, state)

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | bug-3 | Fuite d'AudioContext : créé à chaque enregistrement, jamais close() | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/components/VoiceMic.tsx |
| 🔵 | bug-4 | setTimeout de fermeture de toast sans cleanup ni garde de montage | S | nul | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/hooks/useToast.ts |
| ⚪ | bug-5 | uploadInFlightRef utilisé dans un effet avant sa déclaration (ordre fragile) | S | nul | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/App.tsx |

<details><summary><b>bug-3</b> — Fuite d'AudioContext : créé à chaque enregistrement, jamais close()</summary>

- **Preuve** : VoiceMic.tsx:167 `const ctx = new AudioContext()` (variable locale dans start). stopAll (VoiceMic.tsx:145-151) arrête uniquement les tracks et met analyserRef/mediaRef à null ; aucun appel à `ctx.close()`. `ctx` n'étant pas stocké dans une ref, il devient inaccessible après start et ne peut jamais être fermé. Le cleanup d'unmount `useEffect(() => () => stopAll(), [stopAll])` (VoiceMic.tsx:153) ne ferme donc pas non plus le contexte.
- **Recommandation** : Stocker le contexte dans une ref (ex. `audioCtxRef.current = ctx`) et appeler `await audioCtxRef.current?.close()` dans stopAll. Les navigateurs limitent le nombre d'AudioContext concurrents (~6) ; après plusieurs dictées la création finit par lever et bloque la dictée.

</details>

<details><summary><b>bug-4</b> — setTimeout de fermeture de toast sans cleanup ni garde de montage</summary>

- **Preuve** : useToast.ts:25-27 — `setTimeout(() => { setToasts(prev => prev.filter(t => t.id !== id)) }, 5000)` planifié dans showToast sans `clearTimeout` à l'unmount ni garde isMounted. Si le composant hôte se démonte dans les 5 s, le setState s'exécute sur un composant démonté (avertissement React) et le timer n'est jamais annulé.
- **Recommandation** : Conserver les ids de timers dans une ref et les clear dans un cleanup `useEffect(() => () => timers.forEach(clearTimeout), [])`, ou utiliser un effet par toast. Impact réel faible car useToast vit dans la racine App toujours montée, d'où la sévérité LOW.

</details>

<details><summary><b>bug-5</b> — uploadInFlightRef utilisé dans un effet avant sa déclaration (ordre fragile)</summary>

- **Preuve** : App.tsx:308 — `uploadInFlightRef` référencé à l'intérieur d'un useEffect, alors que la ref n'est déclarée qu'à App.tsx:779. Runtime-safe car le corps de l'effet s'exécute après l'évaluation complète du corps du composant (la ref est donc initialisée au moment où l'effet tourne), mais l'ordre textuel use-before-declare nuit à la lisibilité et est fragile si la logique est extraite/réordonnée.
- **Recommandation** : Remonter la déclaration `const uploadInFlightRef = useRef(...)` au-dessus de l'effet qui la consomme, pour aligner ordre textuel et ordre logique.

</details>

### Bugs sync offline-first

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | sync-4 | Mécanisme fromSync fragile face au batching React : risque de push perdu (cloud en retard) ou d'écho-loop d'écrasement | M | moyen | src/hooks/useSync.ts |
| 🟡 | sync-5 | ensurePatient utilise .single() — jette si des doublons patient existent déjà en cloud, bloquant toute la sync du store | S | faible | src/lib/syncEngine.ts |
| 🟡 | sync-6 | Fingerprint de note basé sur numSeance recalculé (count) — divergence/collision possible entre appareils ou après suppression | M | moyen | src/lib/syncEngine.ts<br>src/App.tsx |
| 🟡 | sync-7 | reconcileUpload des documents écrit storage_path:null systématiquement — efface le pointeur Storage et casse la récupération lazy du blob | S | faible | src/hooks/useSync.ts<br>src/lib/syncEngine.ts |
| 🔵 | sync-8 | Le timer de debounce ne s'exécute pas au unmount/refresh — les éditions dans la fenêtre de 3s ne sont pas flushées vers le cloud | M | faible | src/hooks/useSync.ts |

<details><summary><b>sync-4</b> — Mécanisme fromSync fragile face au batching React : risque de push perdu (cloud en retard) ou d'écho-loop d'écrasement</summary>

- **Preuve** : useSync.ts:188-205 setAllFromCloud ajoute toutes les clés à fromSync.current puis appelle les 12 setters. useSync.ts:320-449 : pour chaque store, `if (changed && !fromSync.has(k)) push; else fromSync.delete(k)`. Ce protocole suppose que l'effet ongoing re-fire exactement une fois et observe `ref !== prev` pour CHAQUE store flaggé. Avec le batching React 18, plusieurs setters peuvent être coalescés en un seul re-render : un store dont la référence n'a pas changé (cloud == local) n'entrera pas dans la branche `if` mais le `else fromSync.delete(k)` consomme quand même le flag — fragile si l'ordre/échéance des renders diffère. Inversement, si un setter ne déclenche pas de changement de référence détecté, le flag reste collé et le PROCHAIN edit réel de ce store est avalé (`fromSync.has(k)` vrai) → la modif locale n'est jamais poussée au cloud (perte cloud silencieuse).
- **Recommandation** : Remplacer le flag par sentinelle par une comparaison de contenu (hash/fingerprint du dernier état poussé) ou par un marqueur attaché à la donnée (ex: provenance). À minima, ne consommer le flag d'un store que lorsque ce store est effectivement passé par la branche de détection de changement, et logger un warning si un flag survit > 1 cycle.

</details>

<details><summary><b>sync-5</b> — ensurePatient utilise .single() — jette si des doublons patient existent déjà en cloud, bloquant toute la sync du store</summary>

- **Preuve** : syncEngine.ts:225-228 `query = dateNaissance ? query.eq('date_naissance', dateNaissance) : query.is('date_naissance', null); const { data: existing } = await query.limit(1).single()`. `.single()` de Supabase renvoie une erreur (et `data=null`) si 0 OU >1 ligne. Les commentaires mêmes du fichier (lignes 49-55, 69) reconnaissent que des doublons patient ont historiquement été créés par d'anciens bugs de normalisation. Si deux lignes patient (même nom/prenom/dob, ex. doublon legacy non encore dédupé) matchent, `.single()` met error → existing est falsy → on tombe dans l'INSERT (syncEngine.ts:237) qui crée un 3e doublon, ou l'erreur remonte. Le `.limit(1)` ne protège pas : .single() vérifie le count, pas le retour tronqué. Comme ensurePatient est awaité en série dans ensurePatients (useSync.ts:309-318) avant chaque replaceStore, un throw ici (non catché à ce niveau) interrompt la fonction de push du store.
- **Recommandation** : Utiliser `.maybeSingle()` (tolère 0) et surtout récupérer la liste puis prendre `[0]` explicitement (`.limit(1)` sans `.single()`), pour ne jamais jeter sur des doublons préexistants. Combiner avec une contrainte UNIQUE (practitioner_id, nom, prenom, date_naissance) côté schéma + onConflict pour empêcher la création de nouveaux doublons.

</details>

<details><summary><b>sync-6</b> — Fingerprint de note basé sur numSeance recalculé (count) — divergence/collision possible entre appareils ou après suppression</summary>

- **Preuve** : syncEngine.ts:77/812-813 noteFp = `${npFp(nom,prenom)}|${dateSeance}|${numSeance}|${bilanType}`. Or numSeance n'est pas une clé stable : App.tsx:1057 `numSeance = String(getPatientNotes(patKey).filter(...).length + 1)` — c'est un compteur dérivé de l'état LOCAL au moment de la création. Deux appareils créant chacun une note le même jour pour le même patient/zone produiront tous deux numSeance='1' à la même dateSeance (dateSeance = date FR sans heure, App.tsx:1051 `toLocaleDateString('fr-FR')`) → même fingerprint → mergeWithLocalDocs/dedup considèrent les deux notes comme identiques et en SUPPRIME une (perte de la note de séance de l'autre appareil). Inversement, supprimer une note décale les numSeance des suivantes côté local mais pas côté cloud → divergence des fingerprints et doublons à la sync suivante.
- **Recommandation** : Inclure un identifiant réellement stable et unique dans le fingerprint des notes (ex: un uuid de création généré une seule fois, persisté et synchronisé), au lieu de dateSeance (sans heure) + numSeance (compteur). Ne jamais dériver une clé de déduplication d'un compteur d'ordre recalculable.

</details>

<details><summary><b>sync-7</b> — reconcileUpload des documents écrit storage_path:null systématiquement — efface le pointeur Storage et casse la récupération lazy du blob</summary>

- **Preuve** : useSync.ts:150-159 reconcileUpload (et useSync.ts:435-443 ongoing docs sync) poussent les patient_documents avec `storage_path: null` en dur, alors que mergeWithLocalDocs prend soin de préserver `d.storagePath` (syncEngine.ts:869, 871-872) comme autorité de récupération du blob. Conséquence : dès qu'un store docs est 'unioned' ou modifié, replaceStore réécrit toutes les lignes patient_documents avec storage_path=NULL, donc au prochain downloadAll (syncEngine.ts:732) `storagePath` revient undefined et DossierDocuments.tsx:152 `downloadDocBlob(doc.storagePath)` ne peut plus récupérer le binaire sur un appareil qui n'a pas la copie locale — document de santé devenu irrécupérable jusqu'à un 'Réparer'. Le backfill (App.tsx:317-320) re-uploade ensuite et re-patche, mais il y a une fenêtre de perte et une dépendance à un effet qui peut ne pas re-fire si data absent.
- **Recommandation** : Propager d.storagePath au lieu de null dans reconcileUpload (useSync.ts:157) et dans l'ongoing docs sync (useSync.ts:441), exactement comme uploadAll le fait déjà (syncEngine.ts:511 `storage_path: d.storagePath || null`). Le path est déterministe et préservé par le merge — l'écraser à null est une régression.

</details>

<details><summary><b>sync-8</b> — Le timer de debounce ne s'exécute pas au unmount/refresh — les éditions dans la fenêtre de 3s ne sont pas flushées vers le cloud</summary>

- **Preuve** : useSync.ts:460-466 `const timer = setTimeout(async () => { for (const fn of changed) await fn() }, DEBOUNCE_MS); return () => clearTimeout(timer)`. Le cleanup annule purement le timer : si l'utilisateur ferme/rafraîchit l'onglet ou navigue dans les 3s suivant une modif, le push cloud est perdu pour ce cycle. La protection existe au boot (UNION mergeWithLocalDocs + reconcileUpload, useSync.ts:260-277) qui rattrape au prochain démarrage tant que la donnée reste locale — donc pas de perte définitive — mais le cloud reste en retard et un autre appareil ne voit pas la modif jusqu'au prochain boot de l'appareil source. Aucun flush sur beforeunload/visibilitychange.
- **Recommandation** : Ajouter un flush best-effort sur `visibilitychange`/`pagehide` (exécuter les fn() en attente) en complément du rattrapage au boot, ou réduire la dépendance au boot en gardant une file de pushes persistée. Documenter que le cloud peut accuser jusqu'à 3s + durée hors-ligne de retard.

</details>

### Sûreté de typage

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | type-3 | mergeRedFlags : clés externes arbitraires écrites dans un type fermé via double cast | S | faible | src/components/bilans/bilanSections.tsx |
| 🟡 | type-4 | useSpeechRecognition : `any` sur la ref et l'event + `@ts-ignore` sur l'API Web Speech | S | faible | src/hooks/useSpeechRecognition.ts |
| 🟡 | type-5 | BodySilhouette : props et state typés `any` (data clinique non typée) | S | faible | src/components/BodySilhouette.tsx<br>src/components/StaticBodyVisual.tsx |
| 🟡 | type-6 | Tableaux IA/persistance validés seulement par Array.isArray, éléments non vérifiés | M | faible | src/utils/voiceBilanClient.ts<br>src/utils/banqueExercices.ts |
| 🔵 | type-7 | Ref impérative stockée sur `window` via `as unknown as Record<string, unknown>` | S | moyen | src/App.tsx |
| ⚪ | type-8 | Accès indexés non vérifiés : `noUncheckedIndexedAccess` désactivé | L | moyen | tsconfig.app.json |

<details><summary><b>type-3</b> — mergeRedFlags : clés externes arbitraires écrites dans un type fermé via double cast</summary>

- **Preuve** : src/components/bilans/bilanSections.tsx:224-229 — `const base = emptyRedFlags() as unknown as Record<string, string>; for (const [k, v] of Object.entries(raw ?? {})) { base[k] = ... } return base as unknown as RedFlagsState`. La boucle écrit n'importe quelle clé `k` venant de `raw` (Record<string, unknown> externe) dans l'objet, puis le re-cast `as unknown as RedFlagsState` prétend que c'est un RedFlagsState propre. Aucune whitelist des clés connues : des clés inconnues polluent l'état typé sans erreur de compilation. Même schéma lignes 248-250, 383-387, 483-488 pour Yellow/BlueBlack flags.
- **Recommandation** : N'écrire que les clés faisant partie de `RedFlagsState` : `if (k in base) base[k as keyof RedFlagsState] = ...`. Évite la pollution et permet de supprimer le double cast (utiliser un type `Record<keyof RedFlagsState, string>`).

</details>

<details><summary><b>type-4</b> — useSpeechRecognition : `any` sur la ref et l'event + `@ts-ignore` sur l'API Web Speech</summary>

- **Preuve** : src/hooks/useSpeechRecognition.ts:5 `const recognitionRef = useRef<any>(null)`, :50 `// @ts-ignore`, :51 `window.SpeechRecognition || window.webkitSpeechRecognition`, :73 `recognition.onresult = (event: any) => {`. L'event est ensuite déréférencé (`event.resultIndex`, `event.results[i]`, `result[0].transcript`, ligne 76-79) sans aucun typage : toute faute de frappe sur ces accès passe la compilation. Le `@ts-ignore` masque l'absence de déclaration de type pour l'API.
- **Recommandation** : Ajouter une déclaration minimale (`interface Window { SpeechRecognition?: ...; webkitSpeechRecognition?: ... }` dans un .d.ts) ou installer `@types/dom-speech-recognition`. Typer la ref en `SpeechRecognition | null` et l'event en `SpeechRecognitionEvent`, supprimer le `@ts-ignore`.

</details>

<details><summary><b>type-5</b> — BodySilhouette : props et state typés `any` (data clinique non typée)</summary>

- **Preuve** : src/components/BodySilhouette.tsx:294 `onContextChange: (data: any) => void`, :297 `useState<Record<string, any>>({})`, :310 `updateZoneDetails = (field: string, value: any)`. La structure des zones est pourtant connue (cf. :305 `{ intensite, type, fondDouloureux, douleurNocturne, notes, drawing, saved }`). StaticBodyVisual.tsx:3 reçoit `zoneData: any`. Toute la donnée de douleur par zone circule sans contrat de type — les consommateurs n'ont aucune vérification.
- **Recommandation** : Définir `interface ZoneDetail { intensite: number; type: string; fondDouloureux: boolean; douleurNocturne: boolean; notes: string; drawing: string; saved: boolean }` et typer le state `Record<string, ZoneDetail>`, la prop `onContextChange: (data: Record<string, ZoneDetail>) => void`, et `value: ZoneDetail[keyof ZoneDetail]`.

</details>

<details><summary><b>type-6</b> — Tableaux IA/persistance validés seulement par Array.isArray, éléments non vérifiés</summary>

- **Preuve** : src/utils/voiceBilanClient.ts:533-540 — `parsed = JSON.parse(cleaned); if (!Array.isArray(parsed)) throw ...; return parsed` typé `NarrativeSection[]` : on vérifie que c'est un tableau mais jamais que chaque élément a `{id, titre, contenu: string}`. src/utils/banqueExercices.ts:36-37 `return Array.isArray(parsed) ? parsed : []` retourne `BanqueExerciceEntry[]` à partir d'éléments `any`, idem importBanqueJSON:154-156. Les éléments mal formés passent typés comme corrects.
- **Recommandation** : Valider la forme des éléments (Zod `z.array(narrativeSectionSchema)` / `z.array(banqueExerciceSchema)`), ou au minimum un `.filter` avec un prédicat de type qui ne garde que les éléments bien formés avant de retourner.

</details>

<details><summary><b>type-7</b> — Ref impérative stockée sur `window` via `as unknown as Record<string, unknown>`</summary>

- **Preuve** : src/App.tsx:4472 `if (handle) (window as unknown as Record<string, unknown>).__bilanSortieRef = handle`, puis 4503 et 4555 `const handle = (window as unknown as Record<string, unknown>).__bilanSortieRef as import('./components/BilanSortie').BilanSortieHandle | undefined`. Un handle React est stocké sur l'objet global via double cast puis re-casté à la lecture — aucune garantie de type, fuite mémoire potentielle (jamais nettoyé), et contournement du système de ref React.
- **Recommandation** : Remplacer par un `useRef<BilanSortieHandle | null>(null)` passé en prop `ref`, supprimant les casts et le state global muet.

</details>

<details><summary><b>type-8</b> — Accès indexés non vérifiés : `noUncheckedIndexedAccess` désactivé</summary>

- **Preuve** : tsconfig.app.json — `strict: true` présent (bien), mais ni `noUncheckedIndexedAccess` ni `exactOptionalPropertyTypes` (`grep noUncheckedIndexedAccess tsconfig*.json` → NOT SET). Conséquence : les nombreux accès indexés du code (ex App.tsx:2562 `(parsed.dbNotes as Array<{ patientKey: string }>)?.map`, accès `inters[inters.length - 1]` App.tsx:4501, `result[0].transcript` useSpeechRecognition.ts:79) sont typés non-`undefined` même quand l'index peut manquer, masquant des accès potentiellement undefined.
- **Recommandation** : Activer `noUncheckedIndexedAccess` (au moins évaluer le volume d'erreurs via `tsc --noEmit`). À faire de façon contrôlée car cela peut révéler beaucoup d'accès à durcir — chantier progressif.

</details>

### Performance

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | perf-3 | Aucune stratégie de chunking manuel — vendors mélangés au code applicatif | S | faible | vite.config.ts |
| 🟡 | perf-4 | posthog-js (~189 Ko brut) + Sentry replayIntegration chargés au boot synchrone | M | faible | src/main.tsx<br>src/lib/posthog.ts |
| 🟡 | perf-5 | Liste base patients : scans O(patients × enregistrements) non mémoïsés, sans virtualisation | M | faible | src/components/database/DatabasePage.tsx |
| 🔵 | perf-6 | claudeDevProxy() enregistré deux fois dans les plugins Vite | S | nul | vite.config.ts |
| 🔵 | perf-7 | pdfGenerator (jspdf + html2canvas) importé statiquement dans App | S | faible | src/App.tsx<br>src/utils/pdfGenerator.ts |

<details><summary><b>perf-3</b> — Aucune stratégie de chunking manuel — vendors mélangés au code applicatif</summary>

- **Preuve** : vite.config.ts:471-473 `build: { sourcemap: true }` — aucune option `rolldownOptions.output.manualChunks` ni `advancedChunks`. Le build émet le warning « Some chunks are larger than 500 kB » et regroupe React/react-dom/scheduler/zod/posthog-js + tout App.tsx + les 11 bilans dans un seul index-B5SCwEcV.js de 1,73 Mo. Conséquence : tout invalidé à chaque déploiement (cache navigateur), et zod (~251 Ko brut) + posthog-js (~189 Ko brut) ne sont pas isolés.
- **Recommandation** : Définir un manualChunks séparant les vendors stables (react/react-dom, supabase déjà split, zod) dans des chunks dédiés à hash stable, pour améliorer la mise en cache long-terme et réduire le chunk principal. Combiner avec perf-1/perf-2 qui sortent déjà les plus gros modules.

</details>

<details><summary><b>perf-4</b> — posthog-js (~189 Ko brut) + Sentry replayIntegration chargés au boot synchrone</summary>

- **Preuve** : src/main.tsx:7 `import { initPostHog } from './lib/posthog'` puis appel synchrone main.tsx:26 `initPostHog()` avant le premier render ; posthog.ts:1 `import posthog from 'posthog-js'` est un import statique (~189 Ko brut confirmés dans le chunk principal via sourcemap). De même main.tsx:9-23 `Sentry.init(...)` inclut `Sentry.replayIntegration({...})` exécuté au démarrage. Ces libs analytics/observabilité ne sont pas requises pour le premier paint.
- **Recommandation** : Charger posthog en différé : `const { default: posthog } = await import('posthog-js')` dans initPostHog, appelé après le premier render (ex. requestIdleCallback). Idem envisager le lazy-load de l'intégration Sentry replay (replayIntegration) qui n'est utile qu'en cas d'erreur. Gain : analytics hors du chemin critique du premier rendu.

</details>

<details><summary><b>perf-5</b> — Liste base patients : scans O(patients × enregistrements) non mémoïsés, sans virtualisation</summary>

- **Preuve** : src/components/database/DatabasePage.tsx:199-217 : pour CHAQUE patient rendu dans `grouped.get(letter)!.map(p => {...})`, on rescanne intégralement les tableaux globaux — l.208 `dbIntermediaires.filter(r => r.patientKey === p.key).length`, l.209 `dbNotes.filter(r => r.patientKey === p.key).length`, puis l.215-216 deux `.filter(...).map(...)` supplémentaires sur ces mêmes tableaux. Aucune mémoïsation (pas d'index Map pré-calculé), et la liste complète est rendue sans virtualisation (aucun react-window/react-virtual dans src/, vérifié par grep). Pour un kiné avec des centaines de patients, le coût est O(patients × enregistrements) à chaque render.
- **Recommandation** : Pré-calculer en amont (useMemo) des Map d'agrégats `patientKey -> {nBilans, nInter, nNotes, lastDate}` en une seule passe sur dbIntermediaires/dbNotes/db, puis les consommer en O(1) dans le map. Si le nombre de patients dépasse ~100-200, ajouter une virtualisation de liste.

</details>

<details><summary><b>perf-6</b> — claudeDevProxy() enregistré deux fois dans les plugins Vite</summary>

- **Preuve** : vite.config.ts:392-397 — le tableau plugins contient `claudeDevProxy(),` à la ligne 395 PUIS de nouveau `claudeDevProxy(),` à la ligne 397 (avec geminiDevProxy entre les deux). Le second enregistre un middleware `/api/claude` dupliqué et instancie un second client Anthropic en dev.
- **Recommandation** : Supprimer la ligne 397 dupliquée. Impact uniquement en dev (le proxy prod est dans api/), mais c'est un doublon clair de configuration à nettoyer.

</details>

<details><summary><b>perf-7</b> — pdfGenerator (jspdf + html2canvas) importé statiquement dans App</summary>

- **Preuve** : src/App.tsx:37 `import { generatePDF } from './utils/pdfGenerator'` (statique), pdfGenerator.ts:1-2 importe `jsPDF` et `html2canvas`. Le build code-splitte heureusement jspdf (400 Ko / 130 Ko gzip) et html2canvas (200 Ko / 47 Ko gzip) en chunks séparés (dist/assets/jspdf.es.min-*.js, html2canvas-*.js) car Rolldown les détecte comme gros, donc le bundle principal n'embarque que le wrapper pdfGenerator (53 Ko). Mais l'import statique force le préchargement de la chaîne au montage de App même si l'utilisateur ne génère jamais de PDF dans la session.
- **Recommandation** : Optionnel : passer generatePDF en import dynamique au moment de l'appel (comme perf-1) pour garantir que jspdf/html2canvas ne sont fetchés qu'à la première génération de PDF. Bénéfice plus faible que perf-1/perf-2 car déjà splittés, mais évite le preload réseau anticipé.

</details>

### Découpe App.tsx & gros fichiers

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | arch-app-1 | App.tsx : prompts système littéraux (~290 lignes) à extraire vers clinicalPrompt-pdf.ts | S | nul | src/App.tsx<br>src/utils/clinicalPrompt.ts |
| 🟡 | arch-app-4 | App.tsx : logique épisodes/clôtures de traitement (~200 lignes) à extraire en hook useTreatmentEpisodes | M | moyen | src/App.tsx |
| 🟡 | arch-app-7 | App.tsx : ~15 modals/popups inline (~650 lignes) à regrouper en composants dédiés | L | faible | src/App.tsx |
| 🟡 | arch-app-8 | App.tsx : blocs render note_seance / intermediaire / analyse_ia / evolution_ia / letter / bilan_sortie à extraire en screens | L | moyen | src/App.tsx |
| 🟡 | arch-app-9 | App.tsx : sortir le gros bloc d'état métier en hooks de domaine (useBilanState / usePatientState / usePdfPreviewState) | L | moyen | src/App.tsx |
| 🟡 | arch-pdf-1 | pdfGenerator.ts (2385 l.) : 4 générateurs indépendants à scinder par type de document | M | faible | src/utils/pdfGenerator.ts |
| 🔵 | arch-app-2 | App.tsx : 3 modules utils statiques (DEMO_DB, ErrorBoundary, LazyFallback, constantes) à sortir du fichier | S | nul | src/App.tsx |
| 🔵 | arch-prompt-1 | clinicalPrompt.ts (1172 l.) : builders de prompts par flux à scinder (déjà à frontières nettes) | M | nul | src/utils/clinicalPrompt.ts |
| 🔵 | arch-misc-1 | BilanCompteRendu.tsx & LetterGenerator.tsx : déjà bien structurés, scinder seulement les sous-composants en fichiers | M | nul | src/components/BilanCompteRendu.tsx<br>src/components/letters/LetterGenerator.tsx |

<details><summary><b>arch-app-1</b> — App.tsx : prompts système littéraux (~290 lignes) à extraire vers clinicalPrompt-pdf.ts</summary>

- **Preuve** : src/App.tsx:1768 `const PDF_BILAN_SYSTEM_PROMPT = \`Tu es un kinésithérapeute expérimenté…\`` ; :1815 `const PDF_SORTIE_SYSTEM_PROMPT = …` ; :1863 `const PDF_ANALYSE_SYSTEM_PROMPT = `Tu es un physiothérapeute / kinésithérapeute…`. Trois constantes string multi-lignes déclarées DANS le corps du composant App() (donc recréées à chaque render), totalisant ~150 lignes de contenu de prompt, plus leurs usages :1710/:2479.
- **Recommandation** : Déplacer les 3 constantes hors du composant vers un module dédié `src/utils/pdfSystemPrompts.ts` (ou les ajouter à clinicalPrompt.ts qui contient déjà buildPDFReportPrompt/buildSortiePDFPrompt). Les exporter comme `export const PDF_BILAN_SYSTEM_PROMPT = …` et importer dans App.tsx. Aucune dépendance sur le state/props du composant — copier-coller pur. Co-localise prompts+builders (déjà dans clinicalPrompt.ts) et retire la recréation de string à chaque render.

</details>

<details><summary><b>arch-app-4</b> — App.tsx : logique épisodes/clôtures de traitement (~200 lignes) à extraire en hook useTreatmentEpisodes</summary>

- **Preuve** : src/App.tsx:1202 `getClosureTimes` ; :1214 `isTreatmentClosed` ; :1249 `isPrescriptionCurrent` ; :1270 `getTreatmentEpisodes` ; :1313 `getLastClosure` ; :1316 `closeTreatment` ; :1327 `reopenTreatment` ; :1335 `deleteClosedEpisode` ; :1363 `toggleZoneCollapsed` ; :1372 `isZoneCollapsed` ; :1376 `getPatientBilanTypes` ; :1385 `getClosedAntecedents`. Groupe de ~12 fonctions purement dérivées de db/dbClosedTreatments/dbPrescriptions/collapsedZones + leurs setters.
- **Recommandation** : Créer `src/hooks/useTreatmentEpisodes.ts` prenant `{ db, dbClosedTreatments, setDbClosedTreatments, dbPrescriptions, collapsedZones, setCollapsedZones }` et retournant l'objet des fonctions. Plusieurs sont pures (getTreatmentEpisodes, isTreatmentClosed) → pourraient même devenir des utils testables dans `src/utils/treatmentEpisodes.ts`. Déplacement à l'identique. Risque medium : ces fonctions sont consommées à la fois dans App.tsx ET passées au DatabaseContext — vérifier que toutes les références restent câblées.

</details>

<details><summary><b>arch-app-7</b> — App.tsx : ~15 modals/popups inline (~650 lignes) à regrouper en composants dédiés</summary>

- **Preuve** : src/App.tsx:2863-2904 modal suppression patient ; :2905-3010 modal migration sexe (`sexeMigrationTarget`) ; :3011-3071 BilanResumeModal wrapper ; :3072-3091 / :3185-3203 ZonePickerSheet intermédiaire & note ; :3094-3184 letterZonePicker (ConsultationChooser, ~90 l. avec IIFE) ; :3232-3300 maskingQueue & patientDocMaskingQueue (DocumentMasker) ; :3315-3486 showAddPatientChoice + showQuickAddPatient ; :4349+ modal docs non masqués. Tous rendus en bas du return principal.
- **Recommandation** : Extraire les plus gros en composants : `ConsultationZonePicker.tsx` (letterZonePicker), `QuickAddPatientModal.tsx` (showQuickAddPatient :3349-3486), `SexeMigrationModal.tsx`, `DocumentMaskingQueue.tsx` (les deux files de masquage). Chacun reçoit son état + callbacks en props. Ce sont des feuilles de render sans logique métier partagée → extraction mécanique. Risque medium uniquement par le volume de props à câbler ; comportement inchangé.

</details>

<details><summary><b>arch-app-8</b> — App.tsx : blocs render note_seance / intermediaire / analyse_ia / evolution_ia / letter / bilan_sortie à extraire en screens</summary>

- **Preuve** : src/App.tsx:3766-3996 `step === 'evolution_ia'` (IIFE ~230 l.) ; :3997-4034 note_seance ; :4035-4096 bilan_intermediaire ; :4097-4144 note_intermediaire ; :4145-4183 pdf_preview ; :4184-4282 analyse_ia (IIFE avec handleBack/handleClose/handleFiche) ; :4283-4348 fiche_exercice ; :4406-4447 letter (IIFE) ; :4448-4627 bilan_sortie (IIFE ~180 l.). Le pattern dashboard/database/profile/pricing/settings est DÉJÀ délégué à des page-components (DashboardPage/DatabasePage/…) — ces step-blocks de bilan ne le sont pas encore.
- **Recommandation** : Suivre le pattern existant (DashboardPage, ProfilePage…) : extraire chaque step-block en `src/components/screens/{EvolutionIAScreen,LetterScreen,BilanSortieScreen,AnalyseIAScreen,...}.tsx`, recevant l'état + callbacks en props. Les IIFE `(() => { … return (…) })()` se transforment naturellement en corps de composant. Prioriser evolution_ia, bilan_sortie, analyse_ia (les plus gros). Risque medium : ces blocs lisent beaucoup d'état dérivé (getPatientBilans, getPatientIntermediaires, matchBt) — passer ces helpers en props. Comportement iso si props bien câblées.

</details>

<details><summary><b>arch-app-9</b> — App.tsx : sortir le gros bloc d'état métier en hooks de domaine (useBilanState / usePatientState / usePdfPreviewState)</summary>

- **Preuve** : src/App.tsx:588-771 ~70 useState consécutifs : bilan (currentBilanId, currentAnalyseIA, silhouetteData, bilanDocuments, selectedBodyZone…), prescriptions (rxEditPopup, rxGroupPicker, rxDocViewer, rxMaskingItem…), pdf preview (:754-763, 8 setters), note/intermédiaire (:617-628), formData (:766). Tout dans le corps d'App, sans regroupement.
- **Recommandation** : Une fois les hooks de domaine extraits (arch-app-3/4/5), regrouper le state restant par domaine en hooks : `usePdfPreviewState()` (les 8 setters pdfPreview* + handlers de download/regen), `useBilanFormState()` (formData, updateField, resetForm, silhouetteData, bilanDocuments), `useRxState()` (tous les rxEdit*/rxGroup*/rxDoc*). Chaque hook retourne son slice. Réduit la surface du composant App à de l'orchestration. Risque medium : c'est un refactor large touchant beaucoup de références ; à faire APRÈS les extractions ciblées et de façon incrémentale, un domaine à la fois.

</details>

<details><summary><b>arch-pdf-1</b> — pdfGenerator.ts (2385 l.) : 4 générateurs indépendants à scinder par type de document</summary>

- **Preuve** : src/utils/pdfGenerator.ts:17 `export const sanitize` + :63 `const C` (couleurs) + :253-321 helpers communs (formatStatusDetails, fmt, renderObj…) ; :338 `export const generatePDF` (bilan structuré, ~1000 l. jusqu'à ~1350) ; :1416 `export const generateAIPDF` (rapport markdown, ~1350-1870) ; :1905 `export const generateLetterPDF` ; :2133 `export const generateAuditPDF`. Quatre points d'entrée indépendants partageant uniquement sanitize/C/helpers.
- **Recommandation** : Créer `src/utils/pdf/` : `pdfShared.ts` (sanitize, C, formatStatusDetails, fmt, renderObj, renderObjCompact, check/split/sectionTitle factorisables), `pdfBilan.ts` (generatePDF + ImprovementEntry), `pdfAiReport.ts` (generateAIPDF + AIReportPraticien/Options + drawTable), `pdfLetter.ts` (generateLetterPDF), `pdfAudit.ts` (generateAuditPDF). Réexporter depuis `pdfGenerator.ts` pour ne pas toucher les imports existants (App.tsx fait `import { generatePDF } from './utils/pdfGenerator'`). Frontières d'export déjà nettes → déplacement mécanique. Risque low si on garde un barrel de réexport.

</details>

<details><summary><b>arch-app-2</b> — App.tsx : 3 modules utils statiques (DEMO_DB, ErrorBoundary, LazyFallback, constantes) à sortir du fichier</summary>

- **Preuve** : src/App.tsx:96-115 `class ErrorBoundary extends Component<…>` ; :90-94 `const LazyFallback = () => …` ; :119-135 `const DEMO_DB: BilanRecord[] = [ … ]` (15 enregistrements de démo, 17 lignes) ; :139-145 `const TUTORIAL_STEPS: TutorialStep[] = […]`. Tous sont des valeurs/composants de module sans dépendance au state d'App.
- **Recommandation** : Extraire vers `src/components/ErrorBoundary.tsx` (ErrorBoundary + LazyFallback), `src/data/demoPatients.ts` (DEMO_DB) et `src/data/tutorialSteps.ts` (TUTORIAL_STEPS). DEFAULT_PROFILE (:137) peut rester ou aller dans demoPatients. Imports purs, zéro logique. ~60 lignes retirées d'App.tsx.

</details>

<details><summary><b>arch-prompt-1</b> — clinicalPrompt.ts (1172 l.) : builders de prompts par flux à scinder (déjà à frontières nettes)</summary>

- **Preuve** : src/utils/clinicalPrompt.ts a des bannières de section claires :55 Anonymization, :102 Prompt builder, :229 Fiche d'exercices, :244 Evolution, :599 Bilan intermédiaire, :774 PDF Report, :1040 Sortie PDF — chacune exporte 1-2 fonctions (:104 buildClinicalPrompt, :304 buildEvolutionPrompt, :626 buildIntermediairePrompt, :791 buildPDFReportPrompt, :1074 buildSortiePDFPrompt) + leurs parsers (:500 parseEvolutionIA, :551 parseAnalyseIA, :762 parseAnalyseIAIntermediaire).
- **Recommandation** : Optionnel (priorité basse) : éclater en `src/utils/prompts/` — `promptShared.ts` (TherapistProfile, roleTitle, computeAge, anonymizePatientData), `promptBilan.ts`, `promptEvolution.ts`, `promptIntermediaire.ts`, `promptPdfReport.ts`, `promptSortie.ts`, et un barrel `clinicalPrompt.ts` qui réexporte. Les exports sont déjà autonomes → copier-coller. À combiner avec arch-app-1 (y loger les 3 PDF_*_SYSTEM_PROMPT). Risque none avec barrel de réexport. Faible priorité car le fichier est déjà lisible et mono-responsabilité (génération de prompts).

</details>

<details><summary><b>arch-misc-1</b> — BilanCompteRendu.tsx & LetterGenerator.tsx : déjà bien structurés, scinder seulement les sous-composants en fichiers</summary>

- **Preuve** : src/components/BilanCompteRendu.tsx contient déjà 12+ sous-composants nommés à frontières nettes : :430 AnamneseSection, :508 SymptomatologieSection, :637 DrapeauxSection, :648 ExamenSection, :720 TestsSection, :733 ProjetSection, :876 ConseilsSection, :924 HighlightBox, :951 SubIcon (banner :409 `// Section renderers`). src/components/letters/LetterGenerator.tsx idem : :789 ZoneLabel, :834 DateField, :861 LetterForm, :1117 LetterHistoryView, :1161 LetterHistoryRow (séparateurs :773/:1106).
- **Recommandation** : Faible priorité : ces fichiers dépassent 800 lignes mais sont déjà composés de petits sous-composants cohésifs. Pour respecter la règle <800 l. : déplacer les section-renderers de BilanCompteRendu vers `src/components/compteRendu/sections/` (un fichier par section) et les helpers (SubIcon, HighlightBox) vers `compteRendu/ui.ts`. Pour LetterGenerator : sortir LetterForm, LetterHistoryView/Row, ZoneLabel/DateField vers `letters/parts/`. Déplacement pur de fonctions déjà isolées. Risque none. À traiter après App.tsx et DatabasePage.tsx (gains de lisibilité moindres).

</details>

### Code mort & duplication

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | dead-2 | 6 composants React committés sans aucune référence (code mort) | S | faible | src/components/VoiceDictation.tsx<br>src/components/BodySilhouette.tsx<br>src/components/StaticBodyVisual.tsx<br>src/components/ExerciceTemplates.tsx<br>src/components/BanqueExercices.tsx<br>src/components/PatientTimeline.tsx |
| 🟡 | dead-3 | Chaîne client Gemini morte : geminiSecure.ts + geminiClient.ts | S | faible | src/utils/geminiSecure.ts<br>src/utils/geminiClient.ts |
| 🟡 | dead-8 | Deux systèmes de questionnaires parallèles (duplication structurelle) | L | moyen | src/components/bilans/QuestionnaireModal.tsx<br>src/components/bilans/questionnaires/QuestionnaireModal.tsx<br>src/components/bilans/questionnaires/useQuestionnaires.tsx<br>src/components/bilans/questionnaires/configs.ts |
| 🔵 | dead-4 | Utilitaire clinicalAbbreviations.ts entièrement inutilisé | S | nul | src/utils/clinicalAbbreviations.ts |
| 🔵 | dead-5 | Utilitaire banqueExercices.ts consommé uniquement par un composant mort | S | faible | src/utils/banqueExercices.ts |
| 🔵 | dead-6 | Helpers API jamais branchés : _handler.ts (withHandler) et _env.ts (validateEnv) | M | faible | api/_handler.ts<br>api/_env.ts |
| ⚪ | dead-7 | Barrel src/design/index.ts jamais importé | S | faible | src/design/index.ts |
| ⚪ | dead-9 | Exports TINETTI_BALANCE_QUESTIONS / TINETTI_GAIT_QUESTIONS inutilisés | S | nul | src/components/bilans/QuestionnaireModal.tsx |
| ⚪ | dead-10 | BilanAnalyseNiveau1.tsx non référencé (fichier non committé, probable WIP) | S | nul | src/components/BilanAnalyseNiveau1.tsx |

<details><summary><b>dead-2</b> — 6 composants React committés sans aucune référence (code mort)</summary>

- **Preuve** : grep -rIl de chaque nom dans src/ et api/ (hors fichier de définition) => 0 import statique, 0 import dynamique (aucun lazy()/import() ne les cible), 0 référence hors dépôt (sauf le clone physio-app/). VoiceDictation a 1 occurrence : un simple commentaire 'api/transcribe.ts:73: // VoiceDictation) — seul l'enregistrement...', pas un import. Le vrai chemin vocal vivant est BilanVocalMode.tsx + VoiceMic.tsx. Les 6 fichiers sont git-trackés et tree-shakés du dist (absents de dist/assets).
- **Recommandation** : Supprimer ces 6 fichiers. VoiceDictation.tsx correspond à la feature 'dictée' mise en pause (cf. mémoire projet) ; si elle doit revenir, la conserver hors main (branche/stash) plutôt qu'en source morte. Vérifier que la suppression de BanqueExercices.tsx déclenche aussi dead-4 et dead-5.

</details>

<details><summary><b>dead-3</b> — Chaîne client Gemini morte : geminiSecure.ts + geminiClient.ts</summary>

- **Preuve** : grep callGeminiSecure dans src => 0 consommateur. geminiSecure.ts (export callGeminiSecure, ligne 77) n'est importé nulle part. geminiClient.ts (export callGemini, ligne ~24) n'est importé QUE par geminiSecure.ts ('src/utils/geminiSecure.ts:2: import { callGemini } from ./geminiClient'). callGemini n'apparaît ailleurs que dans un commentaire de claudeClient.ts. La paire forme un sous-graphe mort : le chemin IA vivant passe par claudeClient/claudeSecure, et le proxy serveur api/gemini.ts reste appelé côté serveur indépendamment de ces clients.
- **Recommandation** : Supprimer geminiSecure.ts et geminiClient.ts ensemble. Vérifier au préalable que UnmaskedDocumentsError/SecureCallOptions exportés par geminiSecure ne sont pas réimportés (grep confirme 0). Conserver api/gemini.ts (proxy serveur, hors de cette chaîne).

</details>

<details><summary><b>dead-8</b> — Deux systèmes de questionnaires parallèles (duplication structurelle)</summary>

- **Preuve** : Deux composants QuestionnaireModal coexistent, tous deux vivants mais issus de systèmes distincts : l'ancien src/components/bilans/QuestionnaireModal.tsx (type Question/QuestionOption maison, modal + interpretFesI/interpretMiniGds/interpretTinetti, 275 lignes) importé par BilanSortie.tsx (TINETTI) et BilanGeriatrique.tsx (FES-I, Mini-GDS) ; le nouveau src/components/bilans/questionnaires/ (configs.ts QUESTIONNAIRES l.971 avec oss/constant/dash/koos/... + QuestionnaireModal.tsx + useQuestionnaires.tsx) utilisé par 9 bilans. Deux types Question, deux composants modaux, deux moteurs de scoring se chevauchent. TINETTI/FES-I/Mini-GDS ne sont PAS encore portés dans le nouveau configs.ts, d'où la coexistence.
- **Recommandation** : Migrer TINETTI, FES-I et Mini-GDS vers le nouveau module questionnaires/configs.ts, puis basculer BilanSortie et BilanGeriatrique sur useQuestionnaires/le nouveau modal, et enfin supprimer l'ancien bilans/QuestionnaireModal.tsx. Cela élimine un type Question dupliqué et un composant modal dupliqué.

</details>

<details><summary><b>dead-4</b> — Utilitaire clinicalAbbreviations.ts entièrement inutilisé</summary>

- **Preuve** : grep -rIn 'clinicalAbbreviations|abbreviationsAsPromptBlock|expandAbbreviations|ABBR_ANATOMIE' dans src/ et api/ (hors le fichier lui-même) => 0 résultat. Tous ses exports (ABBR_ANATOMIE l.19, ABBR_MOUVEMENTS l.35, ABBR_EXAMEN l.48, abbreviationsAsPromptBlock l.97, expandAbbreviations l.126, etc.) sont sans consommateur. Le commentaire d'en-tête mentionne lui-même 'si un export externe en a besoin' — il n'y en a aucun.
- **Recommandation** : Supprimer src/utils/clinicalAbbreviations.ts. Le vocabulaire clinique réellement utilisé vit dans clinicalLexicon.ts (consommé par voiceBilanClient) et clinicalPrompt.ts.

</details>

<details><summary><b>dead-5</b> — Utilitaire banqueExercices.ts consommé uniquement par un composant mort</summary>

- **Preuve** : grep -rIn banqueExercices dans src (hors utils/banqueExercices.ts) => unique consommateur 'src/components/BanqueExercices.tsx:9: } from ../utils/banqueExercices'. Or BanqueExercices.tsx est lui-même mort (dead-2). banqueExercices.ts devient donc orphelin dès la suppression du composant.
- **Recommandation** : Supprimer src/utils/banqueExercices.ts en même temps que BanqueExercices.tsx (dead-2). Ne pas supprimer parseExercices.ts (consommé par App.tsx).

</details>

<details><summary><b>dead-6</b> — Helpers API jamais branchés : _handler.ts (withHandler) et _env.ts (validateEnv)</summary>

- **Preuve** : grep withHandler dans api/ et src/ => seule la définition 'api/_handler.ts:6: export function withHandler'. grep _env / validateEnv => 0 import dans tout le dépôt (hors api/_env.ts). Les autres helpers _ (_auth: 4 refs, _cors: 4, _ratelimit: 5) sont bien utilisés ; _handler et _env ont été écrits mais jamais wirés dans les handlers (claude.ts, gemini.ts, transcribe.ts, stripe-webhook.ts).
- **Recommandation** : Soit supprimer api/_handler.ts et api/_env.ts, soit (préférable côté robustesse) les brancher : wrapper chaque handler avec withHandler et appeler validateEnv(context) en tête. Vu l'enjeu HDS/prod, les câbler est plus sain que les supprimer, mais en l'état ils sont morts.

</details>

<details><summary><b>dead-7</b> — Barrel src/design/index.ts jamais importé</summary>

- **Preuve** : src/design/index.ts ne fait que 'export * from ./tokens|primitives|sheets|icons'. grep des imports révèle que les consommateurs importent directement les sous-modules (design/tokens: 10 imports, design/primitives: 5, design/icons: 5, design/sheets: 1) et JAMAIS via le barrel design/index ou '../design'. Le fichier barrel est donc inutilisé.
- **Recommandation** : Supprimer src/design/index.ts (les imports directs continuent de fonctionner), ou à l'inverse imposer le barrel comme point d'entrée unique pour la cohérence. En l'état il est mort.

</details>

<details><summary><b>dead-9</b> — Exports TINETTI_BALANCE_QUESTIONS / TINETTI_GAIT_QUESTIONS inutilisés</summary>

- **Preuve** : Dans bilans/QuestionnaireModal.tsx : 'TINETTI_BALANCE_QUESTIONS' (l.212) => 0 référence externe, 'TINETTI_GAIT_QUESTIONS' (l.242) => 0 référence externe. Seul le composite 'TINETTI_QUESTIONS = [...BALANCE, ...GAIT]' (l.269) est consommé (3 refs, par BilanSortie). Les deux sous-listes ne sont utilisées qu'en interne pour construire le composite mais sont exportées inutilement.
- **Recommandation** : Retirer le mot-clé export de TINETTI_BALANCE_QUESTIONS et TINETTI_GAIT_QUESTIONS (les passer en const locales). À traiter dans le cadre de dead-8 si l'ancien module est supprimé.

</details>

<details><summary><b>dead-10</b> — BilanAnalyseNiveau1.tsx non référencé (fichier non committé, probable WIP)</summary>

- **Preuve** : grep -rIln 'BilanAnalyseNiveau1|AnalyseNiveau1' dans src (hors le fichier) => 0 référence. Le fichier apparaît en untracked dans le git status ('?? src/components/BilanAnalyseNiveau1.tsx'), 695 lignes, et importe claudeClient/claudeSecure. C'est vraisemblablement un travail en cours pas encore branché, pas du code mort historique.
- **Recommandation** : Ne pas supprimer : confirmer avec l'auteur s'il s'agit d'un WIP à câbler. Si oui, le wirer (point d'entrée dans App.tsx ou un bilan) ; si la piste est abandonnée, ne pas le committer. Signalé pour éviter qu'il devienne du code mort committé.

</details>

### Tests & qualité outillage

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | test-3 | Aucun e2e sur les flux critiques : auth, sync cloud, génération IA, paiement, suppression RGPD | L | nul | /Users/arnaudtrilles/Desktop/physio-app-version-finale/e2e/smoke.spec.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/e2e/letter-buttons.spec.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/e2e/bilan-resume-modal.spec.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/playwright.config.ts |
| 🟡 | test-4 | Pas de CI ni de git hooks — lint et typecheck jamais enforced avant push/déploiement | M | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/package.json<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/vercel.json |
| 🟡 | test-5 | Les fonctions serverless api/ ne sont pas typechecked par le build | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/tsconfig.app.json<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/tsconfig.node.json<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/tsconfig.json |
| 🟡 | test-6 | Parsers IA et normaliseurs (parseExercices, contratObjectifs, validation) non testés alors qu'une régression a déjà causé une page blanche | S | nul | /Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/contratObjectifs.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/parseExercices.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/src/utils/validation.ts<br>/Users/arnaudtrilles/Desktop/physio-app-version-finale/e2e/bilan-resume-modal.spec.ts |
| 🔵 | test-7 | ESLint en presets recommended seuls — pas de règles qualité/sécurité durcies | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/eslint.config.js |
| ⚪ | test-8 | Dossier physio-app/ dupliqué — risque de tester/linter une copie obsolète | S | faible | /Users/arnaudtrilles/Desktop/physio-app-version-finale/physio-app |

<details><summary><b>test-3</b> — Aucun e2e sur les flux critiques : auth, sync cloud, génération IA, paiement, suppression RGPD</summary>

- **Preuve** : Les 3 specs e2e seedent uniquement du localStorage (smoke.spec.ts:4-8, bilan-resume-modal.spec.ts:28-33 `localStorage.setItem('physio_db', ...)`) et n'appellent jamais ni Supabase ni /api/ (grep dans e2e/ : 0 occurrence de `supabase`/`/api/`/`fetch(`). letter-buttons.spec.ts clique « Confectionner » mais valide juste le bouton « Brouillon » (l.45-50), pas la génération IA. Aucun test ne couvre login/logout, upload/download cloud, génération réelle Claude/Gemini, checkout Stripe, ni suppression de compte/données (droit à l'effacement RGPD).
- **Recommandation** : Ajouter des e2e (ou tests d'intégration api/ avec mocks) sur : (1) cycle auth complet, (2) sync local↔cloud round-trip avec assertion d'intégrité des données, (3) suppression RGPD effective (vérifier que les données disparaissent côté local ET cloud), (4) au minimum un test contractuel des endpoints api/ critiques (transcription scrub, proxy IA) avec réponses mockées. La génération IA réelle peut rester hors e2e mais le contrat d'I/O des proxys doit être testé.

</details>

<details><summary><b>test-4</b> — Pas de CI ni de git hooks — lint et typecheck jamais enforced avant push/déploiement</summary>

- **Preuve** : Aucun fichier .github/workflows/ et aucun dossier .husky/ (vérifiés absents). vercel.json:4 ne lance que `pnpm run build` (= `tsc -b && vite build`) ; ni `eslint .` ni les e2e ne tournent en pré-déploiement. Le lint (package.json:9) et les e2e (l.12-13) existent mais reposent entièrement sur la discipline manuelle du dev avant chaque push vers main/Vercel.
- **Recommandation** : Ajouter un workflow CI (GitHub Actions) qui lance `pnpm run lint`, `pnpm run build` (typecheck), les e2e Playwright et les futurs tests unitaires sur chaque PR, bloquant le merge en cas d'échec. Optionnellement un hook pre-push (husky) pour lint+build local. Cela transforme la feedback loop de « manuelle/oubliable » en garantie systématique avant Vercel.

</details>

<details><summary><b>test-5</b> — Les fonctions serverless api/ ne sont pas typechecked par le build</summary>

- **Preuve** : tsconfig.app.json:27 `"include": ["src"]` et tsconfig.node.json:25 `"include": ["vite.config.ts"]` ; tsconfig.json:2-6 ne référence que ces deux projets. Le dossier api/ (14 fichiers .ts — proxys Claude/Gemini, transcription, stripe-webhook, create-checkout-session) n'est inclus dans aucun tsconfig, donc `tsc -b` (build Vercel) ne le typecheck jamais. Un type error dans un handler IA ou Stripe ne fait pas échouer le build et peut casser un endpoint en prod (mémo projet : « API imports .js extension » — Vercel=node16, le build local ne voit pas ces erreurs).
- **Recommandation** : Ajouter un tsconfig dédié aux fonctions serverless (ex. tsconfig.api.json avec module/moduleResolution node16, types @vercel/node) inclus dans les references de tsconfig.json, pour que `tsc -b` typecheck aussi api/. Cela attraperait notamment les erreurs d'extension d'import .js et les contrats de payload avant déploiement.

</details>

<details><summary><b>test-6</b> — Parsers IA et normaliseurs (parseExercices, contratObjectifs, validation) non testés alors qu'une régression a déjà causé une page blanche</summary>

- **Preuve** : contratObjectifs.ts:1-7 documente une régression réelle (« .trim() sur l'array crashait l'app entière (régression Résumé corrigée 2026-05-07) ») — couverte aujourd'hui uniquement par un e2e lourd (bilan-resume-modal.spec.ts), pas par un test unitaire sur objectifsToString/objectifsToItems (l.9-63). parseExercices.ts:19-66 parse du markdown IA non fiable par regex (split `\n####`, getField), exportBankAsCSV (l.107-131) gère l'échappement CSV — tout cela testable en isolation. validation.ts:7-31 (frenchDateSchema/dateStringSchema, dates limites type 31/02) n'a aucun test.
- **Recommandation** : Tests unitaires : objectifsToString/objectifsToItems sur string / Array d'objets / Array de strings / null / objet bizarre (le cas qui a crashé) ; parseExercicesFromMarkdown sur markdown bien/mal formé + addExercicesToBank (déduplication, incrément occurrences) + exportBankAsCSV (échappement des `;`, `"`, `\n`) ; validation des dates aux bornes (29/02 bissextile vs non, 31/04 invalide). Ces tests rapides remplacent des e2e coûteux pour la logique pure.

</details>

<details><summary><b>test-7</b> — ESLint en presets recommended seuls — pas de règles qualité/sécurité durcies</summary>

- **Preuve** : eslint.config.js:12-17 n'étend que js.configs.recommended, tseslint.configs.recommended, react-hooks et react-refresh ; aucun bloc `rules:` custom, aucun preset `recommendedTypeChecked`/`strict` de typescript-eslint, aucun plugin orienté promesses non gérées (no-floating-promises) ou sécurité. Dans un code offline-first plein d'async (syncEngine), no-floating-promises serait précieux pour éviter les sync silencieusement avalées.
- **Recommandation** : Passer à tseslint.configs.recommendedTypeChecked (ou strictTypeChecked) avec parserOptions.project, et activer au moins @typescript-eslint/no-floating-promises et no-misused-promises. Vérifier que les ~20 occurrences existantes de eslint-disable/as any (App.tsx, pdfGenerator.ts, syncEngine.ts…) restent justifiées une fois les règles durcies.

</details>

<details><summary><b>test-8</b> — Dossier physio-app/ dupliqué — risque de tester/linter une copie obsolète</summary>

- **Preuve** : Un arbre projet imbriqué physio-app/ existe avec ses propres package.json, tsconfig.app.json, eslint.config.js, vite.config.ts, src/ (vérifié via ls). Cette duplication peut faire diverger l'outillage (un dev/CI lançant lint ou tests dans le mauvais répertoire teste une version périmée) et gonfle la surface d'analyse.
- **Recommandation** : Confirmer que physio-app/ est un résidu et le supprimer du dépôt (ou l'ajouter à .gitignore / aux ignores ESLint et Playwright) pour qu'aucun outil ne l'inclue par erreur.

</details>

### Dépendances

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | dep-3 | @anthropic-ai/sdk@0.90.0 : permissions de fichiers par défaut non sûres (advisory direct, fix dispo) | S | faible | package.json<br>api/claude.ts |
| 🟡 | dep-4 | jspdf → dompurify <3.4.0 : XSS multiples (prototype pollution, FORBID_TAGS bypass) — dep directe générant des PDF de santé | S | faible | package.json<br>src/utils/pdfGenerator.ts<br>src/utils/exercicesDomicilePdf.ts<br>src/components/FicheExerciceIA.tsx |
| 🟡 | dep-5 | vite → postcss <8.5.10 : XSS via </style> non échappé dans la sortie CSS | S | faible | package.json |
| 🔵 | dep-8 | @google/genai → ws <8.20.1 : divulgation mémoire (advisory moderate, dépendance par ailleurs inutile) | S | nul | package.json |
| 🔵 | dep-9 | 24 paquets en retard, dont 4 sauts de version majeure (eslint, @eslint/js, pdfjs-dist, @types/node) | M | moyen | package.json |

<details><summary><b>dep-3</b> — @anthropic-ai/sdk@0.90.0 : permissions de fichiers par défaut non sûres (advisory direct, fix dispo)</summary>

- **Preuve** : package.json:16 « "@anthropic-ai/sdk": "^0.90.0" » ; installé 0.90.0 (pnpm-lock.yaml: '@anthropic-ai/sdk@0.90.0'). Audit : « @anthropic-ai/sdk >=0.79.0 <0.91.1 ... Insecure Default File Permissions in Loc... », patched >=0.91.1. Utilisé dans api/claude.ts:1.
- **Recommandation** : Bumper @anthropic-ai/sdk à ^0.91.1 (ou la dernière 0.9x). Patch correctif mineur, faible risque ; re-tester l'endpoint api/claude.ts.

</details>

<details><summary><b>dep-4</b> — jspdf → dompurify <3.4.0 : XSS multiples (prototype pollution, FORBID_TAGS bypass) — dep directe générant des PDF de santé</summary>

- **Preuve** : Audit : 5 advisories dompurify via « .>jspdf>dompurify » dont « Prototype Pollution to XSS Bypass via CUSTOM_ELEMENT_HANDLI... » et « FORBID_TAGS bypassed by function-based ADD_TAGS predicate ». jspdf utilisé pour produire des documents patients (src/utils/pdfGenerator.ts:2 import jspdf, + 2 autres fichiers). Données de santé → surface XSS si du contenu non assaini transite par le HTML→PDF.
- **Recommandation** : Bumper jspdf vers la dernière 4.x qui embarque dompurify >=3.4.0 (vérifier le sous-arbre après upgrade ; sinon override pnpm dompurify >=3.4.0). Valider que la génération PDF (bilans, exercices) reste correcte.

</details>

<details><summary><b>dep-5</b> — vite → postcss <8.5.10 : XSS via </style> non échappé dans la sortie CSS</summary>

- **Preuve** : Audit : « postcss <8.5.10 via .>vite>postcss | PostCSS has XSS via Unescaped </style> in its CSS Stringify Output ». postcss est tiré par vite (build tooling).
- **Recommandation** : Bumper vite à la dernière 8.0.x (outdated montre 8.0.8 → 8.0.16) qui devrait remonter postcss >=8.5.10 ; sinon override pnpm postcss >=8.5.10. Risque faible (outillage build), re-lancer npm run build.

</details>

<details><summary><b>dep-8</b> — @google/genai → ws <8.20.1 : divulgation mémoire (advisory moderate, dépendance par ailleurs inutile)</summary>

- **Preuve** : Audit : « ws >=8.0.0 <8.20.1 via .>@google/genai>ws | ws: Uninitialized memory disclosure ». Cette dépendance disparaît entièrement avec la suppression de @google/genai (cf dep-1).
- **Recommandation** : Résolu automatiquement par le retrait de @google/genai (dep-1). Aucune action séparée nécessaire.

</details>

<details><summary><b>dep-9</b> — 24 paquets en retard, dont 4 sauts de version majeure (eslint, @eslint/js, pdfjs-dist, @types/node)</summary>

- **Preuve** : pnpm outdated : « eslint 9.39.4 → 10.4.1 » (major), « @eslint/js 9.39.4 → 10.0.1 » (major), « pdfjs-dist 5.6.205 → 6.0.227 » (major, utilisé dans src/utils/pdfToImages.ts), « @types/node 24.12.2 → 25.9.1 » (major) ; + mineurs : @supabase/supabase-js 2.103.3→2.107.0, zod 4.3.6→4.4.3, stripe 22.1.0→22.2.0, posthog-js 1.372.9→1.378.1, @playwright/test 1.59.1→1.60.0, vite 8.0.8→8.0.16, etc.
- **Recommandation** : Appliquer d'abord les mises à jour mineures/patch (faible risque : supabase, zod, stripe, posthog, playwright, vite, @vercel/node). Traiter les majeures séparément avec tests : pdfjs-dist v6 (API getDocument/canvas peut changer — cf pdfToImages.ts:30 commentaire « pdfjs-dist v5 »), eslint 10 (flat config, plugins react-hooks compat). Ne pas tout bumper d'un coup.

</details>

### Cohérence & conventions

| Sév | ID | Titre | Effort | Régr. | Fichiers |
|---|---|---|---|---|---|
| 🟡 | coh-2 | Helper parseFrDate réimplémenté à l'identique dans 4-6 fichiers | S | faible | src/App.tsx<br>src/utils/letterPrompts.ts<br>src/utils/letterZonePrompts.ts<br>src/utils/clinicalPrompt.ts<br>src/components/EvolutionChart.tsx<br>src/components/ScoreEvolutionChart.tsx |
| 🟡 | coh-3 | Chaîne Gemini entièrement morte (callGeminiSecure / callGemini sans consommateur) | S | faible | src/utils/geminiSecure.ts<br>src/utils/geminiClient.ts |
| 🟡 | coh-4 | Classe d'erreur UnmaskedDocumentsError dupliquée dans deux modules (instanceof fragile) | S | faible | src/utils/claudeSecure.ts<br>src/utils/geminiSecure.ts |
| 🔵 | coh-5 | Deux types « banque d'exercices » concurrents : BanqueExerciceEntry (FR, mort) vs ExerciceBankEntry (EN, actif) | M | faible | src/types/index.ts<br>src/utils/banqueExercices.ts<br>src/components/BanqueExercices.tsx |
| 🔵 | coh-6 | Identifiants de modèle Claude hardcodés en doublon malgré le fichier de constantes CLAUDE_MODELS | S | faible | src/utils/claudeModels.ts<br>src/utils/claudeSecure.ts<br>src/components/letters/LetterGenerator.tsx |
| 🔵 | coh-7 | Clés de stockage répétées en chaînes brutes (physio_tutorial_done, physio_analytics_enabled) | S | nul | src/App.tsx<br>src/lib/posthog.ts |

<details><summary><b>coh-2</b> — Helper parseFrDate réimplémenté à l'identique dans 4-6 fichiers</summary>

- **Preuve** : Corps strictement identique dans letterPrompts.ts:442, EvolutionChart.tsx:29, ScoreEvolutionChart.tsx:53, letterZonePrompts.ts:50 : `function parseFrDate(s){ if(!s) return 0; const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if(!m) return 0; return new Date(+m[3], +m[2]-1, +m[1]).getTime() }`. Variantes : App.tsx:1429 (arrow), clinicalPrompt.ts:294 `parseFrDateStr` (nom différent). À l'inverse `computeAge` est, lui, correctement centralisé dans clinicalPrompt.ts:57 et réutilisé partout — preuve que le pattern d'extraction est connu mais non appliqué ici.
- **Recommandation** : Exporter un seul `parseFrDate` depuis un util de dates (ex. src/utils/dates.ts ou à côté de computeAge dans clinicalPrompt.ts) et l'importer partout. Idem pour les 4 `formatDate` dupliqués (ExerciceTemplates.tsx:76, DossierDocuments.tsx:82, PatientHeroCard.tsx:17, etc.). Risque faible : logique pure, identique.

</details>

<details><summary><b>coh-3</b> — Chaîne Gemini entièrement morte (callGeminiSecure / callGemini sans consommateur)</summary>

- **Preuve** : `callGeminiSecure` (geminiSecure.ts:77) n'a AUCUN appelant dans src/ (grep callGeminiSecure → seulement sa définition). `callGemini` (geminiClient.ts:23) n'est appelé que par geminiSecure.ts:106. Le commentaire geminiClient.ts:20-21 le confirme : « conservé dans la signature pour compatibilité avec callGeminiSecure, mais il n'est plus utilisé ». Tout le pipeline Gemini est donc inerte.
- **Recommandation** : Supprimer geminiSecure.ts et geminiClient.ts (et api/gemini si plus appelé), ou les marquer explicitement comme archivés. Pour un audit, du code mort référençant un second fournisseur d'IA brouille la cartographie des flux de données de santé.

</details>

<details><summary><b>coh-4</b> — Classe d'erreur UnmaskedDocumentsError dupliquée dans deux modules (instanceof fragile)</summary>

- **Preuve** : Classe définie deux fois à l'identique : claudeSecure.ts:56 et geminiSecure.ts:50. Tous les consommateurs importent depuis claudeSecure (App.tsx:46, BilanChatBubble.tsx:6, BilanAnalyseIA.tsx:7, compteRendu.ts:15, BilanAnalyseNiveau1.tsx:7) et font `err instanceof UnmaskedDocumentsError`. Or geminiSecure.ts:89 lève SA propre classe : un `instanceof` contre la version claudeSecure renverrait false (classes distinctes en JS), contournant silencieusement le garde-fou anti-documents-non-masqués. Aujourd'hui masqué par le fait que geminiSecure est mort (coh-3), mais piège latent.
- **Recommandation** : Déclarer UnmaskedDocumentsError dans un seul module partagé (ex. src/utils/secureErrors.ts) et l'importer des deux côtés. Garantit un instanceof fiable quel que soit le fournisseur.

</details>

<details><summary><b>coh-5</b> — Deux types « banque d'exercices » concurrents : BanqueExerciceEntry (FR, mort) vs ExerciceBankEntry (EN, actif)</summary>

- **Preuve** : types/index.ts:308 `BanqueExerciceEntry` et types/index.ts:318 `ExerciceBankEntry` modélisent le même concept avec des champs différents. `ExerciceBankEntry` est l'actif (App.tsx:245, syncEngine.ts, parseExercices.ts). `BanqueExerciceEntry` n'est utilisé que par banqueExercices.ts et BanqueExercices.tsx — or `grep` confirme que ni le composant BanqueExercices ni les fonctions loadBanque/saveBanque ne sont importés ailleurs (composant non monté). Mélange FR/EN sur le même domaine + code mort.
- **Recommandation** : Supprimer BanqueExerciceEntry, banqueExercices.ts et BanqueExercices.tsx s'ils sont confirmés morts ; ne garder que ExerciceBankEntry. Sinon, fusionner les deux types et harmoniser le nommage (un seul de FR ou EN).

</details>

<details><summary><b>coh-6</b> — Identifiants de modèle Claude hardcodés en doublon malgré le fichier de constantes CLAUDE_MODELS</summary>

- **Preuve** : claudeModels.ts:10 définit CLAUDE_MODELS (DEFAULT='claude-sonnet-4-6', VOICE_REFORMULATION='claude-haiku-4-5-20251001'), réellement utilisé par voiceBilanClient.ts. Mais claudeSecure.ts:138 hardcode `'claude-sonnet-4-6'` et LetterGenerator.tsx:159 appelle `callClaude(..., 'claude-haiku-4-5-20251001')`. Pire, LetterGenerator.tsx:159 utilise l'id daté `'claude-haiku-4-5-20251001'` mais l'audit RGPD ligne 176 enregistre `modelUsed: 'claude-haiku-4-5'` (id différent) — incohérence entre modèle réellement appelé et modèle journalisé pour la traçabilité.
- **Recommandation** : Remplacer les littéraux par CLAUDE_MODELS.DEFAULT / CLAUDE_MODELS.VOICE_REFORMULATION dans claudeSecure.ts:138 et LetterGenerator.tsx:159+176, et dériver `modelUsed` de la même constante pour que l'audit reflète exactement le modèle appelé.

</details>

<details><summary><b>coh-7</b> — Clés de stockage répétées en chaînes brutes (physio_tutorial_done, physio_analytics_enabled)</summary>

- **Preuve** : 'physio_tutorial_done' apparaît 3x en littéral (App.tsx:159 getItem, :2608 setItem, :3000 removeItem). 'physio_analytics_enabled' 3x dans posthog.ts (:23, :48, :54). Une faute de frappe sur l'une des occurrences casserait silencieusement la persistance (ex. tutoriel relancé en boucle, opt-out analytics non respecté — sensible RGPD).
- **Recommandation** : Extraire ces clés en constantes nommées (ex. STORAGE_KEYS dans un module config) et les référencer. Particulièrement important pour physio_analytics_enabled qui pilote le consentement analytics.

</details>

