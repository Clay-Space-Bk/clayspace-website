/**
 * E2E seed driver — run by run-e2e.sh with Studio ONE's tsx, from S1_DIR:
 *
 *   cd "$S1_DIR" && TSX_TSCONFIG_PATH="$S1_DIR/tsconfig.json" \
 *     node_modules/.bin/tsx <this file>   (.mts: ESM, for top-level await)
 *
 * It imports Studio ONE's library by absolute path (S1_DIR), so it can live in
 * the website repo. Every write goes through the same functions the API routes
 * call (store, publish, upload, snapshot), with the same role checks.
 *
 * Prints one line per check, `PASS E2E-nn …` or `FAIL E2E-nn …: detail`,
 * covering E2E-08 … E2E-22 (see checks.md). Never exits early on a failed
 * check: run-e2e.sh counts the lines, and any id missing counts as failed.
 *
 * Env (all set by run-e2e.sh):
 *   S1_DIR                  Studio ONE checkout
 *   STUDIOONE_DATABASE_URL  the _test database
 *   E2E_SNAPSHOT_DIR        dry-run publish folder (WEBSITE_SNAPSHOT_DIR)
 *   E2E_MEDIA_DIR           local "preview only" upload folder (WEBSITE_MEDIA_DIR)
 *   E2E_NAV_IDS             JSON file: [[topId, [childId…]], …] from the website's navData.ts
 *   E2E_APPROVER / E2E_EDITOR / E2E_DESIGNER / E2E_INACTIVE   staff emails
 *   E2E_CLASS_ID, E2E_CLASS_TITLE, E2E_EVENT_*, E2E_TEAM_*, E2E_HERO, E2E_LEDE, E2E_*_ALT   the edits
 */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const S1 = process.env.S1_DIR;

if (!S1) {
	console.error('seed.mts: S1_DIR is not set');
	process.exit(2);
}

const dbUrl = process.env.STUDIOONE_DATABASE_URL || '';

if (!/_test(\?.*)?$/.test(dbUrl)) {
	console.error('seed.mts: STUDIOONE_DATABASE_URL must name a database ending in _test');
	process.exit(2);
}

const mod = (p: string) => import(join(S1, p));
const { studioPool } = await mod('src/lib/studioDb.ts');
const { websiteGate } = await mod('src/lib/staffGate.ts');
const { loadWebsiteActor, rolesFor } = await mod('src/lib/website/roles.ts');
const store = await mod('src/lib/website/store.ts');
const { publishWebsite, PublishBlocked } = await mod('src/lib/website/publish.ts');
const { previewSnapshot } = await mod('src/lib/website/snapshot.ts');
const { storeUpload } = await mod('src/lib/website/upload.ts');

const env = (k: string): string => {
	const v = process.env[k];

	if (v === undefined || v === '') throw new Error(`seed.mts: ${k} is not set`);

	return v;
};

const SNAP_DIR = env('E2E_SNAPSHOT_DIR');
const MEDIA_DIR = env('E2E_MEDIA_DIR');
const T = {
	classId: env('E2E_CLASS_ID'),
	classTitle: env('E2E_CLASS_TITLE'),
	eventSlug: env('E2E_EVENT_SLUG'),
	eventTitle: env('E2E_EVENT_TITLE'),
	eventWhen: env('E2E_EVENT_WHEN'),
	eventBody: env('E2E_EVENT_BODY'),
	eventAlt: env('E2E_EVENT_ALT'),
	teamId: env('E2E_TEAM_ID'),
	teamBio: env('E2E_TEAM_BIO'),
	teamAlt: env('E2E_TEAM_ALT'),
	hero: env('E2E_HERO'),
	lede: env('E2E_LEDE')
};

const pool = studioPool();
const q = (s: string, a: unknown[] = []) => pool.query(s, a);

let failures = 0;

