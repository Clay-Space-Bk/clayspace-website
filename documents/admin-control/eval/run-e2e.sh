#!/usr/bin/env bash
# End-to-end evaluation of the Clay Space admin/content system:
# Studio ONE (drafts, roles, versions, publish) -> snapshot -> website build.
#
#   documents/admin-control/eval/run-e2e.sh [--s1 DIR] [--web DIR] [--db URL] [--out DIR]
#
#   S1_DIR=/path/to/clayspace-studio-one \
#   EVAL_DB_URL=postgresql://user:pass@localhost:5432/eval_harness_test \
#   documents/admin-control/eval/run-e2e.sh
#
# Arguments override the environment; the environment overrides the defaults.
#   --s1  / S1_DIR       Studio ONE checkout with node_modules installed
#                        (default: a sibling checkout, ../clayspace-studio-one,
#                        next to the website checkout)
#   --web / WEB_DIR      website checkout (default: this repo's root)
#   --db  / EVAL_DB_URL  Postgres URL whose database name ends in _test.
#                        The database is DROPPED and recreated. Default
#                        postgresql://localhost:5432/eval_harness_test, with
#                        user and password from PGUSER / PGPASSWORD (libpq and
#                        node-postgres both read them)
#   --out / OUT_DIR      where logs, the snapshot and the exports go (default ./eval-out)
#   KEEP_DB=1            keep the database afterwards (default: drop it)
#
# Checks: E2E-01 … 37 and 61 always; E2E-38 … 60 and 62 with Studio ONE's
# v1.2 work; E2E-63 … 68 one by one where it has each Step 3 feature (68 in all
# on website-90; see STEP3 below and README.md).
# Prints `PASS E2E-nn …` / `FAIL E2E-nn …: detail` per check, then the summary
# line `EVAL <passed>/<total>` (plus the failed ids, if any). Exit 0 only if
# every check passed; 1 if any failed or did not run; 2 on bad usage.
# Under GitHub Actions (GITHUB_ACTIONS=true) every FAIL is also an ::error::
# annotation and the result goes to the job summary.
# What each check proves: checks.md. How to run and what is not covered: README.md.
set -euo pipefail

usage() { sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]}" | sed '$d; s/^# \{0,1\}//'; }
while [ $# -gt 0 ]; do
	case "$1" in
	--s1) S1_DIR=${2:?--s1 needs a directory}; shift 2 ;;
	--web) WEB_DIR=${2:?--web needs a directory}; shift 2 ;;
	--db) EVAL_DB_URL=${2:?--db needs a URL}; shift 2 ;;
	--out) OUT_DIR=${2:?--out needs a directory}; shift 2 ;;
	--s1=*) S1_DIR=${1#*=}; shift ;;
	--web=*) WEB_DIR=${1#*=}; shift ;;
	--db=*) EVAL_DB_URL=${1#*=}; shift ;;
	--out=*) OUT_DIR=${1#*=}; shift ;;
	-h | --help) usage; exit 0 ;;
	*) echo "run-e2e.sh: unknown argument '$1' (--help)" >&2; exit 2 ;;
	esac
done

START=$(date +%s)
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_WEB="$(git -C "$HERE" rev-parse --show-toplevel 2>/dev/null || (cd "$HERE/../../.." && pwd))"
WEB_DIR="$(cd "${WEB_DIR:-$DEFAULT_WEB}" && pwd)"
S1_DIR="${S1_DIR:-$WEB_DIR/../clayspace-studio-one}"
[ -d "$S1_DIR" ] || { echo "run-e2e.sh: Studio ONE checkout not found at '$S1_DIR' (set S1_DIR or --s1)" >&2; exit 2; }
S1_DIR="$(cd "$S1_DIR" && pwd)"
EVAL_DB_URL="${EVAL_DB_URL:-postgresql://localhost:5432/eval_harness_test}"
OUT_DIR="${OUT_DIR:-./eval-out}"
mkdir -p "$OUT_DIR"
OUT_DIR="$(cd "$OUT_DIR" && pwd)"
LOG="$OUT_DIR/eval.log"
: >"$LOG"

# E2E-38 … E2E-60 exercise contract v1.2 / Step 2 (sections, slots, SEO,
# scheduling, rendered preview, fail-loud, live readback, two-person publish,
# writing help). They run only when the Studio ONE checkout has them
# (website_v1_2 migration and the modules below) and the website has the
# fail-loud policy; otherwise the harness is the original 37 checks plus E2E-61.
V12_SUPPORTED=1
for f in docs/website-module/website_v1_2.up.sql src/lib/website/preview.ts src/lib/website/live.ts \
	src/lib/website/settings.ts src/lib/website/assist.ts src/lib/website/catalog.ts; do
	[ -f "$S1_DIR/$f" ] || V12_SUPPORTED=0
done
[ -f "$WEB_DIR/src/lib/content/policy.ts" ] || V12_SUPPORTED=0
# E2E-61 (a changed nav order reaches the site) runs on every checkout, so the
# base set is E2E-01 … 37 plus 61 (38 checks). E2E-62 (two-person: no
# piggybacking on an editor's save) is v1.2: E2E-01 … 62 (62 checks).
if [ "$V12_SUPPORTED" = 1 ]; then ALL_IDS=$(seq -f 'E2E-%02g' 1 62); else ALL_IDS="$(seq -f 'E2E-%02g' 1 37) E2E-61"; fi

# E2E-63 … E2E-68 exercise Step 3 (EVAL.md Y5, Y8, Y13, Y14, Y15, Y17), each
# only where both checkouts have the feature — detected like LATER below, by
# migration and module presence — and only on top of v1.2:
#   approve  E2E-63  website_v1_4 + approvals.ts
#   rollback E2E-64  website_v1_4 + rollback.ts
#   footer   E2E-65  website_v1_5 + the website's content/footer.ts
#   variants E2E-66  website_v1_3 + images.ts (upload variants) + the website's content/media.ts
#   links    E2E-67  links.ts (publish link check) + footer (the dead link is a footer link)
#   export   E2E-68  auditExport.ts + website_v1_4 (retention) + ownerGate in staffGate.ts
STEP3=""
s1has() { local f; for f in "$@"; do [ -f "$S1_DIR/$f" ] || return 1; done; }
M=docs/website-module L=src/lib/website
if [ "$V12_SUPPORTED" = 1 ]; then
	s1has $M/website_v1_4.up.sql $L/approvals.ts && STEP3+=" approve"
	s1has $M/website_v1_4.up.sql $L/rollback.ts && STEP3+=" rollback"
	s1has $M/website_v1_5.up.sql && [ -f "$WEB_DIR/src/lib/content/footer.ts" ] && STEP3+=" footer"
	s1has $M/website_v1_3.up.sql $L/images.ts && [ -f "$WEB_DIR/src/lib/content/media.ts" ] && STEP3+=" variants"
	s1has $L/links.ts && [[ "$STEP3" == *footer* ]] && STEP3+=" links"
	s1has $M/website_v1_4.up.sql $L/auditExport.ts && grep -q 'export async function ownerGate' "$S1_DIR/src/lib/staffGate.ts" && STEP3+=" export"
