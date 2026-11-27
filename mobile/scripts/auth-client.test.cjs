const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

// Exercise the actual client with fake transport/storage; never use real credentials.
function client(
  transport,
  environment = { EXPO_PUBLIC_API_URL: "http://test/api/v1" },
  development = true,
) {
  const storage = new Map();
  const exports = {};
  const source = fs.readFileSync(
    path.join(__dirname, "../src/services/auth.ts"),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(compiled, {
    exports,
    __DEV__: development,
    URL,
    console: {warn() {}},
    process: { env: { EXPO_PUBLIC_API_URL: "http://test/api/v1" } },
    require: (name) => {
      if (name === "../config/api") {
        const config = {};
        const configSource = fs.readFileSync(
          path.join(__dirname, "../src/config/api.ts"),
          "utf8",
        );
        const compiledConfig = ts.transpileModule(configSource, {
          compilerOptions: { module: ts.ModuleKind.CommonJS },
        }).outputText;
        vm.runInNewContext(compiledConfig, {
          exports: config,
          process: { env: environment },
          __DEV__: development,
        });
        return config;
      }
      assert.equal(name, "expo-secure-store");
      return {
        getItemAsync: async (key) => storage.get(key) ?? null,
        setItemAsync: async (key, value) => storage.set(key, value),
        deleteItemAsync: async (key) => storage.delete(key),
      };
    },
    fetch: transport,
    AbortController,
    setTimeout,
    clearTimeout,
  });
  return { api: exports, storage };
}
const tokens = {
  accessToken: "access-old",
  refreshToken: "refresh-old",
  expiresIn: 900,
  refreshExpiresAt: new Date(Date.now() + 86400000).toISOString(),
};
const response = (status, data) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => data,
});

test('profile updates send PATCH to the authenticated profile endpoint', async () => {
  const { api } = client(async (url, options) => {
    assert.equal(url, 'http://test/api/v1/profile/me');
    assert.equal(options.method, 'PATCH');
    assert.equal(options.headers.Authorization, 'Bearer access-old');
    assert.deepEqual(JSON.parse(options.body), { fullName: 'Updated name' });
    return response(200, { fullName: 'Updated name' });
  });
  await api.acceptSession(tokens);
  const result = await api.authenticatedRequest('me', { fullName: 'Updated name' }, { resource: 'profile', method: 'PATCH' });
  assert.equal(result.fullName, 'Updated name');
});

test('a malformed server response is not misreported as a connection failure', async () => {
  const { api } = client(async () => response(200, null));
  await assert.rejects(api.request('me'), /unexpected response/);
});

test('profile multipart requests preserve their body and method after token refresh', async () => {
  const form = { photo: 'native-file-fixture' };
  let uploads = 0;
  const { api } = client(async (url, options) => {
    if (url.endsWith('/auth/refresh')) return response(200, { ...tokens, accessToken: 'access-new' });
    assert.equal(url, 'http://test/api/v1/profile/photo');
    assert.equal(options.method, 'POST');
    assert.equal(options.body, form);
    assert.equal(options.headers['Content-Type'], undefined);
    uploads++;
    return options.headers.Authorization === 'Bearer access-new' ? response(201, { photoUrl: 'https://example.test/photo.jpg' }) : response(401, {});
  });
  await api.acceptSession(tokens);
  const result = await api.authenticatedRequest('photo', undefined, { resource: 'profile', method: 'POST', form });
  assert.equal(uploads, 2);
  assert.ok(result.photoUrl);
});

test("development uses the configured development fallback when Expo env is missing", async () => {
  const { api } = client(async (url) => {
    assert.equal(url, "https://urging-obsessed-smashing.ngrok-free.dev/api/v1/auth/register");
    return response(201, { status: "verification_required" });
  }, {});
  await api.request("register", {});
});

test("explicit server configuration overrides the fallback and normalizes whitespace", async () => {
  const { api } = client(
    async (url) => {
      assert.equal(url, "https://example.ngrok.app/api/v1/auth/login");
      return response(200, {});
    },
    { EXPO_PUBLIC_API_URL: "  https://example.ngrok.app/api/v1///  " },
  );
  await api.request("login", {});
});

test("release builds never fall back to a private development address", async () => {
  const { api } = client(
    async () => {
      throw new Error("Must not make a request");
    },
    {},
    false,
  );
  await assert.rejects(api.request("login", {}), /not configured/);
});

test("parallel unauthorized requests share one refresh and persist replacement", async () => {
  let refreshes = 0;
  const { api, storage } = client(async (url, options) => {
    if (url.endsWith("/refresh")) {
      refreshes++;
      await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(JSON.parse(options.body).refreshToken, "refresh-old");
      return response(200, {
        ...tokens,
        accessToken: "access-new",
        refreshToken: "refresh-new",
      });
    }
    return options.headers.Authorization === "Bearer access-new"
      ? response(200, { id: "user" })
      : response(401, { message: "Expired" });
  });
  await api.acceptSession(tokens);
  const result = await Promise.all([
    api.authenticatedRequest("me"),
    api.authenticatedRequest("me"),
  ]);
  assert.equal(result.length, 2);
  assert.equal(refreshes, 1);
  assert.equal(
    JSON.parse([...storage.values()][0]).tokens.refreshToken,
    "refresh-new",
  );
});

test("rejected refresh clears stored session and notifies navigation", async () => {
  const { api, storage } = client(async () =>
    response(401, { message: "Invalid session" }),
  );
  let expired = 0;
  api.setSessionExpiredHandler(() => expired++);
  await api.acceptSession(tokens);
  await assert.rejects(api.authenticatedRequest("me"));
  assert.equal(storage.size, 0);
  assert.equal(expired, 1);
});

test("logout revokes remotely before clearing local credentials", async () => {
  const { api, storage } = client(async (url, options) => {
    assert.ok(url.endsWith("/logout"));
    assert.equal(options.method, "POST");
    assert.equal(storage.size, 1);
    return response(204);
  });
  await api.acceptSession(tokens);
  await api.logout();
  assert.equal(storage.size, 0);
});

test("connection failure preserves a session for retry without bypassing me", async () => {
  const { api, storage } = client(async () => {
    throw new Error("Network down");
  });
  await api.acceptSession(tokens);
  await assert.rejects(api.restoreSession(), /Cannot reach the server/);
  assert.equal(storage.size, 1);
});

test("validation errors retain their useful server message", async () => {
  const { api } = client(async () =>
    response(400, { message: ["Enter a valid phone.", "Password too short."] }),
  );
  await assert.rejects(
    api.request("register", {}),
    /Enter a valid phone.\nPassword too short./,
  );
});

test("session is not restored against a different backend", async () => {
  const { api, storage } = client(async () => {
    throw new Error("Must not contact the server");
  });
  await api.acceptSession(tokens);
  const key = [...storage.keys()][0];
  storage.set(key, JSON.stringify({ server: "http://other/api/v1", tokens }));
  assert.equal(await api.restoreSession(), null);
  assert.equal(storage.size, 0);
});

test("ambiguous refresh failure removes token rather than replaying it", async () => {
  const { api, storage } = client(async (url) => {
    if (url.endsWith("/refresh")) throw new Error("Lost response");
    return response(401, { message: "Expired" });
  });
  await api.acceptSession(tokens);
  await assert.rejects(api.authenticatedRequest("me"));
  assert.equal(storage.size, 0);
});
