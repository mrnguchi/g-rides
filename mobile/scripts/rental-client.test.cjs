const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { randomUUID } = require("node:crypto");

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
function client(transport, storage = new Map()) {
  const exports = {};
  const compiled = ts.transpileModule(
    fs.readFileSync(require.resolve("../src/services/rentals.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "./auth")
        return { authenticatedRequest: transport, ApiError };
      if (name === '../constants/developmentVehicleImages.generated') return {developmentVehicleImage:()=>undefined};
      if (name === '../utils/vehicleCatalog') return {catalogModel:()=>undefined,catalogImage:()=>undefined,vehiclePlaceholder:1};
      if (name === "expo-crypto") return { randomUUID };
      if (name === "expo-secure-store")
        return {
          getItemAsync: async (key) => storage.get(key) ?? null,
          setItemAsync: async (key, value) => storage.set(key, value),
          deleteItemAsync: async (key) => storage.delete(key),
        };
      if (name.endsWith(".png")) return 1;
      throw Error(name);
    },
  });
  return exports;
}
const input = {
  listingId: randomUUID(),
  startsAt: "2026-11-01T08:00:00Z",
  endsAt: "2026-11-03T08:00:00Z",
  drivingOption: "chauffeur",
  fulfillment: "pickup",
};
test("lost response retains original key and payload across restart and changed draft", async () => {
  const storage = new Map();
  let original;
  const first = client(async (_, body) => {
    original = body;
    throw Error("offline");
  }, storage);
  await assert.rejects(first.submitRental("user-a", input));
  const second = client(async (_, body) => {
    assert.equal(JSON.stringify(body), JSON.stringify(original));
    return { id: "saved" };
  }, storage);
  assert.equal(
    (
      await second.submitRental("user-a", {
        ...input,
        message: "changed after timeout",
      })
    ).id,
    "saved",
  );
  assert.equal(storage.size, 0);
});
test("definitive validation failure permits corrected input with a new key", async () => {
  const storage = new Map();
  let key;
  await assert.rejects(
    client(async (_, body) => {
      key = body.idempotencyKey;
      throw new ApiError("Invalid dates", 400);
    }, storage).submitRental("a", input),
  );
  await client(async (_, body) => {
    assert.notEqual(body.idempotencyKey, key);
    return {};
  }, storage).submitRental("a", input);
});
test("pending submission storage is scoped to account and car", async () => {
  const storage = new Map();
  const keys = [];
  const c = client(async (_, body) => {
    keys.push(body.idempotencyKey);
    throw Error("offline");
  }, storage);
  await assert.rejects(c.submitRental("a", input));
  await assert.rejects(c.submitRental("b", input));
  assert.notEqual(keys[0], keys[1]);
  assert.equal(storage.size, 2);
});
test("acceptance stays unpaid and saved handover/price reach both workspaces", () => {
  const c = client(async () => {});
  const rental = {
    id: randomUUID(),
    listingId: randomUUID(),
    ownerId: "o",
    renterId: "r",
    ownerName: "Owner",
    renterName: "Renter",
    status: "awaiting_payment",
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    createdAt: input.startsAt,
    durationDays: 2,
    drivingOption: "chauffeur",
    fulfillment: "delivery",
    handover: { address: "Selected delivery", latitude: 4.03, longitude: 9.7 },
    vehicle: { title: "Toyota 4Runner", specs: { seats: 5 }, imageUrl: null },
    pricing: {
      dailyRate: 10000,
      rentalAmount: 20000,
      chauffeurAmount: 6000,
      deliveryAmount: 1500,
      deposit: 2000,
      total: 29500,
    },
    paymentId: "p",
    paymentState: "due",
  };
  const customer = c.rentalView(rental),
    owner = c.ownerBookingView(rental);
  assert.equal(customer.status, "awaiting_payment");
  assert.equal(customer.totalPaidXaf, 0);
  assert.equal(customer.amountDueXaf, 29500);
  assert.equal(customer.handoverCoordinate.latitude, 4.03);
  assert.equal(owner.status, "Awaiting payment");
  assert.equal(owner.payment, "Awaiting payment");
  assert.equal(
    c.rentalView({ ...rental, status: "confirmed", paymentState: "paid" })
      .totalPaidXaf,
    29500,
  );
});
test("live listings preserve coordinates and disabled paid extras", () => {
  const c = client(async () => {});
  const car = c.listingVehicle({
    id: "x",
    title: "Toyota 4Runner",
    latitude: 4.05,
    longitude: 9.7,
    daily_rate: 45000,
    deposit: 25000,
    delivery_fee: null,
    chauffeur_daily_fee: 0,
    pickup_address: "Pickup",
    specs: {},
    status: "published",
  });
  assert.equal(car.coordinate.latitude, 4.05);
  assert.equal(car.rentalTerms.deliveryFeeXaf, undefined);
  assert.equal(car.rentalTerms.chauffeurFeePerDayXaf, 0);
});
