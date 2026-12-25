import type { BCAdapter } from "../bc/adapter";
import type { ChatRepository } from "../storage/chat-repository";
import type { EventBus } from "./event-bus";
import type { SettingsStore } from "./settings";
import type { KeyValueStorage } from "./settings";

export type MessageDirection = "incoming" | "outgoing";
export type ThemePreference = "dark" | "light" | "system";
export type LauncherOpenPreference = "home" | "last" | "chat" | "explore";
export type InterfaceDensity = "comfortable" | "compact" | "super-compact";
export type TimeFormatPreference = "24-hour" | "12-hour";
export type TextScalePreference = "normal" | "large" | "extra-large";
export type HomeLayoutPreference = "showcase" | "compact";
export type SettingsSection =
  | "appearance"
  | "navigation"
  | "chat"
  | "players"
  | "activities"
  | "reactions"
  | "about";
export type BCConnectionState = "connecting" | "ready" | "error";
export type PresenceStatus = "online" | "idle" | "dnd" | "offline";
export type PresenceState = PresenceStatus | "unknown";
export type PresenceSource = "kikilink" | "room" | "friend-list" | "unknown";
export type AvatarFrame =
  | "none"
  | "blossom"
  | "rose"
  | "starlight"
  | "laurel"
  | "thorn"
  | "moon"
  | "ribbon" | "wings" | "lotus" | "constellation" | "crest";
export interface AvatarDecoration {
  mode: "none" | "preset" | "solid" | "gradient";
  preset: AvatarFrame;
  primary: string;
  secondary: string;
  angle: number;
}
export type ProfileCardStyle = "classic" | "garden" | "midnight" | "glacier" | "sage" | "dusty-rose" | "amber" | "gradient";
export interface ProfileGradient {
  enabled: boolean;
  primary: string;
  secondary: string;
  /** Clockwise CSS gradient direction. Older profiles omit it and use 135°. */
  angle?: number;
}
export type ImagePreviewPreference = "ask" | "always" | "never";
export type ImageUploadRetention = "1h" | "12h" | "24h" | "72h";
export type ReactionTrigger =
  | "beep-received"
  | "room-join"
  | "room-leave"
  | "friend-online";
export type ReactionScope = "anyone" | "friends" | "members";
export type ReactionAction = "notice" | "room-emote";
export type NotificationSoundPreset = "kiki" | "chime" | "sparkle" | "pop";
export type NotificationSoundChoice = NotificationSoundPreset | `custom:${string}`;
export type LinkNotificationKind = "chat" | "friend-online" | "room-join";
export type MusicTrackSource = "url" | "catbox" | "litterbox" | "cloud" | "anondrop" | "waifuvault" | "local";
export type MusicRepeatMode = "off" | "all" | "one";

export interface RoomPresetData {
  /** Absent only in legacy presets, which keep the destination room's map. */
  mapData?: import("./room-map").RoomMapData;
  name: string;
  description: string;
  background: string;
  limit: number;
  game: string;
  space: string;
  language: string;
  visibility: string[];
  access: string[];
  blockCategory: string[];
  admins: number[];
  whitelist: number[];
  blacklist: number[];
  custom: {
    imageUrl: string;
    imageFilter: string;
    musicUrl: string;
    sizeMode: number;
    musicSync: boolean;
  };
}

export interface RoomPreset {
  id: string;
  label: string;
  savedAt: number;
  room: RoomPresetData;
}

export interface MusicTrack {
  id: string;
  title: string;
  source: MusicTrackSource;
  /** A direct HTTPS URL for remote tracks, or the locally stored record id. */
  locator: string;
  /** Known duration of audio previously opened by the player. */
  durationSeconds?: number;
  addedAt: number;
}

export interface MusicPlaylist {
  id: string;
  name: string;
  tracks: MusicTrack[];
}

export interface OnlineFriend {
  memberNumber: number;
  memberName: string;
  roomName?: string;
  roomSpace?: string;
  privateRoom: boolean;
  /** False for malformed metadata; an empty/omitted native room still means Lobby. */
  locationKnown?: boolean;
  /** Native BC relationship category when this is more specific than a normal friend. */
  relationship?: "sub" | "lover";
}

