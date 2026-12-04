export function authenticatedMemberNumber(): number | undefined {
  try {
    if (typeof document === "undefined" || document.body === null || typeof Player !== "object" || Player === null) {
      return undefined;
    }
    const memberNumber = Player.MemberNumber;
    if (!Number.isSafeInteger(memberNumber) || memberNumber <= 0) return undefined;
    if (typeof ServerIsLoggedIn === "function") {
      if (!ServerIsLoggedIn()) return undefined;
      // Wait until BC has loaded the authenticated account's settings before using its local state.
      if (
        typeof Player.ExtensionSettings !== "object" ||
        Player.ExtensionSettings === null ||
        Array.isArray(Player.ExtensionSettings)
      ) {
        return undefined;
      }
    }
    return memberNumber;
  } catch {
    return undefined;
  }
}
