import { formatInlineReplyPrefix } from "../modules/link-chat/message-reply";

const MAX_BEEP_MESSAGE_LENGTH = 1_000;
const MESSAGE_METADATA_MARKER = "\uf124";
const MAX_METADATA_LENGTH = 128;
const NATIVE_ID = /^[a-zA-Z0-9]{1,32}$/u;
const NATIVE_REACTION_EMOJIS = new Set(["👍", "👎", "❤️", "💔", "😆", "😂", "😮", "😢", "🔥", "😳", "🥺", "😈", "🔗"]);
const MAX_LIKO_MAT_LANGUAGE_LENGTH = 32;
const MAX_TRANSPORT_ENVELOPES = 4;
const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const LIKO_MAT_TRAILER_PATTERNS = [
  // Normal wire form.
  `\\u2063LikoMAT:([a-zA-Z-]{1,${MAX_LIKO_MAT_LANGUAGE_LENGTH}})(?::tr)?\\u2063`,
  // Liko-MAT intentionally accepts either separator being filtered in transit. Keep at least one
  // invisible separator mandatory here so ordinary authored text ending in "LikoMAT:en" survives.
  `\\u2063LikoMAT:([a-zA-Z-]{1,${MAX_LIKO_MAT_LANGUAGE_LENGTH}})(?::tr)?`,
  `LikoMAT:([a-zA-Z-]{1,${MAX_LIKO_MAT_LANGUAGE_LENGTH}})(?::tr)?\\u2063`,
].map((source) => new RegExp(`${source}[ \\t\\r\\n]*$`, "u"));

interface MessageMetadata {
  messageType: "Message" | "Emote" | "Action" | "Reply";
  messageColor?: string;
  messageId?: string;
  replyTo?: { id: string; senderName: string; snippet: string };
}

export interface BeepReaction {
  messageType: "Reaction";
  messageId?: string;
  reactionTo: string;
  reactionEmoji: string;
  reactionRemove?: boolean;
}

// R135 counts the entire serialized message. Its base-36 random ID has a
// variable length, so reserve space before handing the draft to BC.
export function nativeBeepTextLimit(text: string): number {
  if (typeof FriendListBeepLimitMessageText !== "function") return MAX_BEEP_MESSAGE_LENGTH;
  const trailer = "\n" + MESSAGE_METADATA_MARKER + JSON.stringify({
    messageColor: typeof Player === "object" ? Player?.LabelColor || undefined : undefined,
    messageType: text.startsWith("**") ? "Action" : text.startsWith("*") ? "Emote" : "Message",
    messageId: "0".repeat(22),
  });
  return Math.max(0, MAX_BEEP_MESSAGE_LENGTH - trailer.length);
}

/**
 * Removes the optional display metadata appended to some incoming Beep messages.
 *
 * The signature is deliberately strict so user-authored JSON or a private-use
 * character elsewhere in a message is preserved verbatim.
 */
export function cleanBeepMessageContent(value: unknown): string {
  return parseBeepMessageContent(value).content;
}

export function parseBeepMessageContent(value: unknown): { content: string; messageId?: string; reaction?: BeepReaction } {
  if (typeof value !== "string") return { content: "" };

  let content = value;
  let messageId: string | undefined;
  let replyTo: MessageMetadata["replyTo"];
  for (let index = 0; index < MAX_TRANSPORT_ENVELOPES; index += 1) {
    const withoutLikoMat = stripLikoMatTrailer(content);
    if (withoutLikoMat !== content) {
      content = withoutLikoMat;
      continue;
    }
    const metadata = trailingMessageMetadata(content);
    if (metadata) {
      content = content.slice(0, metadata.start).trimEnd();
      messageId ??= metadata.value.messageId;
      if (metadata.value.messageType === "Reaction") {
        return { content, ...(messageId ? { messageId } : {}), reaction: metadata.value };
      }
      replyTo ??= metadata.value.replyTo;
      continue;
    }
    break;
  }
  if (replyTo) content = formatInlineReplyPrefix(replyTo.senderName, replyTo.snippet) + content;
  return { content: content.replace(BIDI_CONTROLS, "").slice(0, MAX_BEEP_MESSAGE_LENGTH), ...(messageId ? { messageId } : {}) };
}

function stripLikoMatTrailer(value: string): string {
  for (const pattern of LIKO_MAT_TRAILER_PATTERNS) {
    const match = pattern.exec(value);
    if (match?.index !== undefined) return value.slice(0, match.index);
  }
  return value;
}

function trailingMessageMetadata(value: string): { start: number; value: MessageMetadata | BeepReaction } | undefined {
  const markerIndex = value.lastIndexOf(MESSAGE_METADATA_MARKER);
  if (markerIndex < 0) return;

  const encodedMetadata = value.slice(markerIndex + MESSAGE_METADATA_MARKER.length).trim();
  if (!encodedMetadata || encodedMetadata.length > MAX_BEEP_MESSAGE_LENGTH) return;
  try {
    const metadata: unknown = JSON.parse(encodedMetadata);
    if (isBeepReaction(metadata) && value.slice(0, markerIndex).trimEnd() === metadata.reactionEmoji)
      return { start: markerIndex, value: metadata };
    if (isMessageMetadata(metadata) && (encodedMetadata.length <= MAX_METADATA_LENGTH || metadata.messageType === "Reply"))
      return { start: markerIndex, value: metadata };
  } catch {
    return;
  }
}

function isBeepReaction(value: unknown): value is BeepReaction {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const metadata = value as Record<string, unknown>;
  if (metadata.messageType !== "Reaction") return false;
  const allowed = typeof FriendListBeepReactionEmojis === "undefined" ? NATIVE_REACTION_EMOJIS : FriendListBeepReactionEmojis;
  return typeof metadata.reactionTo === "string" && NATIVE_ID.test(metadata.reactionTo) &&
    typeof metadata.reactionEmoji === "string" && allowed.has(metadata.reactionEmoji) &&
    (metadata.reactionRemove === undefined || typeof metadata.reactionRemove === "boolean") &&
    (metadata.messageId === undefined || (typeof metadata.messageId === "string" && NATIVE_ID.test(metadata.messageId))) &&
    Object.keys(metadata).every(key => ["messageType", "reactionTo", "reactionEmoji", "reactionRemove", "messageId"].includes(key));
}

function isMessageMetadata(value: unknown): value is MessageMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const metadata = value as Record<string, unknown>;
  const keys = Object.keys(metadata);
  const hasColor = keys.includes("messageColor");
  const hasId = keys.includes("messageId");
  const reply = metadata.messageType === "Reply";
  if (reply) {
    const target = metadata.replyTo as Record<string, unknown> | null;
    if (!hasId || !target || typeof target !== "object" || Object.keys(target).length !== 3 ||
        typeof target.id !== "string" || !NATIVE_ID.test(target.id) ||
        typeof target.senderName !== "string" || !target.senderName.trim() || target.senderName.length > 80 ||
        typeof target.snippet !== "string" || target.snippet.length > 120) return false;
  }
  return (
    keys.length === 1 + Number(hasColor) + Number(hasId) + Number(reply) &&
    keys.includes("messageType") &&
    (metadata.messageType === "Message" ||
      metadata.messageType === "Emote" ||
      metadata.messageType === "Action" || reply) &&
    (!hasColor ||
      (typeof metadata.messageColor === "string" &&
        /^#[0-9a-f]{6}$/iu.test(metadata.messageColor))) &&
    (!hasId || (typeof metadata.messageId === "string" && NATIVE_ID.test(metadata.messageId)))
  );
}
