import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers.mjs";

const owner = 72385;
const route = "/v1/admin/addon-bans";
const access = "/v1/addon/access";
const notice = "/v1/addon/notice";
const reason = "Повторный спам <b>проверка</b>";
const ban = { action: "ban", revision: null, reason, durationMinutes: 45 };
async function setup(t) {
  const f = await fixture(t, { testMembers: new Set([owner, 101, 202, 606]) });
  for (const id of [owner, 101, 202, 606]) await f.login(id);
  return f;
}

test("Only the verified KikiLink owner can manage bans, even on a server with other moderators", async t => {
  const f = await setup(t);
  for (const actor of [101, 606]) {
    assert.equal((await f.request("GET", route, undefined, actor)).statusCode, 403);
    assert.equal((await f.request("GET", route + "/202", undefined, actor)).statusCode, 403);
    assert.equal((await f.request("PUT", route + "/202", ban, actor)).statusCode, 403);
  }
  assert.equal((await f.request("PUT", route + "/101", ban)).statusCode, 401);
  for (const id of [owner, 909]) assert.equal((await f.request("PUT", route + "/" + id, ban, owner)).statusCode, 403);
  for (const change of [{ reason: "   " }, { reason: "a".repeat(501) }, { administrator: 101 },
    { durationMinutes: 0 }, { durationMinutes: 0.1 }, { durationMinutes: -1 }, { durationMinutes: 5_256_001 }]) {
    assert.equal((await f.request("PUT", route + "/101", { ...ban, ...change }, owner)).statusCode, 400);
  }
  assert.equal((await f.request("POST", "/v1/moderation/users/72385/suspend", { reason }, 606)).statusCode, 403);
});

test("Existing and renewed sessions can only read their own notice until server expiry", async t => {
  const f = await setup(t);
  const adminProfile = f.keys.seal({ displayName: "Kiki 🌸" }, "profile:72385");
  f.db.run("INSERT OR REPLACE INTO profiles(member_number,payload,visible,revision,updated_at) VALUES(?,?,1,1,?)", owner, adminProfile, Date.now());
  await f.ok("PUT", "/v1/presence", { status: "online" }, 101, 204);
  const status = await f.ok("PUT", route + "/101", ban, owner);
  assert.equal(status.ban.expiresAt - status.ban.issuedAt, 45 * 60_000);
  assert.equal(status.ban.administratorName, "Kiki 🌸");
  const audit = f.db.get("SELECT reason FROM moderation_actions WHERE target_type='addon'");
  assert.equal(f.keys.open(audit.reason, "moderation:addon:101"), "KikiLink access restricted.");
  assert.equal(status.ban.administrator, owner);
  assert.equal(status.ban.reason, reason);
  assert.ok(!f.db.get("SELECT details FROM addon_bans WHERE member_number=101").details.includes(reason));
  assert.equal(f.db.get("SELECT 1 FROM presence WHERE member_number=101"), undefined);
  assert.deepEqual((await f.request("POST", access, { memberNumber: 101 })).json(), { allowed: false, memberNumber: 101 });
  assert.equal((await f.request("GET", notice)).statusCode, 401);
  assert.equal((await f.ok("GET", notice + "?memberNumber=101", undefined, 202)).ban, null);
  assert.deepEqual((await f.ok("GET", notice, undefined, 101)).ban, status.ban);
  for (const path of ["/v1/me", "/v1/feed", "/v1/events", "/v1/privacy"]) {
    const response = await f.request("GET", path, undefined, 101);
    assert.equal(response.statusCode, 403);
    assert.equal(response.json().error, "addon_banned");
    assert.ok(!response.body.includes(reason));
  }
  await f.login(101);
  assert.equal((await f.request("PUT", "/v1/presence", { status: "online" }, 101)).statusCode, 403);
  assert.equal((await f.ok("GET", route, undefined, owner)).items.length, 1);
  f.advance(45 * 60_000 - 1);
  assert.equal((await f.request("GET", "/v1/me", undefined, 101)).statusCode, 403);
  f.advance(1);
  assert.equal((await f.ok("GET", "/v1/me", undefined, 101)).memberNumber, 101);
  assert.equal((await f.ok("GET", notice, undefined, 101)).ban, null);
  assert.deepEqual((await f.request("POST", access, { memberNumber: 101 })).json(), { allowed: true, memberNumber: 101 });
  assert.equal((await f.ok("GET", route, undefined, owner)).items.length, 0);
});

test("A ban closes live streams with a content-free hint and denies reconnection", async t => {
  const f = await setup(t);
  const address = await f.app.listen({ host: "127.0.0.1", port: 0 });
  const connect = () => fetch(address + "/v1/events", {
    headers: { origin: f.origin, authorization: "Bearer " + f.sessions.get(101) },
    signal: AbortSignal.timeout(5000),
  });
  const live = await connect();
  assert.equal(live.status, 200);
  await f.ok("PUT", route + "/101", ban, owner);
  const events = await live.text();
  assert.match(events, /event: addon-banned\ndata: \{\}\n\n/u);
  assert.ok(!events.includes(reason));
  assert.equal((await connect()).status, 403);
});

test("A restriction by number also covers the member's first sign-in", async t => {
  const f = await fixture(t, { testMembers: new Set([owner, 101]) });
  await f.login(owner);
  await f.ok("PUT", route + "/101", ban, owner);
  assert.deepEqual((await f.request("POST", access, { memberNumber: 101 })).json(), { allowed: false, memberNumber: 101 });
  await f.login(101);
  assert.equal((await f.request("GET", "/v1/me", undefined, 101)).statusCode, 403);
  assert.equal((await f.ok("GET", notice, undefined, 101)).ban.reason, reason);
});

test("Permanent bans survive cleanup, prevent stale writes and support manual release without reviving disabled accounts", async t => {
  const f = await setup(t);
  const path = route + "/101";
  const permanent = { ...ban, durationMinutes: null };
  const results = await Promise.all([f.request("PUT", path, permanent, owner), f.request("PUT", path, permanent, owner)]);
  assert.deepEqual(results.map(r => r.statusCode).sort(), [200, 409]);
  const { revision, ban: current } = await f.ok("GET", path, undefined, owner);
  assert.equal(current.expiresAt, null);
  assert.equal(f.db.get("SELECT count(*) n FROM moderation_actions WHERE target_type='addon'").n, 1);
  f.advance(400 * 86400000);
  await f.cleanup();
  await f.login(owner);
  await f.login(101);
  await f.login(606);
  assert.equal((await f.ok("GET", notice, undefined, 101)).ban.reason, reason);
  const release = { action: "unban", revision };
  assert.equal((await f.request("PUT", path, release, 606)).statusCode, 403);
  const granted = await f.ok("PUT", path, release, owner);
  assert.equal(granted.ban, null);
  assert.equal((await f.ok("GET", "/v1/me", undefined, 101)).memberNumber, 101);
  assert.equal((await f.request("PUT", path, permanent, owner)).statusCode, 409);
  await f.ok("PUT", path, { ...permanent, revision: granted.revision }, owner);
  assert.equal((await f.request("PUT", path, release, owner)).statusCode, 409);
  const currentBan = await f.ok("GET", path, undefined, owner);
  f.db.run("UPDATE users SET disabled=1 WHERE member_number=101");
  await f.ok("PUT", path, { action: "unban", revision: currentBan.revision }, owner);
  assert.equal((await f.request("GET", "/v1/me", undefined, 101)).statusCode, 401);
});
