const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(relative, dependencies = {}, globals = {}) {
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    require: (name) => {
      if (!(name in dependencies))
        throw new Error(`Unexpected import: ${name}`);
      return dependencies[name];
    },
    Blob,
    TextEncoder,
    Uint8Array,
    ...globals,
  });
  return exports;
}

// Use the SDK's actual FormData patch and encoder that produced the reported error.
const { installFormDataPatch } = load(
  "node_modules/expo/src/winter/FormData.ts",
);
class NativeFormData {
  constructor() {
    this._parts = [];
  }
}
const ExpoFormData = installFormDataPatch(NativeFormData);
const { convertFormDataAsync } = load(
  "node_modules/expo/src/winter/fetch/convertFormData.ts",
  {
    "../../utils/blobUtils": load("node_modules/expo/src/utils/blobUtils.ts"),
  },
);
const photoBytes = Uint8Array.from([255, 216, 255, 224, 65, 66, 67]);
class FileFixture {
  constructor(uri) {
    this.uri = uri;
    this.name = "selected.jpg";
    this.type = "image/jpeg";
    this.exists = true;
    this.size = photoBytes.length;
  }
  async bytes() {
    return photoBytes;
  }
}

test("licence photo and PDF submissions use Expo-compatible multipart files", async () => {
  let calls = 0;
  const licences = load("src/services/licences.ts", {
    "expo-file-system": { File: FileFixture },
    "./auth": { authenticatedRequest: async (route, body, options) => {
      calls++;
      assert.equal(route, "me");
      assert.equal(options.resource, "licences");
      assert.equal(options.method, "POST");
      const encoded = await convertFormDataAsync(options.form, "licence-boundary");
      assert.ok(encoded);
      assert.ok(options.form.get(calls === 1 ? "front" : "pdf") instanceof FileFixture);
      return { status: "under_review" };
    } },
  }, { FormData: ExpoFormData });
  const asset = { uri: "file:///selected.jpg", name: "selected.jpg", size: 7 };
  await licences.submitLicence({ front: asset, back: asset });
  await licences.submitLicence({ pdf: asset });
  assert.throws(() => licences.submitLicence({ front: asset }), /front and back/);
  assert.throws(() => licences.submitLicence({ pdf: asset, front: asset }), /front and back/);
  assert.equal(calls, 2);
});

test("the old URI descriptor reproduces the Expo multipart failure", async () => {
  const form = new ExpoFormData();
  form.append("photo", {
    uri: "file:///selected.jpg",
    name: "selected.jpg",
    type: "image/jpeg",
  });
  await assert.rejects(
    convertFormDataAsync(form),
    /Unsupported FormDataPart implementation/,
  );
});

test("profile upload is accepted by the installed Expo multipart encoder", async () => {
  let calls = 0;
  const profile = load(
    "src/services/profile.ts",
    {
      "expo-file-system": { File: FileFixture },
      "./auth": {
        authenticatedRequest: async (route, body, options) => {
          calls++;
          assert.equal(route, "photo");
          assert.equal(options.resource, "profile");
          assert.equal(options.method, "POST");
          assert.ok(options.form.get("photo") instanceof FileFixture);
          const encoded = await convertFormDataAsync(
            options.form,
            "test-boundary",
          );
          const payload = Buffer.from(encoded.body);
          assert.ok(payload.includes(Buffer.from(photoBytes)));
          assert.match(
            payload.toString(),
            /name="photo"; filename="selected.jpg"/,
          );
          return { photoUrl: "https://example.test/photo.jpg" };
        },
      },
    },
    { FormData: ExpoFormData },
  );
  assert.ok(
    (await profile.uploadProfilePhoto({ uri: "file:///selected.jpg" }))
      .photoUrl,
  );
  assert.equal(calls, 1);
});

test("unavailable and oversized photos fail before a network request", () => {
  for (const size of [0, 5 * 1024 * 1024 + 1]) {
    class InvalidFile extends FileFixture {
      constructor(uri) {
        super(uri);
        this.size = size;
      }
    }
    const profile = load(
      "src/services/profile.ts",
      {
        "expo-file-system": { File: InvalidFile },
        "./auth": {
          authenticatedRequest: () => assert.fail("Must not send the request"),
        },
      },
      { FormData: ExpoFormData },
    );
    assert.throws(
      () => profile.uploadProfilePhoto({ uri: "file:///invalid.jpg" }),
      /select it again|up to 5 MB/,
    );
  }
});
