import { expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, MemoryKeyValueStorage } from "../src/core/settings";
import type { CommunityService, MailItem } from "../src/cloud/community";
import { NotificationCenter, type AlertEvent } from "../src/cloud/notifications";

function setup(directMuted = async (_peer: number) => false) {
  const listeners = new Set<() => void>();
  const mailbox = { items: [] as MailItem[] };
  const community = {
    client: { memberNumber: 101, connected: true, subscribe: () => () => {} },
    adapter: { getMemberName: () => "Fenny" },
    mailboxLoaded: true, mailbox, feedUnread: 0,
    subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
  };
  const deliver = vi.fn<(event: AlertEvent, valid: () => boolean) => void>();
  const center = new NotificationCenter(community as unknown as CommunityService, new MemoryKeyValueStorage(), {
    current: () => true, quiet: () => false, blocked: () => false, active: () => false, settings: () => DEFAULT_SETTINGS,
    directMuted, groupMuted: () => false, openChat: async () => {}, readChat: async () => {}, refreshChats: async () => {}, deliver,
  });
  return { center, deliver, update(items: MailItem[]) { mailbox.items = items; listeners.forEach(listener => listener()); } };
}

const mention: MailItem = {
  id: 10, actor: 202, peer: 202, kind: "mention", targetType: "direct_message", targetId: "msg-1",
  count: 1, createdAt: 100, updatedAt: 100, read: false, pending: false,
};

it("drops a direct mention read while its conversation mute state is loading", async () => {
  let release!: (muted: boolean) => void;
  const lookup = new Promise<boolean>(resolve => { release = resolve; });
  const muted = vi.fn(() => lookup);
  const { center, deliver, update } = setup(muted);
  try {
    update([mention]);
    expect(muted).toHaveBeenCalledWith(202);
    update([{ ...mention, read: true }]);
    expect(center.snapshot.total).toBe(0);
    release(false);
    update([{ ...mention, id: 11, targetId: "msg-2" }, { ...mention, read: true }]);
    await vi.waitFor(() => expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ key: "direct:msg-2" }), expect.any(Function)));
    expect(deliver).toHaveBeenCalledTimes(1);
  } finally { center.destroy(); }
});

it("keeps one alert for a coalesced Feed notice and cancels its pending sound if the notice disappears", () => {
  const { center, deliver, update } = setup();
  const reaction: MailItem = { id: 21, actor: 202, kind: "reaction", targetType: "post", targetId: "1",
    count: 1, createdAt: 100, updatedAt: 100, read: false, pending: false };
  try {
    update([reaction]);
    const valid = deliver.mock.calls[0]![1];
    update([{ ...reaction, actor: 303, count: 2, updatedAt: 101 }]);
    expect(valid()).toBe(true);
    expect(deliver).toHaveBeenCalledTimes(1);
    update([]);
    expect(valid()).toBe(false);
  } finally { center.destroy(); }
});
