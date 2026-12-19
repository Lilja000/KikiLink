import { randomUUID } from "node:crypto";
import { z } from "zod";
import { member, pageId, cursor, requireThat, text } from "./validation.mjs";

export const ADDON_ADMIN = 72385;
const targetBody = z.object({ memberNumber: member }).strict();
const revision = z.uuid().nullable();
const appealBody = z.object({ revision: z.uuid(), message: text(1000).trim().min(1) }).strict();
export const isAddonAppeal = req => req.method === "PUT" && req.routeOptions.url === "/v1/addon/appeal";
const change = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ban"),
    revision,
    reason: text(500).trim().min(1),
    durationMinutes: z.number().int().min(1).max(5_256_000).nullable(),
  }).strict(),
  z.object({ action: z.literal("unban"), revision: z.uuid() }).strict(),
  z.object({ action: z.literal("uphold"), revision: z.uuid() }).strict(),
]);
const active = "details IS NOT NULL AND (expires_at IS NULL OR expires_at > ?)";
const context = (number, version) => `addon-ban:${number}:${version}`;

export function registerAddonBans(app, { auth, db, keys, now, events }) {
  const restricted = number => !!db.get(
    `SELECT 1 FROM addon_bans WHERE member_number=? AND ${active}`, number, now(),
  );
  const notice = row => ({
    ...keys.open(row.details, context(row.member_number, row.revision)),
    administrator: ADDON_ADMIN,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
  });
  const state = (number, at) => {
    const row = db.get("SELECT * FROM addon_bans WHERE member_number=?", number);
    const banned = row?.details && (row.expires_at === null || row.expires_at > at);
    return { memberNumber: number, revision: row?.revision ?? null, ban: banned ? notice(row) : null, serverNow: at };
  };
  const displayName = number => {
    const profile = db.get("SELECT payload FROM profiles WHERE member_number=? AND (visible=1 OR member_number=?)",
      number, ADDON_ADMIN);
    return profile ? keys.open(profile.payload, `profile:${number}`).displayName : null;
  };
  const owner = req => requireThat(req.identity.member === ADDON_ADMIN, 403, "addon_admin_required");
  // An appeal lives in the same private, expiring record as the reason for the ban.
  const saveAppeal = (record, appeal, at) => {
    const { memberNumber, revision, ban } = record;
    const details = keys.seal({ administratorName: ban.administratorName, reason: ban.reason, appeal },
      context(memberNumber, revision));
    db.run("UPDATE addon_bans SET details=? WHERE member_number=? AND revision=?", details, memberNumber, revision);
    return state(memberNumber, at);
  };

  // This check also covers members who paused Cloud. It exposes neither
  // account registration nor the reason, duration or moderator identity.
  app.post("/v1/addon/access", async req => {
    auth.rate(`addon-access:${auth.ipKey(req.ip)}`, 30, 60000);
    const { memberNumber } = targetBody.parse(req.body);
    return { memberNumber, allowed: !restricted(memberNumber) };
  });
  app.get("/v1/addon/notice", async req => state(req.identity.member, now()));

  // A ban can be issued while a request body is still arriving.
  app.addHook("preHandler", async req => {
    if (req.identity && !isAddonAppeal(req) && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      requireThat(!restricted(req.identity.member), 403, "addon_banned");
    }
  });

  app.put("/v1/addon/appeal", async req => {
    const number = req.identity.member;
    auth.rate(`addon-appeal:${number}`, 5, 60000);
    const { revision, message } = appealBody.parse(req.body);
    return db.transaction(() => {
      const at = now();
      const record = state(number, at);
      requireThat(record.ban && record.revision === revision, 409, "addon_ban_changed");
      if (record.ban.appeal) {
        requireThat(record.ban.appeal.message === message, 409, "appeal_already_submitted");
        return record;
      }
      return saveAppeal(record, { message, submittedAt: at, declinedAt: null }, at);
    });
  });

  app.get("/v1/admin/addon-bans", async req => {
    owner(req);
    const { after } = z.object({ after: cursor }).strict().parse(req.query);
    const at = now();
    const rows = db.all(`SELECT * FROM addon_bans WHERE member_number>? AND ${active}
      ORDER BY member_number LIMIT 21`, after, at);
    return {
      items: rows.slice(0, 20).map(row => ({ memberNumber: row.member_number, ban: notice(row) })),
      next: rows.length > 20 ? rows[19].member_number : null,
    };
  });

  const target = req => {
    owner(req);
    const number = pageId.parse(req.params.member);
    requireThat(number !== ADDON_ADMIN && number !== auth.config.verifierMember, 403, "protected_member");
    return number;
  };
  app.get("/v1/admin/addon-bans/:member", async req => {
    const number = target(req);
    return { ...state(number, now()), displayName: displayName(number) };
  });
  app.put("/v1/admin/addon-bans/:member", async req => {
    const number = target(req);
    const data = change.parse(req.body);
    const issuing = data.action === "ban";
    const result = db.transaction(() => {
      const at = now();
      const previous = state(number, at);
      requireThat(previous.revision === data.revision && issuing === !previous.ban, 409, "addon_ban_changed");
      if (data.action === "uphold") {
        const appeal = previous.ban.appeal;
        requireThat(appeal, 409, "addon_ban_changed");
        if (appeal.declinedAt !== null) return previous;
        return saveAppeal(previous, { ...appeal, declinedAt: at }, at);
      }
      const version = randomUUID();
      const expiresAt = issuing && data.durationMinutes !== null ? at + data.durationMinutes * 60000 : null;
      const details = issuing ? keys.seal({
        administratorName: displayName(ADDON_ADMIN) || "Kiki", reason: data.reason,
      }, context(number, version)) : null;
      db.run(`INSERT INTO addon_bans(member_number,revision,issued_at,expires_at,details) VALUES(?,?,?,?,?)
        ON CONFLICT(member_number) DO UPDATE SET revision=excluded.revision,issued_at=excluded.issued_at,
        expires_at=excluded.expires_at,details=excluded.details`, number, version, at, expiresAt, details);
      if (issuing) db.run("DELETE FROM presence WHERE member_number=?", number);
      // The shared moderation log is visible to other moderators. Keep the
      // member's private notice solely in the dedicated, owner-managed record.
      db.run(`INSERT INTO moderation_actions(moderator,action,target_type,target_id,reason,created_at)
        VALUES(?,?,?,?,?,?)`, ADDON_ADMIN, data.action, "addon", String(number),
        keys.seal(issuing ? "KikiLink access restricted." : "KikiLink access restored.", `moderation:addon:${number}`), at);
      return { ...state(number, at), displayName: displayName(number) };
    });
    if (issuing) events.emit("change", { kind: "addon-banned", actor: number });
    return result;
  });
  return restricted;
}
