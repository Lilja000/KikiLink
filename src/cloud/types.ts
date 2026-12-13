import type { AvatarFrame, AvatarDecoration, ProfileCardStyle, MessageMention } from "../core/types";

export interface CloudProfile {
  memberNumber: number;
  displayName: string;
  username?: string | null;
  /** Only present on the authenticated owner's profile when usernames are supported. */
  usernameRevision?: number;
  usernameChangeAllowedAt?: number;
  /** Server-confirmed display state, never copied from BC/local profile metadata. */
  legacyBadge?: boolean;
  /** Owner-only eligibility and display preference. */
  legacyEligible?: boolean;
  legacyCohortReady?: boolean;
  showLegacyBadge?: boolean;
  languages?: string[];
  utcOffsetMinutes?: number | null;
  joinedAt?: number | null;
  bio: string;
  /** Server has redacted About me fields for this viewer. */
  aboutHidden?: boolean;
  statusMessage?: string;
  isDefault?: boolean;
  autoPublishAllowed?: boolean;
  revision: number;
  visible: boolean;
  avatarFrame: AvatarFrame;
  avatarDecoration?: AvatarDecoration;
  publicTags?: string[];
  activityVisibility?: "everyone" | "friends" | "private";
  profileStyle: ProfileCardStyle;
  profileOutlineColor?: string;
  profileGradient?: { start: string; end: string; angle?: number; enabled?: boolean };
  avatarId: string | null;
  bannerId: string | null;
  updatedAt: number;
}
export interface CloudGroup {
  id: string;
  title: string;
  owner: number;
  revision: number;
  legacyId: string | null;
  avatarId?: string | null;
  pinnedMessage?: CloudMessage | null;
  pinRevision?: number;
  lastMessage?: CloudMessage | null;
  lastIncomingSequence?: number;
  unreadMessages?: number;
  readCursor?: number;
  unreadBySender?: Array<{ memberNumber: number; count: number }>;
  incomingSequences?: Array<{memberNumber: number; sequence: number}>;
  conversationId: string;
  membershipVersion: number;
  keyVersion: number;
  createdAt: number;
  members: Array<{
    memberNumber: number;
    role: "owner" | "admin" | "member";
    status: "active" | "invited";
  }>;
}
export interface CloudMessage {
  id: string;
  conversationId: string;
  sender: number;
  sequence: number;
  clientId: string;
  text: string | null;
  mentions?: MessageMention[];
  /** Private images bound to this group message; never public URLs. */
  mediaIds?: string[];
  audioIds?: string[];
  schemaVersion: 1;
  encryption: "server-aes-256-gcm";
  membershipVersion: number;
  keyVersion: number;
  createdAt: number;
  deletedAt: number | null;
  /** Present only for the author's own message and only after every current recipient confirms it. */
  receiptState?: "delivered" | "read" | null;
}
export interface CloudReactions {
  counts: Array<{ reaction: string; count: number }>;
  mine: string | null;
}
export interface CloudPollDraft {
  question: string;
  options: string[];
  multiple: boolean;
  closesAt: number;
}
export interface CloudPoll {
  question: string;
  options: Array<{ id: number; text: string; votes: number }>;
  multiple: boolean;
  closesAt: number;
  totalVoters: number;
  myVotes: number[];
  closed: boolean;
}
export interface CloudPost {
  community?: { id: string; name: string; archived?: boolean };
  id: number;
  author: number;
  profile: Pick<
    CloudProfile,
    "memberNumber" | "displayName" | "avatarId" | "avatarFrame" | "avatarDecoration" | "publicTags"
  >;
  text: string;
  mentions?: MessageMention[];
  revision: number;
  createdAt: number;
  updatedAt: number;
  mediaIds: string[];
  reactions: CloudReactions;
  commentCount?: number;
  viewCount?: number;
  viewed?: boolean;
  pinnedAt?: number | null;
  featuredAt?: number | null;
  featuredUntil?: number | null;
  bookmarked?: boolean;
  hidden?: boolean;
  watching?: boolean;
  spoilerMediaIds?: string[];
  poll?: CloudPoll | null;
}
export interface CloudComment extends Omit<CloudPost, "mediaIds"> {
  postId: number;
  parentId?: number | null;
  replyTo?: { id: number; author: number; profile: CloudPost["profile"]; text: string } | null;
}
export interface CloudPage<T> {
  items: T[];
  nextCursor: number | null;
}
export interface CloudFeedPage extends CloudPage<CloudPost> { promoted?: CloudPost[] }
export interface CloudReactionMember {
  memberNumber: number;
  reaction: string;
  profile: CloudPost["profile"];
}
export interface CloudMedia {
  id: string;
  kind: "avatar" | "banner" | "feed";
  bytes: number;
  width: number;
  height: number;
}

export interface CloudGroupLive {
  members: Array<{ memberNumber: number; status: "online" | "idle" | "dnd" | "unavailable"; expiresInMs: number }>;
  typing: Array<{ memberNumber: number; expiresInMs: number }>;
}