async function check(id: string, what: string, fn: () => Promise<string | void>) {
	try {
		const note = await fn();
		console.log(`PASS ${id} ${what}${note ? ` (${note})` : ''}`);
	} catch (e) {
		failures++;
		const msg = (e as Error)?.message ?? String(e);
		console.log(`FAIL ${id} ${what}: ${msg.replace(/\s+/g, ' ').slice(0, 400)}`);
	}
}

function assert(cond: unknown, msg: string): asserts cond {
	if (!cond) throw new Error(msg);
}

async function expectThrow(fn: () => Promise<unknown>, match: RegExp | null, label: string): Promise<Error> {
	let err: Error | null = null;

	try {
		await fn();
	} catch (e) {
		err = e as Error;
	}

	assert(err, `${label} was accepted`);
	assert(!match || match.test(err.message), `${label} failed for the wrong reason: ${err.message}`);
	return err;
}

const count = async (sql: string, a: unknown[] = []) => Number((await q(sql, a)).rows[0].n);
const exists = async (p: string) => stat(p).then(() => true, () => false);

// ── Actors (resolved through the same gate the API and the import script use) ──
const gate = async (email: string) => {
	const g = await websiteGate(pool, email, []);

	if (!g.ok) throw new Error(`${email}: ${g.error}`);

	return g.actor;
};
const approver = await gate(env('E2E_APPROVER'));
const editor = await gate(env('E2E_EDITOR'));
const designer = await gate(env('E2E_DESIGNER'));

// Shared state between checks.
const S: Record<string, any> = {};

// ── E2E-08  class title edit, then an accidental edit (restored in E2E-17) ──
await check('E2E-08', 'editor edits a class title: new version and one audit row per save', async () => {
	const cls = await store.findByKey(pool, 'classes', T.classId);
	assert(cls, `class key ${T.classId} not found after import`);
	S.classUuid = cls.id;
	S.classOrigTitle = cls.draft.title;
	const auditBefore = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='classes' AND entity_id=$1`, [cls.id]);
	const v1 = cls.draftRev;
	const a = await store.updateItem(editor, 'classes', cls.id, { draft: { title: T.classTitle }, expectedRev: v1 });
	assert(a.draftRev === v1 + 1, `draftRev ${a.draftRev}, expected ${v1 + 1}`);
	assert(a.draft.title === T.classTitle, 'title not saved');
	S.classGoodRev = a.draftRev;
	// a stale save is refused (optimistic concurrency)
	await expectThrow(
		() => store.updateItem(editor, 'classes', cls.id, { draft: { title: 'stale' }, expectedRev: v1 }),
		/since|saved|version/i,
		'stale save'
	);
	// the accidental edit that E2E-17 restores away
	const b = await store.updateItem(editor, 'classes', cls.id, { draft: { title: 'Oops wrong title' }, expectedRev: a.draftRev });
	S.classBadRev = b.draftRev;
	const auditAfter = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='classes' AND entity_id=$1`, [cls.id]);
	assert(auditAfter - auditBefore === 2, `audit rows added: ${auditAfter - auditBefore}, expected 2 (stale save must add none)`);
	const actorName = (await q(`SELECT actor_name FROM website.audit_log WHERE entity_id=$1 ORDER BY id DESC LIMIT 1`, [cls.id])).rows[0].actor_name;
	assert(actorName === editor.name, `audit actor_name ${actorName}`);
	return `v${v1}→v${a.draftRev}→v${b.draftRev}, stale save refused`;
});

