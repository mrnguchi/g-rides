const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const helpers = {};
const source = fs.readFileSync(
  path.join(__dirname, "../src/utils/authInput.ts"),
  "utf8",
);
vm.runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: helpers },
);

test("local, formatted, and already-prefixed Cameroon numbers normalize once", () => {
  for (const value of [
    "670123456",
    "670 123 456",
    "+237670123456",
    "237670123456",
    "00237670123456",
  ]) {
    assert.equal(helpers.normalizePhone(value), "+237670123456");
    assert.equal(helpers.localCameroonPhone(value), "670123456");
  }
});
test("explicit foreign country codes remain unchanged for login and recovery", () => {
  assert.equal(
    helpers.normalizeIdentifier("+1 (202) 555-0123"),
    "+12025550123",
  );
});
test("email is normalized independently of phone numbers", () => {
  assert.equal(
    helpers.normalizeIdentifier(" Person@Example.com "),
    "person@example.com",
  );
});
test("malformed or incomplete local numbers are rejected", () => {
  for (const value of [
    "",
    "67012345",
    "6701234567",
    "call670123456",
    "++237670123456",
  ]) {
    assert.throws(() => helpers.normalizePhone(value));
  }
});
