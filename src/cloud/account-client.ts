import type { BCAdapter } from "../bc/adapter";
import { authenticatedMemberNumber } from "../bc/authenticated-member";
import { CloudClient, KIKILINK_CLOUD_ORIGIN } from "./client";

export function accountClient(memberNumber: number, adapter: BCAdapter, onAddonAccess?: (allowed: boolean) => void): CloudClient {
  return new CloudClient({
    origin: KIKILINK_CLOUD_ORIGIN,
    memberNumber,
    getMemberNumber: authenticatedMemberNumber,
    ...(onAddonAccess ? { onAddonAccess } : {}),
    isBlocked: member => {
      try {
        const relationships = adapter.getPlayerRelationships(member);
        return relationships.includes("blacklist") || relationships.includes("ghosted");
      } catch { return true; }
    },
    sendProof: (target, payload) => { adapter.sendKikiLinkProtocol(target, payload, "beep"); },
  });
}