fi
STEP3="${STEP3# }"
step3_id() { case "$1" in approve) echo E2E-63 ;; rollback) echo E2E-64 ;; footer) echo E2E-65 ;; variants) echo E2E-66 ;; links) echo E2E-67 ;; export) echo E2E-68 ;; esac; }
for f in $STEP3; do ALL_IDS+=" $(step3_id "$f")"; done

say() { echo "$*" | tee -a "$LOG"; }
pass() { say "PASS $1 $2"; }
fail() {
	say "FAIL $1 $2: $3"
	# One annotation per failed check on the PR (newlines would end it early).
	if [ "${GITHUB_ACTIONS:-}" = true ]; then echo "::error title=$1::$(printf '%s: %s' "$2" "$3" | tr '\n' ' ' | head -c 900)"; fi
}
note() { echo "   · $*" | tee -a "$LOG" >&2; }

summary() {
	local passed=0 total=0 id failed=""
	for id in $ALL_IDS; do
		total=$((total + 1))
		if grep -q "^PASS $id " "$LOG"; then
			passed=$((passed + 1))
		else
			grep -q "^FAIL $id " "$LOG" || fail "$id" "did not run" "the harness stopped before reaching it"
			failed+="${failed:+ }$id"
		fi
	done
	say "EVAL $passed/$total  ($(($(date +%s) - START))s)${failed:+  failed: $failed}"
	if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
		{
			echo "### End-to-end eval: $passed/$total"
			echo
			if [ -n "$failed" ]; then echo "Failed: \`$failed\` — logs in the \`eval-out\` artifact."; else echo "Every check passed."; fi
			echo
			echo '<details><summary>All checks</summary>'
			echo
			echo '```'
			grep -E '^(PASS|FAIL) ' "$LOG" || true
			echo '```'
			echo '</details>'
		} >>"$GITHUB_STEP_SUMMARY"
	fi
	[ "$passed" -eq "$total" ]
}

# ── E2E-01  refuse anything but a _test database ─────────────────────────────
DB_NAME="$(python3 -c 'import sys,urllib.parse as u; print(u.urlparse(sys.argv[1]).path.lstrip("/"))' "$EVAL_DB_URL")"
if [[ ! "$DB_NAME" =~ _test$ ]]; then
	fail E2E-01 "EVAL_DB_URL names a *_test database" "database '$DB_NAME' does not end in _test; refusing to touch it"
	exit 2
fi
pass E2E-01 "EVAL_DB_URL names a *_test database ($DB_NAME)"
ADMIN_URL="$(python3 -c 'import sys,urllib.parse as u; p=u.urlparse(sys.argv[1]); print(u.urlunparse(p._replace(path="/postgres")))' "$EVAL_DB_URL")"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

SERVER_PID=""
cleanup() {
	if [ -n "$SERVER_PID" ]; then kill "$SERVER_PID" 2>/dev/null || true; wait "$SERVER_PID" 2>/dev/null || true; fi
	if [ "${KEEP_DB:-}" != "1" ]; then
		"${PSQL[@]}" "$ADMIN_URL" -c "DROP DATABASE IF EXISTS \"$DB_NAME\" WITH (FORCE)" >/dev/null 2>&1 || true
	fi
}
on_exit() {
	local rc=$?
	grep -q '^EVAL ' "$LOG" || summary || true
	cleanup
	# A step that stopped the harness (set -e) exits with that command's own
	# status; report it as a failed run. 2 (bad usage) is kept.
	if [ "$rc" -ne 0 ] && [ "$rc" -ne 2 ]; then exit 1; fi
}
trap 'on_exit' EXIT

[ -x "$S1_DIR/node_modules/.bin/tsx" ] || { echo "S1_DIR has no node_modules (run npm ci there)" >&2; exit 2; }
if [ ! -d "$WEB_DIR/node_modules" ]; then
	note "WEB_DIR has no node_modules: npm ci"
	(cd "$WEB_DIR" && npm ci --no-audit --no-fund >"$OUT_DIR/web-npm-ci.log" 2>&1)
fi

export STUDIOONE_DATABASE_URL="$EVAL_DB_URL"
# Studio ONE probes booking/ticket links at publish; the seeds use made-up
# hosts and the eval runs offline, so the probe is off (it still refuses
# reserved .invalid hosts).
export WEBSITE_LINK_CHECK=off
# Studio ONE accepts image urls only from its own Blob store (review 4, D2);
# the eval's images use this stand-in store host.
export WEBSITE_MEDIA_HOST=e2e.public.blob.vercel-storage.com
SNAP_DIR="$OUT_DIR/snapshot"
MEDIA_DIR="$OUT_DIR/media"
NAV_DIR="$OUT_DIR/snapshot-nav"
rm -rf "$SNAP_DIR" "$MEDIA_DIR" "$OUT_DIR/out-builtin" "$OUT_DIR/out-snapshot" "$OUT_DIR/out-v12" "$OUT_DIR/out-preview" \
	"$OUT_DIR/out-fallback" "$OUT_DIR/snapshot-v12" "$OUT_DIR/bad" "$NAV_DIR" "$OUT_DIR/out-nav"
mkdir -p "$SNAP_DIR" "$MEDIA_DIR"

# People. Display names never contain '@' (a DB check enforces it).
APPROVER=janine.e2e@example.test
EDITOR=olive.e2e@example.test
DESIGNER=raphael.e2e@example.test
INACTIVE=gabrielle.e2e@example.test

# The edits, and the strings the snapshot build must then contain.
export E2E_CLASS_ID=exploring-ceramic-techniques
export E2E_CLASS_TITLE="Exploring Ceramic Techniques, E2E edition"
export E2E_EVENT_SLUG=e2e-glaze-night
export E2E_EVENT_TITLE="E2E Glaze Night"
export E2E_EVENT_WHEN="Every Friday, 7pm"
export E2E_EVENT_BODY="Bring one bisqued piece and glaze it with the studio palette. E2E body marker 4471."
export E2E_EVENT_ALT="Glazed bowls cooling on a ware cart after the E2E glaze night"
export E2E_TEAM_ID=janine-sopp
export E2E_TEAM_BIO="Janine opened the studio on Calyer Street. E2E bio marker 7731."
export E2E_TEAM_ALT="Portrait of Janine at the wheel, E2E photo"
export E2E_HERO="E2E hero line for the home page"
export E2E_LEDE="E2E classes lede marker 5520."

