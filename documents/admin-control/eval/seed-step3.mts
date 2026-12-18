/**
 * E2E driver for the Step 3 features Studio ONE has (EVAL.md Y5, Y8, Y13,
 * Y14, Y15, Y17) — run by run-e2e.sh with Studio ONE's tsx, from S1_DIR,
 * after E2E-62 and before E2E-61. Same rules as seed.mts / seed-v12.mts:
 * Studio ONE's own library by absolute path, the same gates the API routes
 * use, one PASS/FAIL line per check, never exits early on a failed check.
 *
 * Which checks run is decided by run-e2e.sh from the checkout's migrations and
 * modules and passed in E2E_STEP3 (space-separated):
 *
 *   approve   E2E-63  an approval by a second approver satisfies two-person publish
 *   rollback  E2E-64  rollback writes a NEW publishes row and restores an earlier snapshot
 *   footer    E2E-65  (Studio ONE half) footer groups + links published; run-e2e.sh builds and checks the site
 *   variants  E2E-66  (Studio ONE half) an upload's variants published; run-e2e.sh checks srcset in the build
 *   links     E2E-67  an internal link to no page blocks publish (422), nothing written
 *   export    E2E-68  audit export: CSV for an owner (ownerGate + exportAudit), 403 for an editor
 *
 * Writes E2E_STEP3_DIR/snapshot.json (the Step 3 publish, dry run) and
 * E2E_STEP3_DIR/expected.json (what the build must show). The rollback goes
 * to E2E_STEP3_DIR/rollback/. No network: storage for the variants upload is
 * a mocked Blob `put`; publish and rollback run dry.
 *
 * Env (set by run-e2e.sh): S1_DIR, STUDIOONE_DATABASE_URL (_test),
 * E2E_APPROVER, E2E_EDITOR, E2E_STEP3_DIR, E2E_STEP3, E2E_FIRST_SNAPSHOT_ID,
 * E2E_TEAM_ID, and the E2E_S3_* strings below.
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const S1 = process.env.S1_DIR;

if (!S1 || !/_test(\?.*)?$/.test(process.env.STUDIOONE_DATABASE_URL || '')) {
	console.error('seed-step3.mts: S1_DIR and a *_test STUDIOONE_DATABASE_URL are required');
	process.exit(2);
}

const env = (k: string): string => {
	const v = process.env[k];

	if (v === undefined || v === '') throw new Error(`seed-step3.mts: ${k} is not set`);

	return v;
};

const FEATURES = new Set((process.env.E2E_STEP3 || '').split(/\s+/).filter(Boolean));
const mod = (p: string) => import(join(S1, p));
const opt = async (p: string) => ((await stat(join(S1, p)).then(() => true, () => false)) ? mod(p) : {});
const { studioPool } = await mod('src/lib/studioDb.ts');
const staffGate = await mod('src/lib/staffGate.ts');
const store = await mod('src/lib/website/store.ts');
const { publishWebsite, LinksBlocked } = await mod('src/lib/website/publish.ts');
const settings = await mod('src/lib/website/settings.ts');
const approvals = await opt('src/lib/website/approvals.ts');
const rollback = await opt('src/lib/website/rollback.ts');
const upload = await mod('src/lib/website/upload.ts');
const auditExport = await opt('src/lib/website/auditExport.ts');

const pool = studioPool();
const q = (s: string, a: unknown[] = []) => pool.query(s, a);
const count = async (sql: string, a: unknown[] = []) => Number((await q(sql, a)).rows[0].n);
const exists = async (p: string) => stat(p).then(() => true, () => false);
let failures = 0;

async function check(id: string, what: string, fn: () => Promise<string | void>) {
	try {
		const note = await fn();
		console.log(`PASS ${id} ${what}${note ? ` (${note})` : ''}`);
	} catch (e) {
		failures++;
		const msg = (e as Error)?.message ?? String(e);
		console.log(`FAIL ${id} ${what}: ${msg.replace(/\s+/g, ' ').slice(0, 500)}`);
	}
}

function assert(cond: unknown, msg: string): asserts cond {
	if (!cond) throw new Error(msg);
}

async function expectThrow(fn: () => Promise<unknown>, label: string): Promise<Error & Record<string, any>> {
	try {
		await fn();
	} catch (e) {
		return e as Error & Record<string, any>;
	}

	throw new Error(`${label} was accepted`);
}

/** Stable JSON (keys sorted), so jsonb's key order doesn't count as a difference. */
function canon(v: unknown): string {
	if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;

	if (v && typeof v === 'object')
		return `{${Object.keys(v as object)
			.sort()
			.filter((k) => (v as Record<string, unknown>)[k] !== undefined)
			.map((k) => `${JSON.stringify(k)}:${canon((v as Record<string, unknown>)[k])}`)
			.join(',')}}`;

	return JSON.stringify(v);
}

