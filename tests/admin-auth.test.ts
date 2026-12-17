import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { gateConfig, hashPassword, issueSession, parseHash, parseUsers, readSession, verifyLogin, verifyPassword, type GateConfig } from "../src/lib/admin-auth";

// The lowest cost parseHash accepts, so the suite stays quick.
const CHEAP = { N: 1 << 14, r: 8, p: 1 };
const SECRET = "s".repeat(32);
const PW = { "dev-engineer": "dev-password-for-tests", "operations-manager": "ops-password-for-tests" };

type Users = Extract<GateConfig, { mode: "users" }>;

async function entries(names: (keyof typeof PW)[]): Promise<string> {
    return (await Promise.all(names.map(async (n) => `${n}:${await hashPassword(PW[n], CHEAP)}`))).join("\n");
}

function users(raw: string, secret = SECRET): Users {
    const c = gateConfig({ ADMIN_USERS: raw, ADMIN_SESSION_SECRET: secret });
    assert.equal(c.mode, "users");
    return c as Users;
}

describe("password hashes", () => {
    test("scrypt$N$r$p$salt$hash, base64url, verifies only the right password", async () => {
        const encoded = await hashPassword("correct horse battery", CHEAP);
        assert.match(encoded, /^scrypt\$16384\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
        const h = parseHash(encoded)!;
        assert.ok(await verifyPassword("correct horse battery", h));
        assert.ok(!(await verifyPassword("correct horse batterY", h)));
        assert.ok(!(await verifyPassword("", h)));
        assert.notEqual(await hashPassword("correct horse battery", CHEAP), encoded, "salted");
    });
    test("the default cost is 2^15", async () => {
        assert.match(await hashPassword("x".repeat(14)), /^scrypt\$32768\$8\$1\$/);
    });
    test("malformed or out-of-bounds hashes are refused", async () => {
        const good = await hashPassword("pw-pw-pw-pw-pw", CHEAP);
        const [, , , , salt, hash] = good.split("$");
        for (const bad of ["", "bcrypt$x", good.replace("scrypt", "SCRYPT"), `scrypt$1024$8$1$${salt}$${hash}`, `scrypt$20000$8$1$${salt}$${hash}`,
            `scrypt$2097152$8$1$${salt}$${hash}`, `scrypt$16384$0$1$${salt}$${hash}`, `scrypt$16384$8$99$${salt}$${hash}`, `scrypt$16384$8$1$AAAA$${hash}`,
            `scrypt$16384$8$1$${salt}$AAAA`, `scrypt$16384$8$1$${salt}$${hash}=`, `${good}$extra`]) {
            assert.equal(parseHash(bad), null, bad);
        }
    });
});

describe("parseUsers", () => {
    test("comma- or newline-separated, blank entries ignored", async () => {
        const a = await hashPassword("pw-pw-pw-pw-pw", CHEAP);
        for (const raw of [`dev-engineer:${a},product-owner:${a}`, `dev-engineer:${a}\n\nproduct-owner:${a}\n`, ` dev-engineer:${a} ,\r\n product-owner:${a} `]) {
            const r = parseUsers(raw);
            assert.ok(r.ok, raw);
            assert.deepEqual([...r.users.keys()], ["dev-engineer", "product-owner"]);
        }
    });
    test("bad usernames, bad hashes and duplicates fail the whole list, without echoing the hash", async () => {
        const a = await hashPassword("pw-pw-pw-pw-pw", CHEAP);
        for (const raw of [`Dev-Engineer:${a}`, `x:${a}`, `dev.engineer:${a}`, `${"a".repeat(41)}:${a}`, `:${a}`, a, "dev-engineer:not-a-hash",
            `dev-engineer:${a},dev-engineer:${a}`, `dev-engineer:${a},product-owner`]) {
            const r = parseUsers(raw);
            assert.ok(!r.ok, raw);
            assert.ok(!r.error.includes(a.split("$")[5]), "no hash in the error");
        }
        assert.ok(!parseUsers(" , \n ").ok);
    });
});

describe("gateConfig", () => {
    test("ADMIN_USERS unset: the shared login, or locked for setup", () => {
        assert.deepEqual(gateConfig({ ADMIN_PASSWORD: "pw" }), { mode: "shared", username: "admin", password: "pw" });
        assert.deepEqual(gateConfig({ ADMIN_PASSWORD: "pw", ADMIN_USERNAME: "Chris" }), { mode: "shared", username: "chris", password: "pw" });
        assert.deepEqual(gateConfig({ ADMIN_USERS: "  \n ", ADMIN_PASSWORD: "pw" }), { mode: "shared", username: "admin", password: "pw" }, "blank counts as unset");
        assert.deepEqual(gateConfig({}), { mode: "locked", reason: "setup" });
    });
    test("ADMIN_USERS set: the shared password is not a way in, even alongside", async () => {
        const c = gateConfig({ ADMIN_USERS: await entries(["dev-engineer"]), ADMIN_SESSION_SECRET: SECRET, ADMIN_PASSWORD: "pw" });
        assert.equal(c.mode, "users");
    });
    test("fails closed on a missing or short secret, or a bad list, and logs no values", async (t) => {
        const errors: string[] = [];
        t.mock.method(console, "error", (m: string) => { errors.push(m); });
        const raw = await entries(["dev-engineer"]);
        const shortSecret = "short-secret-value";
        for (const env of [{ ADMIN_USERS: raw }, { ADMIN_USERS: raw, ADMIN_SESSION_SECRET: shortSecret }, { ADMIN_USERS: "dev-engineer:garbage-hash-value", ADMIN_SESSION_SECRET: SECRET }]) {
            assert.deepEqual(gateConfig({ ...env, ADMIN_PASSWORD: "pw" }), { mode: "locked", reason: "invalid" });
        }
        assert.ok(errors.length >= 1);
        for (const e of errors) {
            assert.match(e, /^\[admin-gate\]/);
            for (const secretish of [shortSecret, "garbage-hash-value", raw.split("$")[5], SECRET]) assert.ok(!e.includes(secretish), e);
        }
    });
});

describe("verifyLogin", () => {
    test("the right password signs in; anything else doesn't", async () => {
        const c = users(await entries(["dev-engineer", "operations-manager"]));
        assert.equal((await verifyLogin(c, "dev-engineer", PW["dev-engineer"]))?.username, "dev-engineer");
        assert.equal((await verifyLogin(c, " Dev-Engineer ", PW["dev-engineer"]))?.username, "dev-engineer", "trimmed, case-folded");
        assert.equal(await verifyLogin(c, "dev-engineer", PW["operations-manager"]), null, "someone else's password");
        assert.equal(await verifyLogin(c, "nobody", PW["dev-engineer"]), null);
        assert.equal(await verifyLogin(c, "bad.name!", PW["dev-engineer"]), null);
    });
    test("an unknown username costs a full scrypt, like a wrong password", async () => {
        const c = users(await entries(["dev-engineer"]));
        const time = async (name: string) => {
            const t0 = performance.now();
            for (let i = 0; i < 4; i++) await verifyLogin(c, name, "wrong-password-xyz");
            return performance.now() - t0;
        };
        await time("dev-engineer"); // warm up
        const known = await time("dev-engineer");
        const unknown = await time("nobody-here");
        const malformed = await time("NOT VALID");
        for (const t of [unknown, malformed]) assert.ok(t > known * 0.5 && t < known * 2, `known ${known.toFixed(0)}ms vs ${t.toFixed(0)}ms`);
    });
});

describe("v2 sessions", () => {
    const DAY = 864e5;

    test("issue and read: v2.<username>.<exp>.<hmac>", async () => {
        const c = users(await entries(["dev-engineer", "operations-manager"]));
        const exp = Date.now() + DAY;
        const v = issueSession(c.secret, c.users.get("dev-engineer")!, exp);
        assert.match(v, new RegExp(`^v2\\.dev-engineer\\.${exp}\\.[A-Za-z0-9_-]{43}$`));
        assert.equal(readSession(c, v)?.username, "dev-engineer");
    });

    test("expired, tampered, renamed, v1 or foreign cookies are refused", async () => {
        const raw = await entries(["dev-engineer", "operations-manager"]);
        const c = users(raw);
        const exp = Date.now() + DAY;
        const v = issueSession(c.secret, c.users.get("dev-engineer")!, exp);
        const [, , , mac] = v.split(".");
        assert.equal(readSession(c, issueSession(c.secret, c.users.get("dev-engineer")!, Date.now() - 1)), null, "expired");
        assert.equal(readSession(c, `v2.operations-manager.${exp}.${mac}`), null, "someone else's name on my signature");
        assert.equal(readSession(c, `v2.dev-engineer.${exp + 1}.${mac}`), null, "extended expiry");
        assert.equal(readSession(c, v.slice(0, -2) + (v.endsWith("AA") ? "BB" : "AA")), null, "tampered mac");
        assert.equal(readSession(c, `${exp}.deadbeef`), null, "v1 cookie");
        assert.equal(readSession(c, `v1.dev-engineer.${exp}.${mac}`), null);
        assert.equal(readSession(c, `v2.dev-engineer.${exp}.${mac}.x`), null);
        assert.equal(readSession(c, undefined), null);
        const other = users(raw, "t".repeat(32));
        assert.equal(readSession(other, v), null, "another secret");
    });

    test("a user removed from ADMIN_USERS, or given a new password, is signed out", async () => {
        const devLine = await entries(["dev-engineer"]);
        const opsLine = await entries(["operations-manager"]);
        const both = users(`${devLine}\n${opsLine}`);
        const exp = Date.now() + DAY;
        const ops = issueSession(both.secret, both.users.get("operations-manager")!, exp);
        const dev = issueSession(both.secret, both.users.get("dev-engineer")!, exp);
        const without = users(devLine);
        assert.equal(readSession(without, ops), null, "removed");
        assert.equal(readSession(without, dev)?.username, "dev-engineer", "everyone else stays signed in");
        const rehashed = users(`${devLine}\n${await entries(["operations-manager"])}`);
        assert.equal(readSession(rehashed, ops), null, "new hash");
    });
});
