/**
 * E2E driver for the contract v1.2 / Step 2 features — run by run-e2e.sh with
 * Studio ONE's tsx, from S1_DIR, only when the checkout has them
 * (website_v1_2.up.sql plus preview.ts, live.ts, settings.ts, assist.ts,
 * catalog.ts). Same rules as seed.mts: Studio ONE's own library by absolute
 * path, the same role checks the API routes use, one PASS/FAIL line per check,
 * never exits early on a failed check.
 *
 *   node_modules/.bin/tsx seed-v12.mts edit   E2E-38 … E2E-47 (after seed.mts and the first builds)
 *   node_modules/.bin/tsx seed-v12.mts live   E2E-58 … E2E-60 (after the v1.2 builds, with a local server up)
 *   node_modules/.bin/tsx seed-v12.mts piggyback   E2E-62 (after live: an approver who edits after the editor can't publish alone)
 *
 * Env (set by run-e2e.sh): S1_DIR, STUDIOONE_DATABASE_URL (_test), E2E_APPROVER,
 * E2E_EDITOR, E2E_V12_DIR (dry-run folder for the second publish and the
 * preview), E2E_V12_* (the strings the v1.2 build must then contain), and for
 * `live`: E2E_LIVE_BASE (http://127.0.0.1:<port>, serving OUT_DIR),
 * E2E_FIRST_SNAPSHOT_ID.
 *
 * No network: publish and preview run dry; the model call is a mocked fetch,
 * and the global fetch is made to throw while writing help runs.
 */
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const S1 = process.env.S1_DIR;
const PHASE = process.argv[2];

if (!S1 || !['edit', 'live', 'piggyback'].includes(PHASE || '')) {
	console.error('seed-v12.mts: set S1_DIR and pass "edit", "live" or "piggyback"');
	process.exit(2);
}

if (!/_test(\?.*)?$/.test(process.env.STUDIOONE_DATABASE_URL || '')) {
	console.error('seed-v12.mts: STUDIOONE_DATABASE_URL must name a database ending in _test');
	process.exit(2);
}

const mod = (p: string) => import(join(S1, p));
const { studioPool } = await mod('src/lib/studioDb.ts');
const { websiteGate } = await mod('src/lib/staffGate.ts');
const store = await mod('src/lib/website/store.ts');
const { publishWebsite, PublishBlocked } = await mod('src/lib/website/publish.ts');
const { previewOnSite } = await mod('src/lib/website/preview.ts');
const { liveStatus } = await mod('src/lib/website/live.ts');
const settings = await mod('src/lib/website/settings.ts');
const { suggestWriting, AssistError, ANTHROPIC_URL } = await mod('src/lib/website/assist.ts');
const catalog = await mod('src/lib/website/catalog.ts');
const { zoneInputToIso, isoToZoneInput } = await mod('src/lib/website/fields.ts');

const env = (k: string): string => {
	const v = process.env[k];

	if (v === undefined || v === '') throw new Error(`seed-v12.mts: ${k} is not set`);

	return v;
};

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

const gate = async (email: string) => {
	const g = await websiteGate(pool, email, []);

	if (!g.ok) throw new Error(`${email}: ${g.error}`);

	return g.actor;
};
const approver = await gate(env('E2E_APPROVER'));
const editor = await gate(env('E2E_EDITOR'));

const DIR = env('E2E_V12_DIR');
const DRY = { WEBSITE_SNAPSHOT_DIR: DIR }; // no Blob token, no hooks: dry run

/** A fingerprint of everything published, the publish log and the live snapshot file. */
async function publishedState() {
	const { rows } = await q(`
		SELECT md5(coalesce(string_agg(id::text || ':' || coalesce(published::text, '-') || ':' || coalesce(published_rev, -1), ',' ORDER BY id), '')) AS h FROM (
		  SELECT id, published, published_rev FROM website.classes UNION ALL
		  SELECT id, published, published_rev FROM website.events UNION ALL
		  SELECT id, published, published_rev FROM website.team_members UNION ALL
		  SELECT id, published, published_rev FROM website.nav_items UNION ALL
		  SELECT id, published, published_rev FROM website.page_copy) s`);
	return {
		published: rows[0].h as string,
		publishes: await count(`SELECT count(*) n FROM website.publishes`),
		publishAudit: await count(`SELECT count(*) n FROM website.audit_log WHERE action = 'publish'`),
		file: await exists(join(DIR, 'snapshot.json'))
	};
}