// ── E2E-09  media with alt + event with whenLabel, body and image ──
await check('E2E-09', 'event created with whenLabel, body and an https image with alt text', async () => {
	const img = await store.createItem(editor, 'media', {
		draft: { url: 'https://e2e.public.blob.vercel-storage.com/website/media/e2e-glaze-night.jpg', alt: T.eventAlt, width: 1200, height: 800 }
	});
	S.eventImg = img.id;
	const ev = await store.createItem(editor, 'events', {
		draft: {
			slug: T.eventSlug,
			title: T.eventTitle,
			startsAt: '2030-03-08T23:00:00Z',
			endsAt: '2030-03-09T01:00:00Z',
			location: 'Main studio',
			summary: 'Glaze your bisque with the studio palette.',
			body: T.eventBody,
			whenLabel: T.eventWhen,
			ticketUrl: 'https://tickets.example.test/glaze-night',
			imageId: img.id
		}
	});
	S.eventUuid = ev.id;
	assert(ev.key === T.eventSlug, `event key ${ev.key}, expected ${T.eventSlug} (suggested from slug)`);
	assert(ev.status === 'draft', `status ${ev.status}`);
	assert(!ev.issues?.length, `event has issues: ${JSON.stringify(ev.issues)}`);
	return `key ${ev.key}`;
});

// ── E2E-10  team photo + bio ──
await check('E2E-10', 'team member gets a photo (alt text) and a bio', async () => {
	const p = await store.findByKey(pool, 'team', T.teamId);
	assert(p, `team key ${T.teamId} not found`);
	S.teamUuid = p.id;
	const img = await store.createItem(editor, 'media', {
		draft: { url: 'https://e2e.public.blob.vercel-storage.com/website/media/e2e-portrait.jpg', alt: T.teamAlt, width: 600, height: 600 }
	});
	S.teamImg = img.id;
	const u = await store.updateItem(editor, 'team', p.id, { draft: { photoId: img.id, bio: T.teamBio }, expectedRev: p.draftRev });
	assert(u.draft.bio === T.teamBio && u.draft.photoId === img.id, 'photo/bio not saved');
	assert(u.status === 'draft', `status ${u.status}`);
	return `${p.draft.name}`;
});

// ── E2E-11  page copy slots ──
await check('E2E-11', 'page copy slots saved for / hero.title and /classes lede', async () => {
	const home = await store.createItem(editor, 'pages', { path: '/', draft: { blocks: { 'hero.title': T.hero } } });
	const cl = await store.createItem(editor, 'pages', { path: '/classes', draft: { blocks: { lede: T.lede } } });
	assert(home.path === '/' && cl.path === '/classes', 'paths not saved');
	// a second page row on the same path is refused
	await expectThrow(
		() => store.createItem(editor, 'pages', { path: '/', draft: { blocks: { lede: 'dup' } } }),
		/already|taken|used/i,
		'duplicate page path'
	);
	return 'duplicate path refused';
});