# ── E2E-02  fresh database + migrations ──────────────────────────────────────
V12=docs/website-module/website_v1_2.up.sql
# Every command is chained with `|| return 1`: `set -e` does not apply inside
# a function called from an `&&`/`||` list, so without it a missing migration
# file would be logged and skipped rather than fail the step.
migrate() {
	"${PSQL[@]}" "$ADMIN_URL" -c "DROP DATABASE IF EXISTS \"$DB_NAME\" WITH (FORCE)" || return 1
	"${PSQL[@]}" "$ADMIN_URL" -c "CREATE DATABASE \"$DB_NAME\"" || return 1
	# Stand-in for Studio ONE's HR `staff` table, only when the database has none.
	"${PSQL[@]}" "$EVAL_DB_URL" -c "DO \$\$ BEGIN IF to_regclass('public.staff') IS NULL THEN
		CREATE TABLE staff (id bigserial PRIMARY KEY, name text NOT NULL, role text); END IF; END \$\$" || return 1
	local f
	for f in docs/staff-auth/staff_auth_v1.up.sql docs/website-module/website_v1.up.sql docs/website-module/website_v1_1.up.sql; do
		"${PSQL[@]}" "$EVAL_DB_URL" -f "$S1_DIR/$f" || return 1
	done
	# website v1.2 (website.previews, website.settings) exists from Studio ONE's
	# website-80 on. Optional so older checkouts (website-review-fixes) still run;
	# the three above are required and fail the step if missing.
	if [ -f "$S1_DIR/$V12" ]; then "${PSQL[@]}" "$EVAL_DB_URL" -f "$S1_DIR/$V12" || return 1; fi
	# Later migrations, in Studio ONE's order, each only where the checkout has it:
	# v1.3 media variants, ops v1 alerts, v1.4 approvals/rollback, v1.5 footer.
	for f in $LATER; do
		if [ -f "$S1_DIR/docs/website-module/$f" ]; then "${PSQL[@]}" "$EVAL_DB_URL" -f "$S1_DIR/docs/website-module/$f" || return 1; fi
	done
}
LATER="website_v1_3.up.sql website_ops_v1.up.sql website_v1_4.up.sql website_v1_5.up.sql website_v1_6.up.sql"
# Tables and keyed content tables each later migration adds.
EXTRA_TABLES=0 EXTRA_KEYS=0 EXTRA_NAMES=""
for f in $LATER; do
	[ -f "$S1_DIR/docs/website-module/$f" ] || continue
	EXTRA_NAMES="$EXTRA_NAMES ${f%.up.sql}"
	case "$f" in
		website_ops_v1.up.sql | website_v1_4.up.sql) EXTRA_TABLES=$((EXTRA_TABLES + 1)) ;;
		website_v1_5.up.sql) EXTRA_TABLES=$((EXTRA_TABLES + 1)) EXTRA_KEYS=$((EXTRA_KEYS + 1)) ;;
	esac
done
migrate >"$OUT_DIR/migrate.log" 2>&1 && MIGRATED=1 || MIGRATED=0
if [ "$MIGRATED" = 1 ]; then
	TABLES=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='website'")
	# The four content tables with a stable `key` (v1.1). website.settings (v1.2)
	# is keyed by `key` too, but it is a settings table, not content: not counted.
	HASKEY=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT count(*) FROM information_schema.columns WHERE table_schema='website' AND column_name='key' AND table_name <> 'settings'")
	if [ -f "$S1_DIR/$V12" ]; then
		WANT_TABLES=12 APPLIED="v1, v1.1 and v1.2"
		V12OK=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='website' AND table_name IN ('previews','settings')")
	else
		WANT_TABLES=10 APPLIED="v1 and v1.1" V12OK=2
	fi
	WANT_TABLES=$((WANT_TABLES + EXTRA_TABLES)) WANT_KEYS=$((4 + EXTRA_KEYS))
	[ -n "$EXTRA_NAMES" ] && APPLIED="$APPLIED, then$EXTRA_NAMES"
	if [ "$TABLES" -eq "$WANT_TABLES" ] && [ "$HASKEY" -eq "$WANT_KEYS" ] && [ "$V12OK" -eq 2 ]; then
		pass E2E-02 "fresh database; staff_auth v1, website $APPLIED migrations applied ($TABLES website tables, key on $WANT_KEYS content tables)"
	else
		fail E2E-02 "fresh database; migrations applied" "website tables $TABLES (want $WANT_TABLES), key columns $HASKEY (want $WANT_KEYS), v1.2 tables $V12OK/2"
	fi
else
	fail E2E-02 "fresh database; migrations applied" "see $OUT_DIR/migrate.log: $(tail -n 3 "$OUT_DIR/migrate.log" | tr '\n' ' ')"
	summary || exit 1
fi

# ── E2E-03  staff + website roles ────────────────────────────────────────────
"${PSQL[@]}" "$EVAL_DB_URL" >"$OUT_DIR/seed-staff.log" 2>&1 <<SQL
INSERT INTO staff (name, role, email, active) VALUES
  ('Janine E2E',    'Director', '$APPROVER', true),
  ('Olive E2E',     'Programs', '$EDITOR',   true),
  ('Raphael E2E',   'Design',   '$DESIGNER', true),
  ('Gabrielle E2E', 'Programs', '$INACTIVE', false);
INSERT INTO website.staff_roles (staff_email, role, display_name, granted_by) VALUES
  ('$APPROVER', 'approver', 'Janine',    'eval'),
  ('$EDITOR',   'editor',   'Olive',     'eval'),
  ('$DESIGNER', 'designer', 'Raphael',   'eval'),
  ('$INACTIVE', 'editor',   'Gabrielle', 'eval');
SQL
ROLES=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT string_agg(r.role || ':' || s.active, ',' ORDER BY r.role, s.active DESC) FROM website.staff_roles r JOIN staff s ON lower(s.email)=r.staff_email" || echo "query failed")
# A display name containing '@' must be refused by the database (it becomes publishedBy).
if "${PSQL[@]}" "$EVAL_DB_URL" -c "INSERT INTO website.staff_roles (staff_email, role, display_name, granted_by) VALUES ('x@example.test','editor','x@example.test','eval')" >/dev/null 2>&1; then
	AT="display name with @ was accepted"
else
	AT=""
fi
if [ "$ROLES" = "approver:true,designer:true,editor:true,editor:false" ] && [ -z "$AT" ]; then
	pass E2E-03 "staff seeded: approver, editor, designer, inactive editor ($ROLES); display name with @ refused"
else
	fail E2E-03 "staff seeded with roles; display name with @ refused" "roles '$ROLES' $AT"
fi

# ── Website side: fallback snapshot and navData ids ──────────────────────────
FALLBACK="$OUT_DIR/fallback.json"
NAV_IDS="$OUT_DIR/navdata-ids.json"
(cd "$WEB_DIR" && npm run -s content:fallback >"$FALLBACK")
(cd "$WEB_DIR" && node --import tsx -e "import('./src/components/clayspace/navData.ts').then((m) => console.log(JSON.stringify(m.nav.map((n) => [n.id, (n.children || []).map((c) => m.navSlug(c.label))]))))" >"$NAV_IDS")
export E2E_NAV_IDS="$NAV_IDS"

import_as() { (cd "$S1_DIR" && npm run -s website:import -- "$FALLBACK" --actor "$1"); }
versions() { "${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT (SELECT count(*) FROM website.versions) || '/' || (SELECT count(*) FROM website.audit_log)"; }

# ── E2E-04  import refused for inactive staff ────────────────────────────────
if import_as "$INACTIVE" >"$OUT_DIR/import-inactive.log" 2>&1; then
	fail E2E-04 "website:import refused for an inactive staff member who holds the editor role" "exit 0"
else
	N=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT count(*) FROM website.classes")
	if [ "$N" = 0 ] && grep -q "not active" "$OUT_DIR/import-inactive.log"; then
		pass E2E-04 "website:import refused for an inactive staff member who holds the editor role (nothing written)"
	else
		fail E2E-04 "website:import refused for an inactive staff member" "classes=$N; $(tr '\n' ' ' <"$OUT_DIR/import-inactive.log")"
	fi
fi