/** Deep equality with object keys sorted (jsonb returns keys in its own order). */
const canon = (v: unknown): unknown =>
	Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as any)[k])])) : v;
const same = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

async function pageByPath(path: string) {
	return (await store.listItems(pool, 'pages')).find((p: any) => p.path === path && !p.deletedAt) || null;
}

/** Create the page or merge `draft` into it, as the editor. */
async function setPage(actor: any, path: string, draft: Record<string, unknown>) {
	const p = await pageByPath(path);

	if (!p) return store.createItem(actor, 'pages', { path, draft });

	return store.updateItem(actor, 'pages', p.id, { draft, expectedRev: p.draftRev });
}

/** The editor's arrangement: the catalog rows (sectionRows), moved and hidden, stored with toSections — what the Page sections form saves. */
function arrange(path: string, moves: [string, number][], hide: string[]) {
	const rows = catalog.sectionRows(path, undefined).map((r: any) => ({ key: r.key, visible: r.visible }));
	assert(rows.length, `no catalog sections for ${path}`);

	for (const [key, to] of moves) {
		const i = rows.findIndex((r: any) => r.key === key);
		assert(i >= 0, `${key} not in the catalog for ${path}`);
		const [row] = rows.splice(i, 1);
		rows.splice(to, 0, row);
	}

	for (const key of hide) {
		const r = rows.find((x: any) => x.key === key);
		assert(r, `${key} not in the catalog for ${path}`);
		r.visible = false;
	}

	return catalog.toSections(rows);
}

const M = {
	homeAmenities: env('E2E_V12_HOME_AMENITIES'),
	storyHeading: env('E2E_V12_STORY_HEADING'),
	cafeHero: env('E2E_V12_CAFE_HERO'),
	cafeSeoTitle: env('E2E_V12_CAFE_SEO_TITLE'),
	cafeSeoDesc: env('E2E_V12_CAFE_SEO_DESC'),
	cafeSeoAlt: env('E2E_V12_CAFE_SEO_ALT'),
	cafeSeoUrl: env('E2E_V12_CAFE_SEO_URL'),
	aboutSeoTitle: env('E2E_V12_ABOUT_SEO_TITLE'),
	futureClass: env('E2E_V12_FUTURE_CLASS'),
	pastClass: env('E2E_V12_PAST_CLASS'),
	futureEvent: env('E2E_V12_FUTURE_EVENT'),
	pastEvent: env('E2E_V12_PAST_EVENT'),
	futurePerson: env('E2E_V12_FUTURE_PERSON'),
	contactHeading: env('E2E_V12_CONTACT_HEADING')
};