export interface KikiLinkProtocolEvent {
  senderNumber: number;
  payload: string;
  channel: "beep" | "room";
}

export interface PresenceSnapshot {
  memberNumber: number;
  status: PresenceState;
  source: PresenceSource;
  updatedAt: number;
  statusMessage?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  bio?: string;
  roomName?: string;
  avatarFrame?: AvatarFrame;
  avatarDecoration?: AvatarDecoration;
  publicTags?: string[];
  profileStyle?: ProfileCardStyle;
  profileOutlineColor?: string;
  profileGradient?: ProfileGradient;
  addonVersion?: string;
  /** Fresh protocol capability, never inferred from a saved avatar or old profile. */
  addonInstalled?: boolean;
  /** Public profile fields came wholly or partly from the bounded account-local cache. */
  profileFromCache?: boolean;
  /** Last successful receipt of the cached public profile fields. */
  profileSyncedAt?: number;
}

export interface QuickAction {
  label: string;
  template: string;
}

export interface SavedGalleryImage {
  url: string;
  addedAt: number;
  /** Known host expiry for temporary Gallery uploads. */
  expiresAt?: number;
}

export interface RoomActivity {
  label: string;
  template: string;
  category: string;
  pack: string;
  favorite: boolean;
}

export type CustomActivityTargetMode = "other" | "self" | "both";
export type CustomActivityTransferDirection = "self-to-target" | "target-to-self" | "swap";

export interface CustomActivityStep {
  delayMs: number;
  durationMs: number;
  expressions: Array<{ group: string; value: string | null }>;
  poses: string[];
  removeClothing: string[];
  /** Full native item bundles captured on the editor's character. */
  wearClothing?: import("./appearance-template").ClothingTemplate[];
  /** Live slots only: no item template is saved for transfers. */
  transferClothing?: { direction: CustomActivityTransferDirection; slots: string[] };
}

export interface CustomActivityEffects {
  subject: "actor" | "target";
  restore: boolean;
  steps: CustomActivityStep[];
}

/** A user-created activity registered beside Bondage Club's native activities. */
export interface CustomActivityDefinition {
  id: string;
  name: string;
  targetGroup: string;
  targetMode: CustomActivityTargetMode;
  template: string;
  /** Name of a vanilla activity whose icon should be reused. */
  image: string;
  /** Base arousal amount handed to Bondage Club's preference-aware effect. Zero disables it. */
  arousal: number;
  /** Optional, bounded sequence. Names are resolved against the running BC client. */
  effects?: CustomActivityEffects;
}

export interface ReactionRule {
  id: string;
  label: string;
  enabled: boolean;
  trigger: ReactionTrigger;
  scope: ReactionScope;
  memberNumbers: number[];
  textMatch: string;
  action: ReactionAction;
  template: string;
  cooldownSeconds: number;
}

export interface LinkReactionEvent {
  trigger: ReactionTrigger;
  memberNumber: number;
  memberName: string;
  isFriend: boolean;
  occurredAt: number;
  content?: string;
  roomName?: string;
}

export interface LinkReactionFired {
  ruleId: string;
  ruleLabel: string;
  action: ReactionAction;
  message: string;
  event: LinkReactionEvent;
  firedAt: number;
}

export interface LinkNotification {
  kind: LinkNotificationKind;
  message: string;
  showToast: boolean;
  memberNumber: number;
  occurredAt: number;
}

export interface RoomCharacter {
  memberNumber: number;
  memberName: string;
  accountName?: string;
  isFriend?: boolean;
}

export type PlayerRelationship =
  | "owner"
  | "sub"
  | "lover"
  | "whitelist"
  | "blacklist"
  | "ghosted";

export interface PersonRecord {
  memberNumber: number;
  displayName: string;
  favorite: boolean;
  /** Saved from Cloud discovery without a native encounter. */
  directoryBookmark?: true;
  note: string;
  tags: string[];
  firstSeenAt: number;
  lastSeenAt: number;
  lastRoomName: string;
  encounterCount: number;
}