// ── E2E-12  nav reorder (one call), then reorder back ──
await check('E2E-12', 'nav reorder: one call, one version + audit row (reorder:true) per moved item; reorder back', async () => {
	const top = (await store.listItems(pool, 'nav')).filter((n: any) => !n.parentId && !n.deletedAt);
	top.sort((a: any, b: any) => a.sortOrder - b.sortOrder);
	S.navOrigKeys = top.map((n: any) => n.key);
	const swapped = [top[1], top[0], ...top.slice(2)];
	const auditBefore = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='nav' AND (after->>'reorder')::boolean`);
	const res = await store.reorderItems(editor, 'nav', {
		parentId: null,
		order: swapped.map((n: any) => ({ id: n.id, expectedRev: n.draftRev }))
	});
	assert(res.map((n: any) => n.key).join() === swapped.map((n: any) => n.key).join(), 'order not applied');
	assert(res.every((n: any, i: number) => n.sortOrder === (i + 1) * 10), 'sortOrder not 10,20,30…');
	const auditMid = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='nav' AND (after->>'reorder')::boolean`);
	const moved = top.filter((n: any) => n.sortOrder !== (swapped.indexOf(n) + 1) * 10).length;
	assert(auditMid - auditBefore === moved, `reorder audit rows ${auditMid - auditBefore}, expected ${moved} (items whose position changed)`);
	// a stale reorder is refused and writes nothing
	await expectThrow(
		() => store.reorderItems(editor, 'nav', { parentId: null, order: top.map((n: any) => ({ id: n.id, expectedRev: n.draftRev })) }),
		/since|reload|saved/i,
		'stale reorder'
	);
	const auditStale = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='nav' AND (after->>'reorder')::boolean`);
	assert(auditStale === auditMid, 'stale reorder wrote audit rows');
	// back to the original order so the published nav renders like navData
	const fresh = new Map(res.map((n: any) => [n.id, n]));
	const back = await store.reorderItems(editor, 'nav', {
		parentId: null,
		order: top.map((n: any) => ({ id: n.id, expectedRev: (fresh.get(n.id) as any).draftRev }))
	});
	assert(back.map((n: any) => n.key).join() === S.navOrigKeys.join(), 'reorder back failed');
	return `${moved} rows moved, stale reorder refused, restored ${S.navOrigKeys.slice(0, 3).join(',')}…`;
});

// ── E2E-13 / E2E-14  zero-width alt text ──
const ZW = ['\u200b\u200b\u200b', ' \u200b\u200c\u200d ', '\u2060\ufeffa'];
await check('E2E-13', 'alt text made of zero-width / invisible characters is rejected by the app', async () => {
	for (const alt of ZW) {
		await expectThrow(
			() => store.createItem(editor, 'media', { draft: { url: 'https://e2e.public.blob.vercel-storage.com/website/media/e2e-zw.png', alt, width: 1, height: 1 } }),
			/alt/i,
			`alt ${JSON.stringify(alt)}`
		);
	}

	// and on update of existing media
	await expectThrow(
		() => store.updateItem(editor, 'media', S.eventImg, { draft: { alt: ZW[0] } }),
		/alt/i,
		'zero-width alt on update'
	);
	return `${ZW.length + 1} attempts refused`;
});

await check('E2E-14', 'the database itself rejects zero-width alt text (media_alt_check)', async () => {
	for (const alt of ZW) {
		const e = (await expectThrow(
			() => q(`INSERT INTO website.media (url, alt, width, height, updated_by) VALUES ('https://cdn.example.test/zw.png', $1, 1, 1, 'e2e')`, [alt]),
			null,
			`SQL insert alt ${JSON.stringify(alt)}`
		)) as Error & { code?: string; constraint?: string };
		assert(e.code === '23514', `expected check violation 23514, got ${e.code}: ${e.message}`);
	}

	const v = (await q(`SELECT convalidated FROM pg_constraint WHERE conname='media_alt_check'`)).rows[0];
	assert(v?.convalidated === true, 'media_alt_check is not VALIDATED');
	return 'check violation 23514, constraint validated';
});

// ── E2E-15 / E2E-16  role denials ──
await check('E2E-15', 'editor publish is refused, with no publish row, audit row or snapshot file', async () => {
	await expectThrow(() => publishWebsite(editor, { env: { WEBSITE_SNAPSHOT_DIR: SNAP_DIR } }), /approver/i, 'editor publish');
	assert((await count(`SELECT count(*) n FROM website.publishes`)) === 0, 'a publishes row was written');
	assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action='publish'`)) === 0, 'a publish audit row was written');
	assert(!(await exists(join(SNAP_DIR, 'snapshot.json'))), 'snapshot.json was written');
});

await check('E2E-16', 'designer cannot edit content; inactive staff are refused by the gate', async () => {
	await expectThrow(
		() => store.createItem(designer, 'pages', { path: '/events', draft: { blocks: { lede: 'designer edit' } } }),
		/role|allow/i,
		'designer create'
	);
	await expectThrow(
		() => store.updateItem(designer, 'classes', S.classUuid, { draft: { title: 'designer edit' } }),
		/role|allow/i,
		'designer update'
	);
	const inactive = env('E2E_INACTIVE');
	const g = await websiteGate(pool, inactive, rolesFor('edit'));
	assert(g.ok === false && g.status === 403, `inactive staff passed the gate: ${JSON.stringify(g)}`);
	// they still hold a role row: it is the staff check that stops them
	assert(await loadWebsiteActor(pool, inactive), 'inactive staff has no role row (seed problem)');
	return g.error;
});