# ── E2E-05  import the website's built-in content ────────────────────────────
if import_as "$EDITOR" >"$OUT_DIR/import.log" 2>&1; then
	WANT=$(python3 -c '
import json,sys; d=json.load(open(sys.argv[1]))
print(len(d["classes"]), len(d["team"]), len(d["nav"]) + sum(len(n.get("children", [])) for n in d["nav"]))' "$FALLBACK")
	GOT=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT (SELECT count(*) FROM website.classes) || ' ' || (SELECT count(*) FROM website.team_members) || ' ' || (SELECT count(*) FROM website.nav_items)")
	ACT=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "SELECT string_agg(DISTINCT actor_name || '/' || action, ',') FROM website.audit_log")
	if [ "$WANT" = "$GOT" ] && [ "$ACT" = "Olive/create" ]; then
		pass E2E-05 "website:import of content:fallback: classes/team/nav $GOT, every row versioned and audited as Olive"
	else
		fail E2E-05 "website:import of content:fallback" "want $WANT got $GOT; audit '$ACT'"
	fi
else
	fail E2E-05 "website:import of content:fallback" "$(tail -n 5 "$OUT_DIR/import.log" | tr '\n' ' ')"
fi

# ── E2E-06  nav keys equal navData ids ───────────────────────────────────────
DBNAV=$("${PSQL[@]}" -tA "$EVAL_DB_URL" -c "
SELECT coalesce(json_agg(json_build_array(p.key, (
  SELECT coalesce(json_agg(c.key ORDER BY c.sort_order), '[]') FROM website.nav_items c WHERE c.parent_id = p.id AND c.deleted_at IS NULL
)) ORDER BY p.sort_order), '[]') FROM website.nav_items p WHERE p.parent_id IS NULL AND p.deleted_at IS NULL")
if python3 -c 'import json,sys; sys.exit(0 if json.loads(sys.argv[1]) == json.load(open(sys.argv[2])) else 1)' "$DBNAV" "$NAV_IDS"; then
	pass E2E-06 "imported nav tree: keys and order equal navData.ts ids (branches and children)"
else
	fail E2E-06 "imported nav keys equal navData ids" "db $DBNAV vs navData $(cat "$NAV_IDS")"
fi

# ── E2E-07  re-import is idempotent ──────────────────────────────────────────
BEFORE=$(versions)
if import_as "$EDITOR" >"$OUT_DIR/import-again.log" 2>&1; then
	AFTER=$(versions)
	if [ "$BEFORE" = "$AFTER" ] && ! grep -Eq "created [1-9]|updated [1-9]" "$OUT_DIR/import-again.log"; then
		pass E2E-07 "re-running the import changes nothing (versions/audit $AFTER)"
	else
		fail E2E-07 "re-running the import changes nothing" "versions/audit $BEFORE -> $AFTER; $(grep -E 'created|updated' "$OUT_DIR/import-again.log" | tr -s ' ' | tr '\n' ';')"
	fi
else
	fail E2E-07 "re-running the import changes nothing" "$(tail -n 3 "$OUT_DIR/import-again.log" | tr '\n' ' ')"
fi

# ── E2E-08 … E2E-22  edits, role checks, restore, publish (seed.mts) ─────────
(
	cd "$S1_DIR"
	S1_DIR="$S1_DIR" E2E_SNAPSHOT_DIR="$SNAP_DIR" E2E_MEDIA_DIR="$MEDIA_DIR" \
		E2E_APPROVER="$APPROVER" E2E_EDITOR="$EDITOR" E2E_DESIGNER="$DESIGNER" E2E_INACTIVE="$INACTIVE" \
		TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" WEBSITE_BLOB_TOKEN='' WEBSITE_DEPLOY_HOOK_URL='' \
		node_modules/.bin/tsx "$HERE/seed.mts"
) 2>"$OUT_DIR/seed.stderr" | tee -a "$LOG" || true
[ -s "$OUT_DIR/seed.stderr" ] && note "seed.mts stderr: $OUT_DIR/seed.stderr ($(head -c 300 "$OUT_DIR/seed.stderr" | tr '\n' ' '))"

SNAP="$SNAP_DIR/snapshot.json"
if [ ! -f "$SNAP" ]; then
	note "no snapshot was published; the website half cannot run"
	summary || exit 1
	exit 1
fi
SNAP_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["snapshotId"])' "$SNAP")

# ── E2E-23  the website's own contract check ─────────────────────────────────
if (cd "$WEB_DIR" && npm run -s check:content -- "$SNAP") >"$OUT_DIR/check-content.log" 2>&1; then
	pass E2E-23 "snapshot $SNAP_ID passes the website's check:content (contract v1.1)"
else
	fail E2E-23 "snapshot passes check:content" "$(grep -i fail "$OUT_DIR/check-content.log" | head -n 3 | tr '\n' ' ')"
fi