export interface RosterEntry extends PersonRecord {
  present: boolean;
  isFriend: boolean;
  relationships: PlayerRelationship[];
}

export interface BeepEvent {
  nativeMessageId?: string;
  direction: MessageDirection;
  peerNumber: number;
  peerName: string;
  content: string;
  sentAt: number;
  includeRoom: boolean;
  roomName?: string;
}

export interface MessageMention { start: number; end: number; username: string; memberNumber: number }

export interface LinkMessage extends BeepEvent {
  /** Personal pin attached to the retained message on this device. */
  localPin?: boolean;
  /** Display-only personal override. Never used to send or retry. */
  localEdited?: boolean;
  id: string;
  read: boolean;
  archivedAttachments?: import('./chat-attachments').ArchivedChatAttachments;
  clientMessageId?: string;
  cloudMediaIds?: string[];
  cloudAudioIds?: string[];
  cloudMentions?: MessageMention[];
  cloudId?: string;
  cloudSequence?: number;
  cloudGeneration?: string;
  /** Unread history reached this device before its live inbox delivery. */
  cloudInboxNotificationPending?: true;
  delivery?: "waiting" | "sent" | "delivered" | "read" | "failed";
  deliveryError?: string;
  /** Inert tagged source fields retained by explicit device ZIP import. */
  archivedFields?: string;
}

export interface ConversationMeta {
  peerNumber: number;
  peerName: string;
  localAlias?: string;
  hiddenAt?: number;
  lastMessage: string;
  lastMessageAt: number;
  lastDirection: MessageDirection;
  unread: number;
  pinned: boolean;
  draft: string;
  /** -1 is indefinite; otherwise an absolute timestamp (0 means unmuted). */
  muteUntil?: number;
  /** Inert tagged source fields; never live preferences or actions. */
  archivedFields?: string;
}

export interface KikiLinkEvents {
  "bc:status": { state: BCConnectionState; message?: string };
  "bc:ready": { memberNumber: number };
  "bc:reconnected": { memberNumber: number };
  "bc:room-changed": Record<string, never>;
  "bc:room-member-left": { memberNumber: number };
  "beep:received": BeepEvent;
  "beep:sent": BeepEvent;
  "beep:reactions": { peerNumber: number; messageId: string };
  "bc:online-friends": { friends: OnlineFriend[]; receivedAt: number };
  "bc:protocol": KikiLinkProtocolEvent;
  "link-chat:updated": { peerNumber: number };
  "link-reactions:notification": LinkNotification;
  "link-reactions:fired": LinkReactionFired;
  "settings:changed": KikiLinkSettings;
}

export type NavigationTab = "home" | "cloud" | "chat" | "roster" | "room" | "music" | "activities";
export type OptionalPlatformArea = "feed" | "chat" | "explore" | "create" | "game" | "you";
export type NavigationVisibilityKey = NavigationTab | OptionalPlatformArea;
export interface TabAlerts {
  mode: "all" | "personal" | "off";
  mutedUntil: number;
}

export interface ChatTabAlerts extends TabAlerts {
  /** Missing overrides inherit the legacy shared Chat mode, including its mentions-only behavior. */
  direct?: boolean;
  groups?: boolean;
}
export interface FeedTabAlerts extends Omit<TabAlerts, "mode"> {
  mode: TabAlerts["mode"] | "mentions";
}