// ── E2E-17 / E2E-18  restore ──
await check('E2E-17', 'approver restore writes a NEW version (history unchanged) and brings the title back', async () => {
	const before = await store.listVersions(pool, 'classes', S.classUuid);
	const r = await store.restoreVersion(approver, 'classes', S.classUuid, S.classGoodRev);
	const after = await store.listVersions(pool, 'classes', S.classUuid);
	assert(r.draftRev === S.classBadRev + 1, `draftRev ${r.draftRev}, expected ${S.classBadRev + 1}`);
	assert(r.draft.title === T.classTitle, `title after restore: ${r.draft.title}`);
	assert(after.length === before.length + 1, `versions ${before.length}→${after.length}`);
	const top = after[0];
	assert(top.action === 'restore' && top.version === r.draftRev && top.restoredFrom, `newest version ${JSON.stringify(top)}`);
	// earlier versions are untouched
	const same = before.every((v: any) => after.find((w: any) => w.id === v.id && JSON.stringify(w.data) === JSON.stringify(v.data)));
	assert(same, 'an earlier version changed');
	// versions are append-only in the database too
	await expectThrow(() => q(`UPDATE website.versions SET data='{}' WHERE entity_id=$1`, [S.classUuid]), null, 'UPDATE on versions');
	return `v${S.classGoodRev} restored as v${r.draftRev}`;
});

await check('E2E-18', 'editor cannot restore', async () => {
	await expectThrow(() => store.restoreVersion(editor, 'classes', S.classUuid, 1), /approver/i, 'editor restore');
});

// ── E2E-19  preview-only image blocks publish ──
await check('E2E-19', 'a preview-only local upload blocks publish (422-style problem at /photo/url), nothing written', async () => {
	const png = Buffer.from(
		// A valid 1×1 RGBA PNG (correct CRCs): Studio ONE re-encodes uploads with sharp,
		// which refuses a file that only looks like an image.
		'89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6338d090f01f00064402a062a6d88e0000000049454e44ae426082',
		'hex'
	);
	const up = await storeUpload(
		{ type: 'image/png', size: png.length, arrayBuffer: async () => png.buffer.slice(png.byteOffset, png.byteOffset + png.length) },
		'http://localhost:3000',
		{ env: { WEBSITE_MEDIA_DIR: MEDIA_DIR } }
	);
	assert(up.storage === 'local' && up.previewOnly === true, `upload ${JSON.stringify(up)}`);
	const m = await store.createItem(editor, 'media', { draft: { url: up.url, alt: 'Local preview pot', width: 1, height: 1 } });
	const p = await store.getItem(pool, 'team', S.teamUuid);
	await store.updateItem(editor, 'team', S.teamUuid, { draft: { photoId: m.id }, expectedRev: p.draftRev });
	const err = await expectThrow(() => publishWebsite(approver, { env: { WEBSITE_SNAPSHOT_DIR: SNAP_DIR } }), null, 'publish with local image');
	assert(err instanceof PublishBlocked, `expected PublishBlocked, got ${err.constructor.name}: ${err.message}`);
	const probs = (err as any).problems as any[];
	assert(probs.some((x) => x.entity === 'team' && /\/photo\/url$/.test(x.path)), `problems: ${JSON.stringify(probs).slice(0, 300)}`);
	assert((await count(`SELECT count(*) n FROM website.publishes`)) === 0, 'a publishes row was written');
	assert((await count(`SELECT count(*) n FROM website.team_members WHERE published IS NOT NULL`)) === 0, 'drafts were copied to published');
	assert(!(await exists(join(SNAP_DIR, 'snapshot.json'))), 'snapshot.json was written');
	// repoint to the https photo
	const p2 = await store.getItem(pool, 'team', S.teamUuid);
	await store.updateItem(editor, 'team', S.teamUuid, { draft: { photoId: S.teamImg }, expectedRev: p2.draftRev });
	// Deleting an image is an approver's (or owner's) call since the media library (task 27).
	await store.deleteItem(approver, 'media', m.id);
	return `${probs.length} problem(s), first ${probs[0].path}`;
});

