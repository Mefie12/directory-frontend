// Unit checks for the "Last used" sign-in helpers (no test framework in this repo).
// Run: npm run verify:last-sign-in
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync("src/lib/last-sign-in.ts", "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const lib = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

assert.equal(lib.isSignInMethod("google"), true);
assert.equal(lib.isSignInMethod("password"), true);
for (const bad of ["Google", "facebook", "", null, undefined, 1]) assert.equal(lib.isSignInMethod(bad), false);

assert.equal(lib.lastSignInFrom(""), null);
assert.equal(lib.lastSignInFrom("mefie_last_sign_in=google"), "google");
assert.equal(lib.lastSignInFrom("a=1; mefie_last_sign_in=password; b=2"), "password");
assert.equal(lib.lastSignInFrom("mefie_last_sign_in=someone@example.com"), null);
assert.equal(lib.lastSignInFrom("x_mefie_last_sign_in=google"), null);
assert.equal(lib.LAST_SIGN_IN_MAX_AGE_SECONDS, 31536000);

console.log("last-sign-in checks passed");