const gate = async (email: string) => {
	const g = await staffGate.websiteGate(pool, email, []);

	if (!g.ok) throw new Error(`${email}: ${g.error}`);

	return g.actor;
};

const APPROVER = env('E2E_APPROVER');
const EDITOR = env('E2E_EDITOR');
const SECOND = 'kiln.e2e@example.test';
const DIR = env('E2E_STEP3_DIR');
const DRY = { WEBSITE_SNAPSHOT_DIR: DIR };
const LINKS_DIR = join(DIR, 'links-refused');
const OWNERS = { STUDIO_OWNER_EMAILS: APPROVER };
await mkdir(DIR, { recursive: true });

// A second approver: the one who approves (E2E-63). Added here, not in E2E-03,
// so the base harness's role check is unchanged.
await q(`INSERT INTO staff (name, role, email, active) VALUES ('Kiln E2E', 'Director', $1, true)`, [SECOND]);
await q(`INSERT INTO website.staff_roles (staff_email, role, display_name, granted_by) VALUES ($1, 'approver', 'Kiln', 'eval')`, [SECOND]);

const approver = await gate(APPROVER);
const editor = await gate(EDITOR);
const second = await gate(SECOND);
const expected: Record<string, unknown> = { features: [...FEATURES] };
const S: Record<string, any> = {};

