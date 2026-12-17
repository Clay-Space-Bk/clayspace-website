/**
 * E2E-61 driver (Studio ONE half) — a changed nav order reaches the site.
 * Run by run-e2e.sh with Studio ONE's tsx, from S1_DIR, after every other
 * check (it publishes, which would otherwise change "the latest publish"):
 *
 *   cd "$S1_DIR" && TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" \
 *     node_modules/.bin/tsx <this file>
 *
 * Works on every Studio ONE checkout the harness supports (v1.1 and v1.2):
 * the editor moves the last top-level nav item to the front with
 * store.reorderItems (one call, the same function the API calls), the
 * approver publishes (dry run into E2E_NAV_DIR), and the editor reorders back
 * (drafts only; nothing else is published). It writes E2E_NAV_DIR/expected.json
 * — the top-level labels in the order the site must now render — and prints
 * one `NAV …` line. run-e2e.sh builds the site from the snapshot and decides
 * PASS/FAIL. Any error: a message on stderr and exit 1.
 *
 * Env: S1_DIR, STUDIOONE_DATABASE_URL (*_test), E2E_NAV_DIR, E2E_APPROVER, E2E_EDITOR.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const S1 = process.env.S1_DIR;
const dbUrl = process.env.STUDIOONE_DATABASE_URL || '';

if (!S1 || !/_test(\?.*)?$/.test(dbUrl)) {
	console.error('seed-nav.mts: S1_DIR and a *_test STUDIOONE_DATABASE_URL are required');
	process.exit(2);
}

const env = (k: string): string => {
	const v = process.env[k];

	if (!v) throw new Error(`seed-nav.mts: ${k} is not set`);

	return v;
};

const mod = (p: string) => import(join(S1, p));
const { studioPool } = await mod('src/lib/studioDb.ts');
const { websiteGate } = await mod('src/lib/staffGate.ts');
const store = await mod('src/lib/website/store.ts');
const { publishWebsite } = await mod('src/lib/website/publish.ts');

const pool = studioPool();
const DIR = env('E2E_NAV_DIR');

try {
	const gate = async (email: string) => {
		const g = await websiteGate(pool, email, []);

		if (!g.ok) throw new Error(`${email}: ${g.error}`);

		return g.actor;
	};
	const approver = await gate(env('E2E_APPROVER'));
	const editor = await gate(env('E2E_EDITOR'));

	const topLevel = async () =>
		(await store.listItems(pool, 'nav'))
			.filter((n: any) => !n.parentId && !n.deletedAt)
			.sort((a: any, b: any) => a.sortOrder - b.sortOrder);
	const top = await topLevel();

	if (top.length < 3) throw new Error(`only ${top.length} top-level nav items`);

	// The last item first: every position changes, unlike a swap of two.
	const moved = [top[top.length - 1], ...top.slice(0, -1)];
	const res = await store.reorderItems(editor, 'nav', {
		parentId: null,
		order: moved.map((n: any) => ({ id: n.id, expectedRev: n.draftRev }))
	});

	if (res.map((n: any) => n.key).join() !== moved.map((n: any) => n.key).join()) throw new Error('reorder not applied');

	await mkdir(DIR, { recursive: true });
	const r = await publishWebsite(approver, { env: { WEBSITE_SNAPSHOT_DIR: DIR } });
	const snap = JSON.parse(await readFile(join(DIR, 'snapshot.json'), 'utf8'));
	const labels = snap.nav.map((n: any) => n.label);
	const keys = snap.nav.map((n: any) => n.id);

	if (keys.join() !== moved.map((n: any) => n.key).join())
		throw new Error(`published nav order ${keys.join()} is not the reordered ${moved.map((n: any) => n.key).join()}`);

	await writeFile(join(DIR, 'expected.json'), JSON.stringify({ snapshotId: snap.snapshotId, labels, keys }));

	// Back to the original order, drafts only.
	const fresh = new Map(res.map((n: any) => [n.id, n]));
	await store.reorderItems(editor, 'nav', {
		parentId: null,
		order: top.map((n: any) => ({ id: n.id, expectedRev: (fresh.get(n.id) as any).draftRev }))
	});

	console.log(`NAV ${r.snapshotId}: ${labels.join(' > ')}`);
} catch (e) {
	console.error(`seed-nav.mts: ${(e as Error)?.message ?? e}`);
	process.exitCode = 1;
} finally {
	await pool.end();
}