export interface KikiLinkSettings {
  schemaVersion: 30;
  ui: {
    accent: string;
    workshopPalette: import("./workshop-destinations").WorkshopPalette | null;
    theme: ThemePreference;
    density: InterfaceDensity;
    timeFormat: TimeFormatPreference;
    textScale: TextScalePreference;
    homeLayout: HomeLayoutPreference;
    launcherSide: "left" | "right";
    launcherOpen: LauncherOpenPreference;
    launcherSize: number;
    /** Zero enables alerts, -1 mutes until resumed, otherwise a Unix timestamp in ms. */
    notificationsMutedUntil: number;
    unreadBadges: boolean;
    hiddenTabs: NavigationVisibilityKey[];
    tabAlerts: { feed: FeedTabAlerts; chat: ChatTabAlerts };
    launcherPosition: { x: number; y: number } | null;
    panelPosition: { x: number; y: number } | null;
    roomBadge: {
      enabled: boolean;
      /** Normalized offset inside the character's 500x1000 canvas frame. */
      position: { x: number; y: number } | null;
    };
    reducedMotion: boolean;
    settingsSection: SettingsSection;
  };
  linkChat: {
    enabled: boolean;
    directEnabled: boolean;
    saveHistory: boolean;
    includeRoomByDefault: boolean;
    retentionDays: number;
    maxMessagesPerConversation: number;
    openOnIncoming: boolean;
    enterToSend: boolean;
    typingIndicators: boolean;
    imagePreviews: ImagePreviewPreference;
    imageUploads: {
      enabled: boolean;
      retention: ImageUploadRetention;
    };
    gallery: {
      saved: SavedGalleryImage[];
      hiddenUrls: string[];
    };
    quickActions: QuickAction[];
  };
  linkPresence: {
    enabled: boolean;
    status: PresenceStatus;
    statusMessage: string;
    bio: string;
    profileImagePreviews: ImagePreviewPreference;
    avatarUrl: string;
    bannerUrl: string;
    avatarFrame: AvatarFrame;
    avatarDecoration: AvatarDecoration;
    publicTags: string[];
    profileStyle: ProfileCardStyle;
    profileOutlineColor: string;
    profileGradient: ProfileGradient;
    autoIdleMinutes: number;
    afkAutoReply: {
      enabled: boolean;
      message: string;
    };
  };
  linkActivities: {
    enabled: boolean;
    customActivities: CustomActivityDefinition[];
  };
  linkRoster: {
    enabled: boolean;
    trackEncounters: boolean;
    retentionDays: number;
  };
  linkReactions: {
    quickAlerts: {
      friendOnline: boolean;
      roomJoin: boolean;
    };
    sounds: {
      enabled: boolean;
      volume: number;
      chat: NotificationSoundChoice;
      friendOnline: NotificationSoundChoice;
      roomJoin: NotificationSoundChoice;
    };
    enabled: boolean;
    rules: ReactionRule[];
  };
  linkRoom: {
    presets: RoomPreset[];
    /** Room names are matched case-insensitively when the live lobby list is refreshed. */
    favoriteRoomNames: string[];
  };
  linkMusic: {
    playlists: MusicPlaylist[];
    activePlaylistId: string;
    repeatMode: MusicRepeatMode;
    shuffle: boolean;
    volume: number;
  };
}

export interface KikiLinkContext {
  adapter: BCAdapter;
  bus: EventBus<KikiLinkEvents>;
  repository: ChatRepository;
  settings: SettingsStore;
  accountStorage?: KeyValueStorage;
  memberNumber?: number;
  onAddonAccess?(allowed: boolean): void;
  version: string;
}

export interface KikiLinkModule {
  readonly id: string;
  isEnabled(settings: KikiLinkSettings): boolean;
  start(context: KikiLinkContext): Promise<void> | void;
  stop(): Promise<void> | void;
}

export interface KikiLinkPublicApi {
  readonly name: "KikiLink";
  readonly networkAudit?: typeof import("../bc/traffic-audit").bcTrafficAudit;
  /** Optional for compatibility with releases predating distribution-aware duplicate loading. */
  getRuntimeInfo?(): {
    distribution: import("./distribution").KikiLinkDistribution;
    devTest: boolean;
    /** Isolated local 2.0 migration build; absent on pre-platform releases. */
    platformPreview?: boolean;
    active: boolean;
  };
  open(): void;
  openChat(memberNumber: number, memberName?: string): void;
  openRoster(): void;
  openActivities(): void;
  close(): void;
  getVersion(): string;
  destroy(): Promise<void>;
}