try {
	// ── Edits that the Step 3 publish carries (footer, variants) ──
	if (FEATURES.has('footer')) {
		const group = await store.createItem(editor, 'footer', { draft: { label: env('E2E_S3_FOOTER_GROUP'), href: '/about' }, sortOrder: 10 });
		const a = await store.createItem(editor, 'footer', { draft: { label: env('E2E_S3_FOOTER_LINK_A'), href: '/about' }, parentId: group.id, sortOrder: 10 });
		const b = await store.createItem(editor, 'footer', { draft: { label: env('E2E_S3_FOOTER_LINK_B'), href: '/classes' }, parentId: group.id, sortOrder: 20 });
		S.footerGroup = group;
		expected.footer = { group: group.draft.label, links: [[a.draft.label, a.draft.href], [b.draft.label, b.draft.href]] };
	}

	if (FEATURES.has('variants')) {
		// A real 1000×667 photo-ish PNG, so the upload makes 480w and 960w copies.
		const sharp = createRequire(join(S1, 'package.json'))('sharp');
		const png: Buffer = await sharp({ create: { width: 1000, height: 667, channels: 3, background: { r: 186, g: 120, b: 84 } } })
			.composite([{ input: Buffer.from('<svg width="1000" height="667"><circle cx="500" cy="333" r="250" fill="#5D1509"/></svg>') }])
			.png()
			.toBuffer();
		const blobPut = async (pathname: string) => ({ url: `https://e2e-store.public.blob.vercel-storage.com/${pathname}` });
		const up = await upload.storeUpload(
			{ type: 'image/png', size: png.length, arrayBuffer: async () => png.buffer.slice(png.byteOffset, png.byteOffset + png.length) },
			'http://localhost:3000',
			{ env: { WEBSITE_BLOB_TOKEN: 'e2e-not-a-real-token' }, blobPut }
		);
		assert(up.storage === 'blob' && !up.previewOnly, `upload ${JSON.stringify(up).slice(0, 200)}`);
		assert(Array.isArray(up.variants) && up.variants.length >= 1 && up.variants.every((v: any) => v.width < up.width), `variants ${JSON.stringify(up.variants)}`);
		const m = await store.createItem(editor, 'media', {
			draft: { url: up.url, alt: env('E2E_S3_PHOTO_ALT'), width: up.width, height: up.height, variants: up.variants }
		});
		const person = await store.findByKey(pool, 'team', env('E2E_TEAM_ID'));
		assert(person, 'team member not found');
		await store.updateItem(editor, 'team', person.id, { draft: { photoId: m.id }, expectedRev: person.draftRev });
		expected.variants = { alt: env('E2E_S3_PHOTO_ALT'), url: up.url, width: up.width, variants: up.variants, teamId: env('E2E_TEAM_ID') };
	}

	// ── E2E-63  approve satisfies two-person publish (or, without approvals, a plain publish) ──
	const publishStep3 = async () => {
		const pubs = await count(`SELECT count(*) n FROM website.publishes`);
		const r = await publishWebsite(approver, { env: DRY });
		assert((await count(`SELECT count(*) n FROM website.publishes`)) === pubs + 1, 'no publishes row');
		S.publish = r;
		expected.snapshotId = r.snapshotId;
		return r;
	};

	if (FEATURES.has('approve')) {
		await check('E2E-63', 'approve button: with two-person publish on, an approver\'s solo edit is refused; a second approver approves it without editing (audited; the author can\'t approve their own); then the publish goes through', async () => {
			const KEY = 'coil-and-slab';
			const cls = await store.findByKey(pool, 'classes', KEY);
			assert(cls, `class ${KEY} not found`);
			await settings.setSecondPersonSetting(approver, true, {});
			try {
				const edited = await store.updateItem(approver, 'classes', cls.id, { draft: { summary: env('E2E_S3_APPROVED_SUMMARY') }, expectedRev: cls.draftRev });
				const refused = await expectThrow(() => publishWebsite(approver, { env: DRY }), 'solo publish');
				assert(refused instanceof settings.SecondPersonRequired && refused.status === 409, `got ${refused.constructor.name}: ${refused.message}`);
				assert(refused.items.some((i: any) => i.id === cls.id), `items ${JSON.stringify(refused.items)}`);
				const own = await expectThrow(() => approvals.approveItem(approver, 'classes', cls.id), 'approving your own edit');
				assert(own instanceof approvals.ApprovalForbidden && own.status === 403, `own approval: ${own.constructor.name} ${own.message}`);
				const versionsBefore = await count(`SELECT count(*) n FROM website.versions`);
				const audits = await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'approve'`);
				for (const item of refused.items) await approvals.approveItem(second, item.entity, item.id);
				assert((await count(`SELECT count(*) n FROM website.versions`)) === versionsBefore, 'approving wrote a version (it must not edit)');
				const row = (await q(`SELECT actor_name, after FROM website.audit_log WHERE action = 'approve' AND entity_id = $1 ORDER BY id DESC LIMIT 1`, [cls.id])).rows[0];
				assert(row && row.actor_name === 'Kiln' && (await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'approve'`)) === audits + refused.items.length, `approve audit ${JSON.stringify(row)}`);
				const after = await store.getItem(pool, 'classes', cls.id);
				assert(after.draftRev === edited.draftRev, 'the approval changed the draft');
				const r = await publishStep3();
				const snap = JSON.parse(await readFile(r.location, 'utf8'));
				assert(snap.classes.find((c: any) => c.id === KEY)?.summary === env('E2E_S3_APPROVED_SUMMARY'), 'approved summary not in the snapshot');
				return `refused first (${refused.items.length} item), approved by Kiln (audit v${row.after?.version}), published ${r.snapshotId}`;
			} finally {
				await settings.setSecondPersonSetting(approver, false, {});
			}
		});
	}

	if (!S.publish) await publishStep3();
	await writeFile(join(DIR, 'expected.json'), JSON.stringify(expected, null, 2));
	console.log(`NOTE step 3 publish ${S.publish.snapshotId} (${[...FEATURES].join(', ')})`);

	// ── E2E-64  rollback: new publishes row, earlier snapshot restored ──
	if (FEATURES.has('rollback')) {
		await check('E2E-64', 'rollback to the first publish writes a NEW publishes row (rollback_of set, audited) whose snapshot carries the first publish\'s content; published copies follow; drafts untouched', async () => {
			const target = env('E2E_FIRST_SNAPSHOT_ID');
			const old = (await q(`SELECT snapshot FROM website.publishes WHERE snapshot_id = $1`, [target])).rows[0]?.snapshot;
			assert(old, `no publish ${target}`);
			const pubs = await count(`SELECT count(*) n FROM website.publishes`);
			const drafts = (await q(`SELECT md5(string_agg(id::text || draft::text, ',' ORDER BY id)) h FROM website.classes`)).rows[0].h;
			const r = await rollback.rollbackTo(approver, target, { env: { WEBSITE_SNAPSHOT_DIR: join(DIR, 'rollback') } });
			assert(r.snapshotId !== target && r.rollbackOf === target, `result ${r.snapshotId} of ${r.rollbackOf}`);
			assert((await count(`SELECT count(*) n FROM website.publishes`)) === pubs + 1, 'no new publishes row');
			const row = (await q(`SELECT rollback_of, published_name FROM website.publishes WHERE snapshot_id = $1`, [r.snapshotId])).rows[0];
			assert(row?.rollback_of === target && row.published_name === approver.name, `row ${JSON.stringify(row)}`);
			const latest = (await q(`SELECT snapshot_id FROM website.publishes ORDER BY published_at DESC LIMIT 1`)).rows[0].snapshot_id;
			assert(latest === r.snapshotId, `latest publish is ${latest}`);
			const file = JSON.parse(await readFile(r.location, 'utf8'));
			for (const k of ['classes', 'events', 'team', 'nav', 'footer', 'pages'])
				assert(canon(file[k] ?? []) === canon(old[k] ?? []), `${k} differs from ${target}`);
			const s3 = process.env.E2E_S3_FOOTER_GROUP;
			assert(!s3 || !JSON.stringify(file.footer ?? []).includes(s3), 'the rolled-back snapshot still carries the Step 3 footer group');
			const cls = await store.findByKey(pool, 'classes', env('E2E_CLASS_ID'));
			const oldCls = old.classes.find((c: any) => c.id === env('E2E_CLASS_ID'));
			assert(cls.published?.title === oldCls.title, `published copy ${cls.published?.title} ≠ ${oldCls.title}`);
			assert((await q(`SELECT md5(string_agg(id::text || draft::text, ',' ORDER BY id)) h FROM website.classes`)).rows[0].h === drafts, 'drafts changed');
			assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'rollback' AND entity_id = $1`, [r.snapshotId])) === 1, 'no rollback audit row');
			const editorTry = await expectThrow(() => rollback.rollbackTo(editor, target, { env: { WEBSITE_SNAPSHOT_DIR: join(DIR, 'rollback') } }), 'an editor\'s rollback');
			assert(editorTry instanceof rollback.RollbackForbidden, `editor: ${editorTry.constructor.name}`);
			return `${r.snapshotId} ← ${target}; ${r.changed} published copies re-pointed; editor refused`;
		});
	}

	// ── E2E-67  a dead internal link blocks publish ──
	if (FEATURES.has('links')) {
		await check('E2E-67', 'an internal link to no page (a footer link to /e2e-no-such-page-6305) blocks publish: LinksBlocked 422 naming the footer item, nothing written; fixed, it publishes', async () => {
			assert(S.footerGroup, 'needs the footer group (footer feature)');
			const dead = await store.createItem(editor, 'footer', { draft: { label: 'E2E dead link 6305', href: '/e2e-no-such-page-6305' }, parentId: S.footerGroup.id, sortOrder: 30 });
			const pubs = await count(`SELECT count(*) n FROM website.publishes`);
			const audits = await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'publish'`);
			const e = await expectThrow(() => publishWebsite(approver, { env: { WEBSITE_SNAPSHOT_DIR: LINKS_DIR } }), 'publish with a dead link');
			assert(e instanceof LinksBlocked && e.status === 422, `got ${e.constructor.name}: ${e.message}`);
			assert(e.links.some((l: any) => l.href === '/e2e-no-such-page-6305'), `links ${JSON.stringify(e.links).slice(0, 300)}`);
			assert(e.problems.some((p: any) => p.entity === 'footer' && p.id === dead.id), `problems ${JSON.stringify(e.problems).slice(0, 300)}`);
			assert((await count(`SELECT count(*) n FROM website.publishes`)) === pubs, 'a publishes row was written');
			assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'publish'`)) === audits, 'a publish audit row was written');
			assert(!(await exists(join(LINKS_DIR, 'snapshot.json'))), 'snapshot.json was written');
			const now = await store.getItem(pool, 'footer', dead.id);
			await store.updateItem(editor, 'footer', dead.id, { draft: { href: '/events' }, expectedRev: now.draftRev });
			const r = await publishWebsite(approver, { env: { WEBSITE_SNAPSHOT_DIR: LINKS_DIR } });
			return `${e.problems.length} problem(s), first ${e.problems[0].path}; after the fix ${r.snapshotId}`;
		});
	}

	// ── E2E-68  audit export: owner gets CSV, editor 403 ──
	if (FEATURES.has('export')) {
		await check('E2E-68', 'audit export: an owner (ownerGate, as the route) gets a CSV for today with every audit row and the right columns, audited as audit_export; an editor gets 403', async () => {
			const g = await staffGate.ownerGate(pool, APPROVER, OWNERS);
			assert(g.ok === true, `owner refused: ${JSON.stringify(g)}`);
			const day = (d: Date) => d.toISOString().slice(0, 10);
			const now = new Date();
			const from = day(new Date(now.getTime() - 86_400_000));
			const to = day(new Date(now.getTime() + 86_400_000));
			const total = await count(`SELECT count(*) n FROM website.audit_log WHERE at >= ($1::date)::timestamp AT TIME ZONE 'UTC' AND at < ($2::date + 1)::timestamp AT TIME ZONE 'UTC'`, [from, to]);
			const out = await auditExport.exportAudit(g.owner, { from, to, format: 'csv' });
			assert(/^text\/csv/.test(out.contentType) && out.filename.endsWith('.csv'), `type ${out.contentType} ${out.filename}`);
			const lines = out.body.trimEnd().split(/\r?\n/);
			assert(lines[0] === auditExport.CSV_COLUMNS.join(','), `header ${lines[0]}`);
			assert(out.rows === total && out.rows > 0, `rows ${out.rows}, audit rows in range ${total}`);
			for (const action of ['publish', ...(FEATURES.has('approve') ? ['approve'] : []), ...(FEATURES.has('rollback') ? ['rollback'] : [])])
				assert(lines.some((l) => l.includes(`,${action},`)), `no ${action} row in the CSV`);
			assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'audit_export'`)) >= 1, 'the export was not audited');
			const denied = await staffGate.ownerGate(pool, EDITOR, OWNERS);
			assert(denied.ok === false && denied.status === 403, `editor: ${JSON.stringify(denied)}`);
			return `${out.rows} rows, ${out.filename}; editor ${denied.status}`;
		});
	}
} catch (e) {
	failures++;
	console.error(`seed-step3.mts: ${(e as Error)?.stack ?? e}`);
} finally {
	await pool.end();
}

process.exitCode = failures ? 1 : 0;