// ── E2E-20  preview is clean ──
await check('E2E-20', 'preview (drafts, nothing saved) has no blocking problems', async () => {
	const pv = await previewSnapshot(pool, approver);
	assert(pv.publishable === true && pv.problems.length === 0, `problems: ${JSON.stringify(pv.problems).slice(0, 400)}`);
	assert((await count(`SELECT count(*) n FROM website.publishes`)) === 0, 'preview wrote a publish');
	return `${pv.snapshot.classes.length} classes, ${pv.snapshot.team.length} team, ${pv.snapshot.events.length} events`;
});

// ── E2E-21  approver dry-run publish ──
await check('E2E-21', 'approver dry-run publish writes snapshot.json, one publishes row and one publish audit row', async () => {
	const r = await publishWebsite(approver, { env: { WEBSITE_SNAPSHOT_DIR: SNAP_DIR } });
	S.publish = r;
	assert(r.mode === 'dry-run', `mode ${r.mode}`);
	assert(r.location === join(SNAP_DIR, 'snapshot.json') || r.location.endsWith('snapshot.json'), `location ${r.location}`);
	assert(r.publishedBy === approver.name, `publishedBy ${r.publishedBy}`);
	assert(r.deploy.status === 'not_requested', `deploy ${r.deploy.status}`);
	assert((await count(`SELECT count(*) n FROM website.publishes`)) === 1, 'publishes rows != 1');
	assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action='publish'`)) === 1, 'publish audit rows != 1');
	const pending = await count(
		`SELECT count(*) n FROM (SELECT status FROM website.classes UNION ALL SELECT status FROM website.events UNION ALL SELECT status FROM website.team_members UNION ALL SELECT status FROM website.nav_items UNION ALL SELECT status FROM website.page_copy) s WHERE status NOT IN ('published','deleted')`
	);
	assert(pending === 0, `${pending} items not 'published' after publish`);
	return `${r.snapshotId} → ${r.location}; counts ${JSON.stringify(r.counts)}`;
});

// ── E2E-22  the snapshot carries every edit, nav ids = navData ids ──
await check('E2E-22', 'snapshot carries every edit; nav ids and order equal navData', async () => {
	const s = JSON.parse(await readFile(join(SNAP_DIR, 'snapshot.json'), 'utf8'));
	const cls = s.classes.find((c: any) => c.id === T.classId);
	assert(cls?.title === T.classTitle, `class title ${cls?.title}`);
	const ev = s.events.find((e: any) => e.id === T.eventSlug);
	assert(ev, 'event missing');
	assert(ev.whenLabel === T.eventWhen && ev.body === T.eventBody, 'event whenLabel/body');
	assert(ev.image?.alt === T.eventAlt && ev.image?.url?.startsWith('https://'), `event image ${JSON.stringify(ev.image)}`);
	const tm = s.team.find((p: any) => p.id === T.teamId);
	assert(tm?.bio === T.teamBio && tm?.photo?.alt === T.teamAlt, `team ${JSON.stringify(tm)}`);
	const page = (path: string) => s.pages.find((p: any) => p.path === path)?.blocks || {};
	assert(page('/')['hero.title'] === T.hero && page('/classes').lede === T.lede, `pages ${JSON.stringify(s.pages)}`);
	const want = JSON.parse(await readFile(env('E2E_NAV_IDS'), 'utf8')) as [string, string[]][];
	const got = [...s.nav]
		.sort((a: any, b: any) => a.order - b.order)
		.map((n: any) => [n.id, [...(n.children || [])].sort((a: any, b: any) => a.order - b.order).map((c: any) => c.id)]);
	assert(JSON.stringify(got) === JSON.stringify(want), `nav ${JSON.stringify(got)} != navData ${JSON.stringify(want)}`);
	return `${want.length} branches, ${want.reduce((a, [, c]) => a + c.length, 0)} children match`;
});

await pool.end();
process.exitCode = failures ? 1 : 0;