# ── E2E-24  no email addresses, in EVERY snapshot the run produces ────────────
# Every JSON file Studio ONE wrote: the first publish, and — scored at the end
# of the run — the v1.2 publish, the dry-run preview (preview/latest.json and
# its kept copy) and the nav publish (E2E-61). Each run's files are listed.
no_at() { # $@ = directories Studio ONE published into
	local files=() d f hits=""
	for d in "$@"; do
		[ -d "$d" ] || continue
		while IFS= read -r -d '' f; do files+=("$f"); done < <(find "$d" -type f -name '*.json' ! -name expected.json -print0 | sort -z)
	done
	if [ ${#files[@]} -eq 0 ]; then
		fail E2E-24 "every snapshot contains no '@' (no emails)" "no snapshot files found"
		return
	fi
	for f in "${files[@]}"; do
		grep -q '@' "$f" && hits+="${f#"$OUT_DIR"/}: $(grep -o '.\{0,30\}@.\{0,30\}' "$f" | head -n 1); "
	done
	if [ -n "$hits" ]; then
		fail E2E-24 "every snapshot contains no '@' (no emails)" "$hits"
	else
		pass E2E-24 "every snapshot the run produced (${#files[@]} files: $(for f in "${files[@]}"; do printf '%s ' "${f#"$OUT_DIR"/}"; done| sed 's/ $//')) contains no '@' (no staff or member emails; publishedBy is a display name)"
	fi
}
# (Called at the end of the run, after every publish.)

# ── E2E-25 / E2E-26  build twice ─────────────────────────────────────────────
build() { # $1 = out name, rest = env assignments
	local name=$1
	shift
	(cd "$WEB_DIR" && env -u CONTENT_SNAPSHOT_URL -u CONTENT_SNAPSHOT_FILE "$@" npm run -s build) >"$OUT_DIR/build-$name.log" 2>&1 &&
		rm -rf "$OUT_DIR/out-$name" && cp -a "$WEB_DIR/out" "$OUT_DIR/out-$name"
}
if build builtin && grep -q "\[content\] Using built-in content" "$OUT_DIR/build-builtin.log" &&
	python3 -c 'import json,sys; sys.exit(0 if json.load(open(sys.argv[1])) == {"snapshotId": "builtin", "publishedAt": None, "kind": "builtin"} else 1)' "$OUT_DIR/out-builtin/content-snapshot.json" 2>/dev/null; then
	pass E2E-25 "website builds with no snapshot and says it used built-in content (log; /content-snapshot.json is the builtin shape)"
else
	fail E2E-25 "website builds with no snapshot" "$(grep -E '\[content\]|rror' "$OUT_DIR/build-builtin.log" | head -n 3 | tr '\n' ' ')"
fi
# "Says so" three ways: the build log, every page's <meta name="content-snapshot">
# (compare_exports.py blanks that value, so it is checked here) and
# /content-snapshot.json, which Studio ONE's live readback fetches.
readback_ok() { python3 -c '
import json,re,sys
out,sid=sys.argv[1],sys.argv[2]
j=json.load(open(out+"/content-snapshot.json"))
pages=["index.html","classes/index.html","about/index.html","cafe/index.html"]
metas=[re.search(r"<meta name=\"content-snapshot\" content=\"([^\"]*)\"",open(out+"/"+p,encoding="utf-8").read()) for p in pages]
sys.exit(0 if j.get("snapshotId")==sid and j.get("kind")=="published" and all(m and m.group(1)==sid for m in metas) else 1)' "$1" "$2" 2>/dev/null; }
if build snapshot CONTENT_SNAPSHOT_FILE="$SNAP" && grep -q "\[content\] Using snapshot $SNAP_ID" "$OUT_DIR/build-snapshot.log" &&
	readback_ok "$OUT_DIR/out-snapshot" "$SNAP_ID"; then
	pass E2E-26 "website builds from the published snapshot ($SNAP_ID) and says so (build log, page meta, /content-snapshot.json)"
else
	fail E2E-26 "website builds from the published snapshot and says so" "$(grep -E '\[content\]|rror' "$OUT_DIR/build-snapshot.log" | head -n 3 | tr '\n' ' ') $(cat "$OUT_DIR/out-snapshot/content-snapshot.json" 2>/dev/null)"
fi
A="$OUT_DIR/out-builtin"
B="$OUT_DIR/out-snapshot"

# ── E2E-27  page-by-page differ ──────────────────────────────────────────────
if [ -d "$A" ] && [ -d "$B" ] && python3 "$HERE/compare_exports.py" "$A" "$B" --expect "/,/classes,/events,/team,/about" >"$OUT_DIR/compare.log" 2>&1; then
	pass E2E-27 "$(tail -n 1 "$OUT_DIR/compare.log" | sed 's/^RESULT ok /exports differ only where content was edited: /')"
else
	fail E2E-27 "exports differ only on /, /classes, /events, /team, /about" "$(tail -n 2 "$OUT_DIR/compare.log" 2>/dev/null | tr '\n' ' ')"
fi

# ── E2E-28 … E2E-32  nav icons unchanged ─────────────────────────────────────
n=28
for page in index.html classes/index.html events/index.html team/index.html about/index.html; do
	id=$(printf 'E2E-%02d' $n)
	if (cd "$WEB_DIR" && npm run -s check:nav-icons -- "$B/$page" "$A/$page") >"$OUT_DIR/nav-icons-$n.log" 2>&1; then
		pass "$id" "nav icons on /${page%index.html} match the built-in build ($(grep -o 'same [0-9]* icons' "$OUT_DIR/nav-icons-$n.log"))"
	else
		fail "$id" "nav icons on /${page%index.html} match the built-in build" "$(tail -n 1 "$OUT_DIR/nav-icons-$n.log")"
	fi
	n=$((n + 1))
done

# ── E2E-33 … E2E-37  the edits reach the pages ───────────────────────────────
# has <export> <page> <text>: page contains text (HTML entities decoded)
has() { python3 -c 'import html,sys; sys.exit(0 if sys.argv[2] in html.unescape(open(sys.argv[1],encoding="utf-8").read()) else 1)' "$1/$2" "$3" 2>/dev/null; }
alt_in() { python3 -c '
import html,re,sys
s=open(sys.argv[1],encoding="utf-8").read()
sys.exit(0 if any(html.unescape(a)==sys.argv[2] for a in re.findall(r"<img\b[^>]*\balt=\"([^\"]*)\"", s)) else 1)' "$1/$2" "$3" 2>/dev/null; }

check_text() { # id desc then triples of: page text [alt]
	local id=$1 desc=$2 miss=""
	shift 2
	while [ $# -gt 0 ]; do
		local page=$1 text=$2 kind=$3
		shift 3
		if [ "$kind" = alt ]; then alt_in "$B" "$page" "$text" || miss+="$page lacks <img alt=\"$text\">; "
		else has "$B" "$page" "$text" || miss+="$page lacks \"$text\"; "; fi
		has "$A" "$page" "$text" && miss+="built-in $page already has \"$text\"; "
	done
	if [ -z "$miss" ]; then pass "$id" "$desc"; else fail "$id" "$desc" "$miss"; fi
}
check_text E2E-33 "image alt text reaches visitors as <img alt> (/events event image, /team photo)" \
	events/index.html "$E2E_EVENT_ALT" alt team/index.html "$E2E_TEAM_ALT" alt
check_text E2E-34 "team bio renders on /team and on /about (Admin Team)" \
	team/index.html "$E2E_TEAM_BIO" text about/index.html "$E2E_TEAM_BIO" text
check_text E2E-35 "event body renders on /events" events/index.html "$E2E_EVENT_BODY" text
check_text E2E-36 "event whenLabel renders on /events in place of the date" events/index.html "$E2E_EVENT_WHEN" text
check_text E2E-37 "class title, home hero and /classes lede render from the snapshot" \
	classes/index.html "$E2E_CLASS_TITLE" text index.html "$E2E_HERO" text classes/index.html "$E2E_LEDE" text


# ═════════════════════════════════════════════════════════════════════════════
# E2E-38 … E2E-60  contract v1.2 / Step 2, only where Studio ONE has it
# ═════════════════════════════════════════════════════════════════════════════
if [ "$V12_SUPPORTED" != 1 ]; then
	note "Studio ONE checkout has no website v1.2 modules: E2E-38 … E2E-60 and E2E-62 skipped (38 checks: E2E-01 … 37 and 61)"
else
	V12_DIR="$OUT_DIR/snapshot-v12"
	mkdir -p "$V12_DIR"
	# The v1.2 edits, and the strings the v1.2 build must then contain.
	export E2E_V12_HOME_AMENITIES="E2E amenities body marker 6101: wheels, kilns and a lot of light."
	export E2E_V12_STORY_HEADING="E2E story heading marker 6102"
	export E2E_V12_CAFE_HERO="E2E café hero marker 6103"
	export E2E_V12_CAFE_SEO_TITLE="E2E Café search title 6104"
	export E2E_V12_CAFE_SEO_DESC="E2E café description 6105 for search results and link previews."
	export E2E_V12_CAFE_SEO_ALT="E2E sharing image: cups drying on the café shelf 6106"
	export E2E_V12_CAFE_SEO_URL="https://e2e.public.blob.vercel-storage.com/website/media/e2e-cafe-share-6106.jpg"
	export E2E_V12_ABOUT_SEO_TITLE="E2E About search title 6107"
	export E2E_V12_FUTURE_CLASS="E2E Scheduled Class 6108"
	export E2E_V12_PAST_CLASS="E2E Past-visible Class 6109"
	export E2E_V12_FUTURE_EVENT="E2E Scheduled Event 6110"
	export E2E_V12_PAST_EVENT="E2E Past-visible Event 6111"
	export E2E_V12_FUTURE_PERSON="E2E Scheduled Person 6112"
	export E2E_V12_CONTACT_HEADING="E2E contact heading marker 6113"
	export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}" no_proxy="127.0.0.1,localhost${no_proxy:+,$no_proxy}"

	seed_v12() { # $1 = phase, rest = env assignments
		local phase=$1
		shift
		(
			cd "$S1_DIR"
			env "$@" S1_DIR="$S1_DIR" E2E_V12_DIR="$V12_DIR" E2E_APPROVER="$APPROVER" E2E_EDITOR="$EDITOR" \
				TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" WEBSITE_BLOB_TOKEN='' WEBSITE_DEPLOY_HOOK_URL='' \
				WEBSITE_PREVIEW_DEPLOY_HOOK_URL='' WEBSITE_REQUIRE_SECOND_PERSON='' ANTHROPIC_API_KEY='' \
				node_modules/.bin/tsx "$HERE/seed-v12.mts" "$phase"
		) 2>"$OUT_DIR/seed-v12-$phase.stderr" | tee -a "$LOG" || true
		[ -s "$OUT_DIR/seed-v12-$phase.stderr" ] && note "seed-v12.mts $phase stderr: $OUT_DIR/seed-v12-$phase.stderr ($(head -c 300 "$OUT_DIR/seed-v12-$phase.stderr" | tr '\n' ' '))"
		return 0
	}

	# ── E2E-38 … E2E-47  Studio ONE: sections, slots, SEO, scheduling, writing help, preview, two-person publish
	seed_v12 edit

	V12_SNAP="$V12_DIR/snapshot.json"
	PREVIEW_SNAP="$V12_DIR/preview/latest.json"
	if [ ! -f "$V12_SNAP" ]; then
		note "no v1.2 snapshot was published; its website checks cannot run"
	else
		V12_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["snapshotId"])' "$V12_SNAP")

		# ── E2E-48  the website's contract check on the v1.2 snapshot and the preview
		if (cd "$WEB_DIR" && npm run -s check:content -- "$V12_SNAP" && npm run -s check:content -- "$PREVIEW_SNAP") >"$OUT_DIR/check-content-v12.log" 2>&1; then
			pass E2E-48 "v1.2 snapshot $V12_ID and the dry-run preview pass the website's check:content"
		else
			fail E2E-48 "v1.2 snapshot and preview pass check:content" "$(grep -iE 'fail|error' "$OUT_DIR/check-content-v12.log" | head -n 3 | tr '\n' ' ')"
		fi

		# Builds with the content env cleared, then set from the arguments only.
		build_v12() { # $1 = name, rest = env assignments; exit status of next build
			local name=$1
			shift
			(cd "$WEB_DIR" && env -u CONTENT_SNAPSHOT_URL -u CONTENT_SNAPSHOT_FILE -u CONTENT_STRICT \
				-u CONTENT_ALLOW_FALLBACK -u CONTENT_ALLOW_PREVIEW "$@" npm run -s build) >"$OUT_DIR/build-$name.log" 2>&1
		}
		keep_out() { rm -rf "$OUT_DIR/out-$1" && cp -a "$WEB_DIR/out" "$OUT_DIR/out-$1"; }

		# ── E2E-49 … E2E-53  the v1.2 build
		if build_v12 v12 CONTENT_SNAPSHOT_FILE="$V12_SNAP" && grep -q "\[content\] Using snapshot $V12_ID" "$OUT_DIR/build-v12.log" && keep_out v12; then
			python3 "$HERE/check_v12.py" "$OUT_DIR/out-v12" "$OUT_DIR/out-builtin" 2>"$OUT_DIR/check-v12.stderr" | tee -a "$LOG" || true
			[ -s "$OUT_DIR/check-v12.stderr" ] && note "check_v12.py stderr: $(head -c 300 "$OUT_DIR/check-v12.stderr" | tr '\n' ' ')"
		else
			note "the v1.2 build failed: $(grep -E '\[content\]|rror' "$OUT_DIR/build-v12.log" | head -n 3 | tr '\n' ' ')"
		fi

		# A local server for OUT_DIR: the preview and a bad snapshot as CONTENT_SNAPSHOT_URL
		# (the production path, where failures stop the build), and the three
		# exports for Studio ONE's live readback.
		mkdir -p "$OUT_DIR/bad"
		python3 -c '
import json,sys; s=json.load(open(sys.argv[1])); s["snapshotId"]="Not a valid id!"; s["classes"][0]["bookingUrl"]="http://insecure.example.test/"
json.dump(s,open(sys.argv[2],"w"))' "$V12_SNAP" "$OUT_DIR/bad/snapshot.json"
		PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
		python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$OUT_DIR" >"$OUT_DIR/http-server.log" 2>&1 &
		SERVER_PID=$!
		BASE="http://127.0.0.1:$PORT"
		for _ in $(seq 1 50); do curl -sf -o /dev/null "$BASE/bad/snapshot.json" && break; sleep 0.1; done

		# ── E2E-54 / E2E-55  the preview snapshot: refused without CONTENT_ALLOW_PREVIEW, built with it
		PREVIEW_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["snapshotId"])' "$PREVIEW_SNAP")
		PREVIEW_URL="$BASE/snapshot-v12/preview/latest.json"
		if build_v12 preview-refused CONTENT_SNAPSHOT_URL="$PREVIEW_URL"; then
			fail E2E-54 "a preview snapshot at CONTENT_SNAPSHOT_URL without CONTENT_ALLOW_PREVIEW fails the build" "the build succeeded ($(grep '\[content\]' "$OUT_DIR/build-preview-refused.log" | head -n 1))"
		elif grep -q "Build stopped" "$OUT_DIR/build-preview-refused.log" && grep -q "CONTENT_ALLOW_PREVIEW is not set" "$OUT_DIR/build-preview-refused.log"; then
			pass E2E-54 "a preview snapshot ($PREVIEW_ID) at CONTENT_SNAPSHOT_URL without CONTENT_ALLOW_PREVIEW fails the build loudly (non-zero, 'Build stopped … CONTENT_ALLOW_PREVIEW is not set')"
		else
			fail E2E-54 "a preview snapshot without CONTENT_ALLOW_PREVIEW fails the build loudly" "non-zero exit but no explanation: $(grep -E '\[content\]|rror' "$OUT_DIR/build-preview-refused.log" | head -n 3 | tr '\n' ' ')"
		fi
		preview_ok() { python3 -c '
import html,json,re,sys
out,sid,marker=sys.argv[1:4]
j=json.load(open(out+"/content-snapshot.json"))
bad=[]
if j.get("snapshotId")!=sid or j.get("kind")!="preview": bad.append("content-snapshot.json %s" % j)
for p in ["index.html","cafe/index.html","about/index.html"]:
    s=open(out+"/"+p,encoding="utf-8").read()
    if not re.search(r"<meta name=\"content-snapshot\" content=\"%s\"" % re.escape(sid), s) or "<meta name=\"content-snapshot-kind\" content=\"preview\"" not in s: bad.append(p+" meta")
if marker not in html.unescape(open(out+"/cafe/index.html",encoding="utf-8").read()): bad.append("/cafe lacks the draft hero")
print("; ".join(bad)); sys.exit(1 if bad else 0)' "$1" "$2" "$3"; }
		if build_v12 preview CONTENT_SNAPSHOT_URL="$PREVIEW_URL" CONTENT_ALLOW_PREVIEW=1 && keep_out preview &&
			PV=$(preview_ok "$OUT_DIR/out-preview" "$PREVIEW_ID" "$E2E_V12_CAFE_HERO"); then
			pass E2E-55 "with CONTENT_ALLOW_PREVIEW=1 the preview builds; pages say kind preview (meta + /content-snapshot.json) and show the drafts"
		else
			fail E2E-55 "with CONTENT_ALLOW_PREVIEW=1 the preview builds and says preview" "${PV:-$(grep -E '\[content\]|rror' "$OUT_DIR/build-preview.log" | head -n 3 | tr '\n' ' ')}"
		fi

		# ── E2E-56 / E2E-57  fail loud on an invalid snapshot; the emergency override
		BAD_URL="$BASE/bad/snapshot.json"
		if build_v12 bad CONTENT_SNAPSHOT_URL="$BAD_URL"; then
			fail E2E-56 "an invalid snapshot at CONTENT_SNAPSHOT_URL fails the build" "the build succeeded ($(grep '\[content\]' "$OUT_DIR/build-bad.log" | head -n 1))"
		elif grep -q "Build stopped" "$OUT_DIR/build-bad.log" && grep -q "does not match" "$OUT_DIR/build-bad.log"; then
			pass E2E-56 "an invalid snapshot at CONTENT_SNAPSHOT_URL (local server) fails the build: non-zero exit, 'Build stopped … does not match' the contract"
		else
			fail E2E-56 "an invalid snapshot fails the build loudly" "non-zero exit but no explanation: $(grep -E '\[content\]|rror' "$OUT_DIR/build-bad.log" | head -n 3 | tr '\n' ' ')"
		fi
		if build_v12 fallback CONTENT_SNAPSHOT_URL="$BAD_URL" CONTENT_ALLOW_FALLBACK=1 && keep_out fallback &&
			grep -q "CONTENT_ALLOW_FALLBACK=1: building from the built-in content" "$OUT_DIR/build-fallback.log" &&
			python3 -c 'import json,sys; sys.exit(0 if json.load(open(sys.argv[1])) == {"snapshotId": "builtin", "publishedAt": None, "kind": "builtin"} else 1)' "$OUT_DIR/out-fallback/content-snapshot.json"; then
			pass E2E-57 "the same invalid snapshot with CONTENT_ALLOW_FALLBACK=1 builds the built-in content, with a warning (/content-snapshot.json is builtin)"
		else
			fail E2E-57 "CONTENT_ALLOW_FALLBACK=1 builds the built-in content" "$(grep -E '\[content\]|rror' "$OUT_DIR/build-fallback.log" | head -n 3 | tr '\n' ' ')"
		fi

		# ── E2E-58 … E2E-60  Studio ONE's live readback against the served exports
		seed_v12 live E2E_LIVE_BASE="$BASE" E2E_FIRST_SNAPSHOT_ID="$SNAP_ID"

		# ── E2E-62  two-person publish: no piggybacking on an editor's earlier save
		seed_v12 piggyback
	fi
fi

# ═════════════════════════════════════════════════════════════════════════════
# E2E-63 … E2E-68  Step 3, each only where the checkouts have it (STEP3)
# ═════════════════════════════════════════════════════════════════════════════
S3_DIR="$OUT_DIR/snapshot-step3"
rm -rf "$S3_DIR" "$OUT_DIR/out-step3"
if [ -z "$STEP3" ]; then
	note "no Step 3 features in this Studio ONE checkout: E2E-63 … E2E-68 skipped"
else
	note "Step 3 features: $STEP3 ($(for f in $STEP3; do printf '%s ' "$(step3_id "$f")"; done | sed 's/ $//'))"
	mkdir -p "$S3_DIR"
	export E2E_S3_FOOTER_GROUP="E2E Visit 6301"
	export E2E_S3_FOOTER_LINK_A="E2E Our story 6302"
	export E2E_S3_FOOTER_LINK_B="E2E All classes 6303"
	export E2E_S3_PHOTO_ALT="E2E responsive portrait 6304"
	export E2E_S3_APPROVED_SUMMARY="E2E approved summary 6306: coil, slab and pinch over six weeks."
	(
		cd "$S1_DIR"
		S1_DIR="$S1_DIR" E2E_STEP3_DIR="$S3_DIR" E2E_STEP3="$STEP3" E2E_APPROVER="$APPROVER" E2E_EDITOR="$EDITOR" \
			E2E_FIRST_SNAPSHOT_ID="$SNAP_ID" TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" WEBSITE_BLOB_TOKEN='' WEBSITE_DEPLOY_HOOK_URL='' \
			WEBSITE_PREVIEW_DEPLOY_HOOK_URL='' WEBSITE_REQUIRE_SECOND_PERSON='' STUDIO_OWNER_EMAILS='' WEBSITE_ALERT_WEBHOOK_URL='' \
			node_modules/.bin/tsx "$HERE/seed-step3.mts"
	) 2>"$OUT_DIR/seed-step3.stderr" | tee -a "$LOG" || true
	[ -s "$OUT_DIR/seed-step3.stderr" ] && note "seed-step3.mts stderr: $OUT_DIR/seed-step3.stderr ($(head -c 300 "$OUT_DIR/seed-step3.stderr" | tr '\n' ' '))"

	# The website half of E2E-65 / E2E-66: build from the Step 3 snapshot.
	if [[ " $STEP3 " == *" footer "* || " $STEP3 " == *" variants "* ]]; then
		S3_SNAP="$S3_DIR/snapshot.json"
		S3_WHY=""
		if [ ! -f "$S3_SNAP" ] || [ ! -f "$S3_DIR/expected.json" ]; then
			S3_WHY="no Step 3 snapshot was published (see seed-step3.stderr)"
		elif ! (cd "$WEB_DIR" && npm run -s check:content -- "$S3_SNAP") >"$OUT_DIR/check-content-step3.log" 2>&1; then
			S3_WHY="the Step 3 snapshot fails check:content: $(grep -iE 'fail|error' "$OUT_DIR/check-content-step3.log" | head -n 3 | tr '\n' ' ')"
		elif ! (cd "$WEB_DIR" && env -u CONTENT_SNAPSHOT_URL -u CONTENT_ALLOW_PREVIEW -u CONTENT_ALLOW_FALLBACK CONTENT_SNAPSHOT_FILE="$S3_SNAP" CONTENT_STRICT=1 npm run -s build) >"$OUT_DIR/build-step3.log" 2>&1; then
			S3_WHY="the Step 3 build failed: $(grep -E '\[content\]|rror' "$OUT_DIR/build-step3.log" | head -n 3 | tr '\n' ' ')"
		else
			rm -rf "$OUT_DIR/out-step3" && cp -a "$WEB_DIR/out" "$OUT_DIR/out-step3"
		fi
		step3_site() { # $1 = footer | variants; prints the detail, exit 0 if the build shows it
			python3 - "$1" "$S3_SNAP" "$S3_DIR/expected.json" "$OUT_DIR/out-step3" "$OUT_DIR/out-builtin" <<'PY'
import html, json, re, sys
what, snap_path, exp_path, out, builtin = sys.argv[1:6]
snap, exp = json.load(open(snap_path)), json.load(open(exp_path))
page = lambda root, p: open(f"{root}/{p}", encoding="utf-8").read()
bad = []
if what == "footer":
    e = exp["footer"]
    g = next((g for g in snap.get("footer", []) if g.get("label") == e["group"]), None)
    got = [[c.get("label"), c.get("href")] for c in sorted((g or {}).get("children", []), key=lambda c: c.get("order", 0))]
    if got[: len(e["links"])] != e["links"]:
        bad.append(f"snapshot footer {json.dumps(snap.get('footer'))[:200]}")
    for p in ["index.html", "classes/index.html", "about/index.html"]:
        foot = re.search(r"<footer\b.*?</footer>", page(out, p), re.S)
        f = html.unescape(foot.group(0)) if foot else ""
        if e["group"] not in f:
            bad.append(f"/{p} footer lacks {e['group']!r}")
        for label, href in e["links"]:
            if not re.search(r'<a [^>]*href="%s/?"[^>]*>\s*%s\s*<' % (re.escape(href), re.escape(label)), f):
                bad.append(f"/{p} footer lacks <a href={href}>{label}")
    if e["group"] in page(builtin, "index.html"):
        bad.append("the built-in build already has the group")
    detail = f"group {e['group']!r} with {len(e['links'])} links in the snapshot and in the footer of /, /classes, /about"
else:
    e = exp["variants"]
    person = next((t for t in snap.get("team", []) if t.get("id") == e["teamId"]), {})
    photo = person.get("photo") or {}
    vs = photo.get("variants") or []
    if photo.get("url") != e["url"] or sorted(v["width"] for v in vs) != sorted(v["width"] for v in e["variants"]) or not all(v["url"].startswith("https://") for v in vs):
        bad.append(f"snapshot photo {json.dumps(photo)[:300]}")
    s = page(out, "team/index.html")
    img = next((m for m in re.findall(r"<img\b[^>]*>", s) if f'alt="{e["alt"]}"' in html.unescape(m)), None)
    if not img:
        bad.append("/team has no <img> with the photo's alt")
    else:
        srcset = html.unescape((re.search(r'\bsrcset="([^"]*)"', img, re.I) or [None, ""])[1])
        want = [f"{v['url']} {v['width']}w" for v in sorted(e["variants"], key=lambda v: v["width"])] + [f"{e['url']} {e['width']}w"]
        if [c.strip() for c in srcset.split(",")] != want:
            bad.append(f"srcset {srcset!r} ≠ {', '.join(want)!r}")
        if not re.search(r'\bsizes="[^"]+"', img, re.I):
            bad.append("no sizes")
    detail = f"{len(vs)} variants ({', '.join(str(v['width']) + 'w' for v in vs)}) in the snapshot; /team <img srcset> lists them plus the original"
print("; ".join(bad) if bad else detail)
sys.exit(1 if bad else 0)
PY
		}
		for f in footer variants; do
			[[ " $STEP3 " == *" $f "* ]] || continue
			id=$(step3_id "$f")
			case $f in
			footer) desc="footer published by Studio ONE (editor's groups and links, dry run) renders in the site built from that snapshot" ;;
			variants) desc="an upload's image variants are in the published snapshot and the built page's <img> carries them as srcset + sizes" ;;
			esac
			if [ -n "$S3_WHY" ]; then fail "$id" "$desc" "$S3_WHY"
			elif MSG=$(step3_site "$f" 2>&1); then pass "$id" "$desc ($MSG)"
			else fail "$id" "$desc" "$MSG"; fi
		done
	fi
fi

# ═════════════════════════════════════════════════════════════════════════════
# E2E-61  a changed nav order reaches the site (every checkout; runs last,
# because it publishes)
# ═════════════════════════════════════════════════════════════════════════════
nav_order_ok() { python3 -c '
import html,json,re,sys
out,exp=sys.argv[1],json.load(open(sys.argv[2]))
s=open(out+"/index.html",encoding="utf-8").read()
m=re.search(r"<nav class=\"clay-top-nav\"[^>]*>(.*?)</nav>",s,re.S)
got=[html.unescape(t).strip() for t in re.findall(r"class=\"clay-top-nav-link\"[^>]*>([^<]+)<",m.group(1))] if m else []
want=exp["labels"]
# Branches without children are plain links; compare the order of the labels the menu shows.
shown=[l for l in want if l in got]
ok=bool(got) and got==shown and len(shown)>=3 and shown!=sorted(shown,key=lambda l: exp["builtin"].index(l) if l in exp["builtin"] else 99)
print("menu %s; published %s" % (" > ".join(got), " > ".join(want)))
sys.exit(0 if ok else 1)' "$1" "$2"; }
mkdir -p "$NAV_DIR"
if (
	cd "$S1_DIR"
	S1_DIR="$S1_DIR" E2E_NAV_DIR="$NAV_DIR" E2E_APPROVER="$APPROVER" E2E_EDITOR="$EDITOR" \
		TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" WEBSITE_BLOB_TOKEN='' WEBSITE_DEPLOY_HOOK_URL='' \
		WEBSITE_PREVIEW_DEPLOY_HOOK_URL='' WEBSITE_REQUIRE_SECOND_PERSON='' \
		node_modules/.bin/tsx "$HERE/seed-nav.mts"
) >"$OUT_DIR/seed-nav.log" 2>&1; then
	python3 -c '
import json,sys
e=json.load(open(sys.argv[1])); b=json.load(open(sys.argv[2]))
e["builtin"]=[n["label"] for n in b["nav"]]
json.dump(e,open(sys.argv[1],"w"))' "$NAV_DIR/expected.json" "$FALLBACK"
	NAV_ID=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["snapshotId"])' "$NAV_DIR/expected.json")
	if (cd "$WEB_DIR" && env -u CONTENT_SNAPSHOT_URL -u CONTENT_ALLOW_PREVIEW -u CONTENT_ALLOW_FALLBACK CONTENT_SNAPSHOT_FILE="$NAV_DIR/snapshot.json" CONTENT_STRICT=1 npm run -s build) >"$OUT_DIR/build-nav.log" 2>&1 &&
		rm -rf "$OUT_DIR/out-nav" && cp -a "$WEB_DIR/out" "$OUT_DIR/out-nav" &&
		NAVMSG=$(nav_order_ok "$OUT_DIR/out-nav" "$NAV_DIR/expected.json"); then
		pass E2E-61 "a reordered top-level nav (editor reorders, approver publishes $NAV_ID) renders in that order on the built site ($NAVMSG)"
	else
		fail E2E-61 "a reordered nav renders in that order on the built site" "${NAVMSG:-$(grep -E '\[content\]|rror' "$OUT_DIR/build-nav.log" | head -n 3 | tr '\n' ' ')}"
	fi
else
	fail E2E-61 "a reordered nav is published" "$(tail -n 3 "$OUT_DIR/seed-nav.log" | tr '\n' ' ')"
fi

# E2E-24 over every snapshot written: first, v1.2, preview, Step 3 (incl. rollback), nav.
no_at "$SNAP_DIR" "$OUT_DIR/snapshot-v12" "$S3_DIR" "$NAV_DIR"

summary
