/* --------------------------------------------------------------------------
   npm run admin:hash-password -- <username>

   Makes one ADMIN_USERS entry for the admin gate: asks for the password twice
   without echoing it (or, when stdin isn't a terminal, reads one line from
   it), then prints `username:scrypt$...` to paste into Vercel. The password is
   never an argument, never printed and never written anywhere.

   Prompts go to stderr and the entry to stdout, so
       npm run -s admin:hash-password -- dev-engineer > entry.txt
   captures only the entry. See src/lib/admin-auth.ts and README, "Admin
   accounts".
   -------------------------------------------------------------------------- */

import { PASSWORD_MIN, USERNAME_RE, hashPassword } from "../../src/lib/admin-auth";

function fail(message: string): never {
    process.stderr.write(`${message}\n`);
    process.exit(1);
}

/** One line from a terminal, without echo. Ctrl-C aborts. */
function askHidden(prompt: string): Promise<string> {
    return new Promise((resolve) => {
        const input = process.stdin;
        process.stderr.write(prompt);
        input.setRawMode(true);
        input.resume();
        input.setEncoding("utf8");
        let value = "";
        const onData = (chunk: string) => {
            for (const ch of chunk) {
                if (ch === "\u0003") { process.stderr.write("\n"); process.exit(130); }
                if (ch === "\r" || ch === "\n" || ch === "\u0004") {
                    input.setRawMode(false);
                    input.pause();
                    input.off("data", onData);
                    process.stderr.write("\n");
                    resolve(value);
                    return;
                }
                if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
                else if (ch >= " ") value += ch;
            }
        };
        input.on("data", onData);
    });
}

/** The first line of stdin, for scripted use: `printf '%s\n' "$PW" | npm run ...`. */
async function readLine(): Promise<string> {
    let data = "";
    for await (const chunk of process.stdin) {
        data += chunk;
        if (data.includes("\n")) break;
    }
    return data.split(/\r?\n/)[0];
}

async function main() {
    const args = process.argv.slice(2);
    if (args.length !== 1) fail("Usage: npm run admin:hash-password -- <username>\nThe password is asked for, never passed as an argument.");
    const username = args[0].trim().toLowerCase();
    if (!USERNAME_RE.test(username)) fail("The username must be 2–40 lowercase letters, digits or hyphens, e.g. dev-engineer.");

    let password: string;
    if (process.stdin.isTTY) {
        password = await askHidden(`Password for ${username} (at least ${PASSWORD_MIN} characters): `);
        if (password.length >= PASSWORD_MIN) {
            const again = await askHidden("Same password again: ");
            if (again !== password) fail("The two passwords don't match. Nothing was printed.");
        }
    } else {
        password = await readLine();
    }
    if (password.length < PASSWORD_MIN) fail(`The password must be at least ${PASSWORD_MIN} characters. Nothing was printed.`);

    process.stdout.write(`${username}:${await hashPassword(password)}\n`);
    process.stderr.write("Add that line to ADMIN_USERS in Vercel (one entry per line, or comma-separated).\n");
}

main().catch(() => fail("Couldn't hash the password."));