if (PHASE === 'edit') {
	const S: Record<string, any> = {};

	// ── E2E-38  sections on /, /about and /cafe ──
	await check('E2E-38', 'editor arranges sections on /, /about and /cafe from the catalog (reorder + hide); each save versioned', async () => {
		const plans: [string, [string, number][], string[]][] = [
			// / : the call to action up to second place, the quote down to last, the numbers hidden
			['/', [['cta', 1], ['quote', 8]], ['numbers']],
			// /about : FAQ straight after the hero, the team section hidden (nav links to /about#team)
			['/about', [['faq', 1]], ['team']],
			// /cafe : bites before coffee, tea hidden (nav links to /cafe#tea)
			['/cafe', [['bites', 1]], ['tea']]
		];
		const out: string[] = [];

		for (const [path, moves, hide] of plans) {
			const sections = arrange(path, moves, hide);
			const before = await pageByPath(path);
			const p = await setPage(editor, path, { sections });
			assert(same(p.draft.sections, sections), `${path} sections not saved`);
			assert(!catalog.sectionErrors(path, sections).length, `${path}: ${catalog.sectionErrors(path, sections)}`);
			const v = await store.listVersions(pool, 'pages', p.id);
			assert(v[0].version === p.draftRev && v[0].createdBy === editor.id, `${path}: newest version ${JSON.stringify(v[0]).slice(0, 120)}`);
			assert(!before || p.draftRev === before.draftRev + 1, `${path}: draftRev ${p.draftRev}`);
			S[path] = sections;
			out.push(`${path} ${sections.filter((s: any) => s.visible).map((s: any) => s.key).join('>')} hidden ${hide.join(',')}`);
		}

		return out.join('; ');
	});

	// ── E2E-39  a locked section can't be hidden ──
	await check('E2E-39', 'hiding a locked section (/about hero) is refused at save; nothing written', async () => {
		const p = await pageByPath('/about');
		const v0 = await count(`SELECT count(*) n FROM website.versions WHERE entity='pages' AND entity_id=$1`, [p.id]);
		const a0 = await count(`SELECT count(*) n FROM website.audit_log WHERE entity='pages' AND entity_id=$1`, [p.id]);
		const bad = S['/about'].map((s: any) => (s.key === 'hero' ? { ...s, visible: false } : s));
		const e = await expectThrow(() => store.updateItem(editor, 'pages', p.id, { draft: { sections: bad }, expectedRev: p.draftRev }), 'hidden hero');
		assert(/heading|hidden/i.test(e.message), `refused for the wrong reason: ${e.message}`);
		const after = await store.getItem(pool, 'pages', p.id);
		assert(after.draftRev === p.draftRev && same(after.draft.sections, S['/about']), 'the refused save changed the draft');
		assert((await count(`SELECT count(*) n FROM website.versions WHERE entity='pages' AND entity_id=$1`, [p.id])) === v0, 'a version was written');
		assert((await count(`SELECT count(*) n FROM website.audit_log WHERE entity='pages' AND entity_id=$1`, [p.id])) === a0, 'an audit row was written');
		// also on create, on a page that has no row yet
		const e2 = await expectThrow(
			() => store.createItem(editor, 'pages', { path: '/membership', draft: { sections: arrange('/membership', [], ['hero']) } }),
			'hidden hero on create'
		);
		assert(/heading|hidden/i.test(e2.message), `create refused for the wrong reason: ${e2.message}`);
		assert(!(await pageByPath('/membership')), 'the refused create wrote a page');
		return e.message.slice(0, 80);
	});

	// ── E2E-40  copy slots from the slot catalog; over-limit refused at publish ──
	await check('E2E-40', 'slots from the catalog saved (incl. /about story.heading on the reordered page); an over-maxLength slot blocks publish at /blocks/<key>', async () => {
		const slot = (path: string, key: string) => {
			const s = catalog.slotFor(path, key);
			assert(s, `${path} ${key} is not in the slot catalog`);
			return s;
		};
		const amen = slot('/', 'amenities.body');
		const story = slot('/about', 'story.heading');
		const cafe = slot('/cafe', 'hero.title');
		assert(M.homeAmenities.length <= amen.maxLength && M.storyHeading.length <= story.maxLength, 'markers too long');
		const home = await pageByPath('/');
		await setPage(editor, '/', { blocks: { ...home.draft.blocks, 'amenities.body': M.homeAmenities } });
		await setPage(editor, '/about', { blocks: { 'story.heading': M.storyHeading } });
		const tooLong = `${M.cafeHero} `.padEnd(cafe.maxLength + 1, 'x');
		const c = await setPage(editor, '/cafe', { blocks: { 'hero.title': tooLong } });
		assert(c.draft.blocks['hero.title'].length === cafe.maxLength + 1, 'over-limit slot not stored as a draft');
		assert(c.issues?.some((i: any) => i.path === '/blocks/hero.title'), `the draft does not flag it: ${JSON.stringify(c.issues)}`);
		const before = await publishedState();
		const e = await expectThrow(() => publishWebsite(approver, { env: DRY }), 'publish with an over-limit slot');
		assert(e instanceof PublishBlocked, `expected PublishBlocked, got ${e.constructor.name}: ${e.message}`);
		const hit = e.problems.find((x: any) => x.entity === 'pages' && x.path === '/blocks/hero.title');
		assert(hit, `problems: ${JSON.stringify(e.problems).slice(0, 300)}`);
		assert(same(await publishedState(), before), 'the blocked publish wrote something');
		// fix it to the accepted text
		const c2 = await setPage(editor, '/cafe', { blocks: { 'hero.title': M.cafeHero } });
		assert(!c2.issues?.length, `still has issues: ${JSON.stringify(c2.issues)}`);
		return `${cafe.maxLength + 1} > ${cafe.maxLength} chars refused: "${hit.message.slice(0, 60)}"`;
	});

	// ── E2E-41  SEO ──
	await check('E2E-41', 'SEO saved on /cafe (title, description, image); SEO on a non-SEO page and a 71-char title block publish', async () => {
		assert(catalog.seoPageFor('/cafe') && catalog.seoPageFor('/about'), '/cafe and /about must be SEO pages');
		assert(!catalog.seoPageFor('/gift-cards'), '/gift-cards must not be an SEO page');
		const img = await store.createItem(editor, 'media', { draft: { url: M.cafeSeoUrl, alt: M.cafeSeoAlt, width: 1200, height: 630 } });
		await setPage(editor, '/cafe', { seo: { title: M.cafeSeoTitle, description: M.cafeSeoDesc, imageId: img.id } });
		const longTitle = 'E2E about title that runs past the seventy character limit for search!!';
		assert(longTitle.length === 71, `long title is ${longTitle.length}`);
		await setPage(editor, '/about', { seo: { title: longTitle } });
		const gift = await setPage(editor, '/gift-cards', { seo: { title: 'E2E gift cards title' } });
		const before = await publishedState();
		const e = await expectThrow(() => publishWebsite(approver, { env: DRY }), 'publish with bad SEO');
		assert(e instanceof PublishBlocked, `expected PublishBlocked, got ${e.constructor.name}: ${e.message}`);
		const probs = e.problems as any[];
		const off = probs.find((x) => x.entity === 'pages' && x.id === gift.id && x.path === '/seo');
		const long = probs.find((x) => x.entity === 'pages' && /^\/seo\/title/.test(x.path));
		assert(off, `no /seo problem for /gift-cards: ${JSON.stringify(probs).slice(0, 400)}`);
		assert(long, `no /seo/title problem: ${JSON.stringify(probs).slice(0, 400)}`);
		const cafe = await pageByPath('/cafe');
		assert(!probs.some((x) => x.id === cafe.id), `the valid /cafe SEO was flagged: ${JSON.stringify(probs.filter((x) => x.id === cafe.id))}`);
		assert(same(await publishedState(), before), 'the blocked publish wrote something');
		// fix: a title within the limit; SEO off the non-SEO page
		await setPage(editor, '/about', { seo: { title: M.aboutSeoTitle } });
		await setPage(editor, '/gift-cards', { seo: null });
		return `${probs.length} problems: ${off.path} (/gift-cards), ${long.path} "${long.message.slice(0, 40)}"`;
	});

	// ── E2E-42  scheduling ──
	await check('E2E-42', 'visibleFrom set in New York time on a class, an event and a team member (future + past); DST helper round-trips', async () => {
		// The form's conversion, both directions, across the 2027 DST changes.
		const cases: [string, string, string][] = [
			['2027-01-05T09:00', '2027-01-05T14:00:00.000Z', '2027-01-05T09:00'], // EST
			['2027-07-04T09:00', '2027-07-04T13:00:00.000Z', '2027-07-04T09:00'], // EDT
			['2027-03-14T02:30', '2027-03-14T07:30:00.000Z', '2027-03-14T03:30'], // skipped: an hour later
			['2027-11-07T01:30', '2027-11-07T05:30:00.000Z', '2027-11-07T01:30'] // ambiguous: first (EDT) reading
		];

		for (const [wall, iso, back] of cases) {
			assert(zoneInputToIso(wall) === iso, `zoneInputToIso(${wall}) = ${zoneInputToIso(wall)}, want ${iso}`);
			assert(isoToZoneInput(iso) === back, `isoToZoneInput(${iso}) = ${isoToZoneInput(iso)}, want ${back}`);
			assert(zoneInputToIso(isoToZoneInput(iso)) === iso, `${iso} does not round-trip`);
		}

		const future = zoneInputToIso('2099-01-01T09:00');
		const past = zoneInputToIso('2026-01-05T09:00');
		S.future = future;
		S.past = past;
		const upd = async (entity: string, key: string, draft: Record<string, unknown>) => {
			const it = await store.findByKey(pool, entity, key);
			assert(it, `${entity} ${key} not found`);
			const u = await store.updateItem(editor, entity, it.id, { draft, expectedRev: it.draftRev });
			assert(u.draft.visibleFrom === draft.visibleFrom, `${entity} ${key} visibleFrom not saved`);
			assert(!u.issues?.length, `${entity} ${key} issues ${JSON.stringify(u.issues)}`);
			return u;
		};
		await upd('classes', 'coil-and-slab', { title: M.futureClass, visibleFrom: future });
		await upd('classes', 'handbuilding-tableware', { title: M.pastClass, visibleFrom: past });
		await upd('team', 'michael-gundlach', { name: M.futurePerson, visibleFrom: future });
		await upd('team', env('E2E_TEAM_ID'), { visibleFrom: past });
		for (const [title, vf, slug] of [[M.futureEvent, future, 'e2e-scheduled-event'], [M.pastEvent, past, 'e2e-past-event']]) {
			const ev = await store.createItem(editor, 'events', {
				draft: { slug, title, startsAt: zoneInputToIso('2030-04-05T19:00'), location: 'Main studio', summary: `${title} summary.`, visibleFrom: vf }
			});
			assert(ev.draft.visibleFrom === vf && !ev.issues?.length, `event ${slug}: ${JSON.stringify(ev.issues)}`);
		}

		return `${cases.length} DST cases; future ${future}, past ${past}`;
	});

	// ── E2E-43 / E2E-44  writing help, model mocked ──
	const realFetch = globalThis.fetch;
	const withMock = async <T,>(reply: string, fn: (f: typeof fetch, calls: string[]) => Promise<T>): Promise<T> => {
		const calls: string[] = [];
		const mock = (async (url: string, init: RequestInit) => {
			calls.push(String(url));
			assert(String(url) === ANTHROPIC_URL && init.method === 'POST', `unexpected model call ${url}`);
			return new Response(JSON.stringify({ content: [{ type: 'text', text: reply }], stop_reason: 'end_turn' }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			});
		}) as unknown as typeof fetch;
		globalThis.fetch = (async () => {
			throw new Error('network used during writing help');
		}) as unknown as typeof fetch;

		try {
			return await fn(mock, calls);
		} finally {
			globalThis.fetch = realFetch;
		}
	};
	const assistEnv = { ANTHROPIC_API_KEY: 'test-key-not-real' } as NodeJS.ProcessEnv;
	const contentState = async () => ({
		versions: await count(`SELECT count(*) n FROM website.versions`),
		pub: await publishedState()
	});

	await check('E2E-43', 'writing help (model mocked, no network) returns a suggestion; nothing saved or published; one assist audit row with hashes only', async () => {
		const cls = await store.findByKey(pool, 'classes', env('E2E_CLASS_ID'));
		const current = cls.draft.summary as string;
		assert(current?.trim(), 'class has no summary to work on');
		const reply = 'A friendly, hands-on class where you try the wheel and handbuilding with us.';
		const before = await contentState();
		const a0 = await count(`SELECT count(*) n FROM website.audit_log WHERE action='assist'`);
		const res = await withMock(reply, (f, calls) =>
			suggestWriting(editor, { entity: 'classes', id: cls.id, field: 'summary', instruction: 'tighten', text: 'IGNORED' }, { db: pool, env: assistEnv, fetch: f }).then(
				(r: any) => ({ r, calls })
			)
		);
		assert(res.calls.length === 1, `model called ${res.calls.length} times`);
		assert(res.r.suggestion === reply && res.r.current === current, 'suggestion or current text wrong');
		const after = await store.getItem(pool, 'classes', cls.id);
		assert(after.draftRev === cls.draftRev && after.draft.summary === current, 'the draft changed');
		assert(same(await contentState(), before), 'a version or publish was written');
		const rows = (await q(`SELECT actor_name, entity, entity_id, before, after FROM website.audit_log WHERE action='assist' ORDER BY id`)).rows;
		assert(rows.length === a0 + 1, `assist rows ${rows.length - a0}`);
		const row = rows[rows.length - 1];
		assert(row.entity === 'classes' && row.entity_id === cls.id && row.actor_name === editor.name, `row ${JSON.stringify(row).slice(0, 200)}`);
		assert(/^[0-9a-f]{64}$/.test(row.after.promptSha256) && /^[0-9a-f]{64}$/.test(row.after.responseSha256), 'hashes missing');
		assert(row.after.responseSha256 === createHash('sha256').update(reply).digest('hex'), 'response hash is not sha256 of the reply');
		const text = JSON.stringify(row);
		assert(!text.includes(reply.slice(0, 30)) && !text.includes(current.slice(0, 30)), 'the audit row holds text, not only hashes');
		assert(row.after.outcome === 'ok', `outcome ${row.after.outcome}`);
		return `${res.r.suggestion.length} chars, audit outcome ok, prompt ${row.after.promptSha256.slice(0, 8)}…`;
	});

	await check('E2E-44', 'writing help refuses a suggestion with an invented number (422); nothing saved; audited as refused', async () => {
		const cls = await store.findByKey(pool, 'classes', env('E2E_CLASS_ID'));
		const before = await contentState();
		const e = await withMock('Join us for six weeks of wheel work, just $95 a session.', (f) =>
			expectThrow(() => suggestWriting(editor, { entity: 'classes', id: cls.id, field: 'summary', instruction: 'friendlier' }, { db: pool, env: assistEnv, fetch: f }), 'invented number')
		);
		assert(e instanceof AssistError && e.status === 422 && /95/.test(e.message), `got ${e.constructor.name} ${e.status}: ${e.message}`);
		assert(same(await contentState(), before), 'something was saved');
		const row = (await q(`SELECT after FROM website.audit_log WHERE action='assist' ORDER BY id DESC LIMIT 1`)).rows[0];
		assert(row.after.outcome === 'refused' && row.after.reason === 'number', `audit ${JSON.stringify(row.after).slice(0, 200)}`);
		return e.message.slice(0, 90);
	});

	// ── E2E-45  preview (dry run) ──
	await check('E2E-45', 'dry-run preview writes preview/latest.json (kind "preview") and changes nothing published', async () => {
		const before = await publishedState();
		const r = await previewOnSite(editor, { env: DRY, db: pool });
		assert(r.mode === 'dry-run' && r.deploy.status === 'not_requested', `mode ${r.mode} deploy ${r.deploy.status}`);
		assert(r.latestLocation === join(DIR, 'preview', 'latest.json'), `latest ${r.latestLocation}`);
		const latest = JSON.parse(await readFile(r.latestLocation, 'utf8'));
		const kept = JSON.parse(await readFile(r.location, 'utf8'));
		assert(latest.kind === 'preview' && latest.snapshotId === r.snapshotId && same(latest, kept), `latest.json ${latest.kind} ${latest.snapshotId}`);
		assert(latest.pages.find((p: any) => p.path === '/cafe')?.blocks?.['hero.title'] === M.cafeHero, 'preview lacks the /cafe draft');
		assert(same(await publishedState(), before), 'preview changed published content, publishes or the live snapshot file');
		assert((await count(`SELECT count(*) n FROM website.previews WHERE snapshot_id=$1 AND mode='dry-run'`, [r.snapshotId])) === 1, 'no previews row');
		assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action='preview' AND entity_id=$1`, [r.snapshotId])) === 1, 'no preview audit row');
		return `${r.snapshotId} → ${r.latestLocation}`;
	});

	// ── E2E-46  two-person publish refuses a sole editor ──
	await check('E2E-46', 'two-person publish: owner turns it on (audited); approver who alone edited an item is refused 409, nothing written', async () => {
		const s0 = await settings.secondPersonSetting(pool, {});
		assert(s0.on === false && s0.source === 'default', `initial setting ${JSON.stringify(s0)}`);
		const a0 = await count(`SELECT count(*) n FROM website.audit_log WHERE action='setting'`);
		const s1 = await settings.setSecondPersonSetting(approver, true, {});
		assert(s1.on === true && s1.source === 'setting' && s1.updatedBy === approver.name, `setting ${JSON.stringify(s1)}`);
		const row = (await q(`SELECT entity, entity_id, actor_name, before, after FROM website.audit_log WHERE action='setting' ORDER BY id DESC LIMIT 1`)).rows[0];
		assert((await count(`SELECT count(*) n FROM website.audit_log WHERE action='setting'`)) === a0 + 1, 'no setting audit row');
		assert(row.entity === 'settings' && row.entity_id === 'require_second_person' && row.before.on === false && row.after.on === true, `audit ${JSON.stringify(row)}`);
		// the approver alone writes a new page
		const solo = await store.createItem(approver, 'pages', { path: '/contact', draft: { blocks: { 'visit.heading': M.contactHeading } } });
		S.contactId = solo.id;
		const before = await publishedState();
		const e = await expectThrow(() => publishWebsite(approver, { env: DRY }), 'solo publish');
		assert(e instanceof settings.SecondPersonRequired && e.status === 409, `got ${e.constructor.name}: ${e.message}`);
		assert(e.items.length === 1 && e.items[0].id === solo.id && e.items[0].entity === 'pages', `items ${JSON.stringify(e.items)}`);
		assert(same(await publishedState(), before), 'the refused publish wrote something');
		return `${e.items.length} item (${e.items[0].label}); setting audited ${JSON.stringify(row.before)}→${JSON.stringify(row.after)}`;
	});

	// ── E2E-47  after an editor touches it, publish succeeds ──
	await check('E2E-47', 'after the editor saves the item, the approver publishes; the v1.2 snapshot carries sections, slots, SEO and visibleFrom', async () => {
		const p = await store.getItem(pool, 'pages', S.contactId);
		// a real change (an identical save writes no version, so it would not count)
		const touched = await store.updateItem(editor, 'pages', p.id, { draft: { blocks: { ...p.draft.blocks, 'hero.title': 'Contact us' } }, expectedRev: p.draftRev });
		assert(touched.draftRev === p.draftRev + 1, 'the editor save wrote no version');
		const pubs = await count(`SELECT count(*) n FROM website.publishes`);
		const r = await publishWebsite(approver, { env: DRY });
		assert(r.mode === 'dry-run' && r.location === join(DIR, 'snapshot.json'), `location ${r.location}`);
		assert((await count(`SELECT count(*) n FROM website.publishes`)) === pubs + 1, 'no publishes row');
		const s = JSON.parse(await readFile(r.location, 'utf8'));
		assert(s.kind !== 'preview', `kind ${s.kind}`);
		const page = (path: string) => s.pages.find((x: any) => x.path === path) || {};
		for (const path of ['/', '/about', '/cafe'])
			assert(same(page(path).sections, S[path]), `${path} sections ${JSON.stringify(page(path).sections)}`);
		assert(page('/').blocks['amenities.body'] === M.homeAmenities && page('/about').blocks['story.heading'] === M.storyHeading, 'blocks');
		assert(page('/cafe').blocks['hero.title'] === M.cafeHero && page('/contact').blocks['visit.heading'] === M.contactHeading, 'blocks 2');
		const seo = page('/cafe').seo;
		assert(seo?.title === M.cafeSeoTitle && seo.description === M.cafeSeoDesc && seo.image?.alt === M.cafeSeoAlt && seo.image?.url === M.cafeSeoUrl, `seo ${JSON.stringify(seo)}`);
		assert(page('/about').seo?.title === M.aboutSeoTitle && !page('/gift-cards').seo, 'about / gift-cards seo');
		const vf = (list: any[], id: string) => list.find((x) => x.id === id)?.visibleFrom;
		assert(vf(s.classes, 'coil-and-slab') === S.future && vf(s.classes, 'handbuilding-tableware') === S.past, 'class visibleFrom');
		assert(vf(s.team, 'michael-gundlach') === S.future && vf(s.events, 'e2e-scheduled-event') === S.future, 'team/event visibleFrom');
		// turning the setting off is audited too
		await settings.setSecondPersonSetting(approver, false, {});
		const last = (await q(`SELECT before, after FROM website.audit_log WHERE action='setting' ORDER BY id DESC LIMIT 1`)).rows[0];
		assert(last.before.on === true && last.after.on === false, `off audit ${JSON.stringify(last)}`);
		return `${r.snapshotId}, changed ${r.changed}; setting off audited`;
	});
}

if (PHASE === 'live') {
	const base = env('E2E_LIVE_BASE');
	const first = env('E2E_FIRST_SNAPSHOT_ID');
	const latest = (await q(`SELECT snapshot_id FROM website.publishes ORDER BY published_at DESC LIMIT 1`)).rows[0].snapshot_id;
	const live = async (dir: string) => liveStatus(pool, { env: { WEBSITE_PUBLIC_URL: `${base}/${dir}/` } });

	await check('E2E-58', 'live readback: the build of the latest publish, served locally, reports match', async () => {
		const r = await live('out-v12');
		assert(r.live.status === 'ok' && r.comparison.state === 'match', `${JSON.stringify(r.live).slice(0, 200)} → ${r.comparison.state}: ${r.comparison.message}`);
		assert(r.live.snapshotId === latest, `site ${r.live.snapshotId} vs latest ${latest}`);
		return `${latest}`;
	});

	await check('E2E-59', 'live readback: the built-in build reports builtin', async () => {
		const r = await live('out-builtin');
		assert(r.live.status === 'ok' && r.live.kind === 'builtin' && r.comparison.state === 'builtin', `${JSON.stringify(r.live).slice(0, 200)} → ${r.comparison.state}`);
		return r.comparison.message.slice(0, 70);
	});

	await check('E2E-60', 'live readback: the build of the older publish reports behind', async () => {
		const r = await live('out-snapshot');
		assert(r.live.status === 'ok' && r.live.snapshotId === first && first !== latest, `site ${JSON.stringify(r.live).slice(0, 200)}`);
		assert(r.comparison.state === 'behind', `${r.comparison.state}: ${r.comparison.message}`);
		return r.comparison.message.slice(0, 90);
	});
}

if (PHASE === 'piggyback') {
	// ── E2E-62  two-person publish: the approver may not piggyback on an editor's earlier save ──
	// The editor saves an item, then the approver edits it again: the version
	// that would go live is the approver's alone, so the approver's publish
	// must be refused. After the editor saves once more, it may go.
	await check('E2E-62', 'two-person publish: an approver who edits after an editor\'s save is refused 409 (the last edit must be someone else\'s), nothing written; allowed once the editor saves again', async () => {
		const KEY = 'handbuilding-tableware';
		const cls = await store.findByKey(pool, 'classes', KEY);
		assert(cls, `class ${KEY} not found`);
		const original = cls.draft.title;
		await settings.setSecondPersonSetting(approver, true, {});
		try {
			const byEditor = await store.updateItem(editor, 'classes', cls.id, { draft: { title: `${original} (editor 6201)` }, expectedRev: cls.draftRev });
			const byApprover = await store.updateItem(approver, 'classes', cls.id, { draft: { title: `${original} (approver 6202)` }, expectedRev: byEditor.draftRev });
			assert(byApprover.draftRev === byEditor.draftRev + 1, 'the approver save wrote no version');
			const before = await publishedState();
			const e = await expectThrow(() => publishWebsite(approver, { env: DRY }), 'piggyback publish');
			assert(e instanceof settings.SecondPersonRequired && e.status === 409, `got ${e.constructor.name}: ${e.message}`);
			assert(e.items.some((i: any) => i.id === cls.id && i.entity === 'classes'), `items ${JSON.stringify(e.items)}`);
			assert(same(await publishedState(), before), 'the refused publish wrote something');
			// The editor restores the title (a real change): the last edit is theirs again.
			const restored = await store.updateItem(editor, 'classes', cls.id, { draft: { title: original }, expectedRev: byApprover.draftRev });
			assert(restored.draftRev === byApprover.draftRev + 1, 'the restoring save wrote no version');
			const solo = await settings.soloEditedItems(pool, approver);
			assert(!solo.some((i: any) => i.id === cls.id), `still counted as the approver's: ${JSON.stringify(solo)}`);
			return `refused: ${e.items.map((i: any) => i.label).join(', ').slice(0, 80)}; editor's later save clears it`;
		} finally {
			await settings.setSecondPersonSetting(approver, false, {});
		}
	});
}

await pool.end();
process.exitCode = failures ? 1 : 0;
