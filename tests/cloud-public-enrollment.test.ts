import { afterEach, describe, it, expect, vi } from "vitest";
import { CloudClient } from "../src/cloud/client";

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
function fixture(ready: () => Promise<Response>, exchange = () => reply({ memberNumber: 707,
  token: "t".repeat(43), expiresAt: Date.now() + 3600000 })) {
  let member = 707;
  const proof = vi.fn();
  const challenge = { challengeId: crypto.randomUUID(), proof: "p".repeat(43), exchange: "e".repeat(43),
    verifierMember: 909, expiresAt: Date.now() + 180000, delivery: "pending" };
  const request = vi.fn(async (url: RequestInfo | URL) => {
    const path = new URL(String(url)).pathname;
    if (path === "/v1/auth/challenges") return reply(challenge);
    if (path === "/v1/auth/proof-ready") return ready();
    if (path === "/v1/auth/exchange") return exchange();
    throw new Error("unexpected request");
  });
  const client = new CloudClient({ origin: "https://cloud.example.test", memberNumber: 707,
    getMemberNumber: () => member, isBlocked: () => false, sendProof: proof, fetchImpl: request,
    proofPreparationDelays: [0, 0, 0], verificationDelays: [0, 0, 0, 0, 0, 0] });
  return { client, proof, challenge, request, setMember: (value: number) => { member = value; } };
}

afterEach(() => vi.useRealTimers());

describe("background Cloud recovery", () => {
  it("backs off through a prolonged outage, coalesces automatic retries and stops after recovery", async () => {
    vi.useFakeTimers();
    const f = fixture(async () => reply({ ready: true }));
    f.request.mockRejectedValueOnce(new TypeError("offline"));
    const delays = [30_000, 60_000, 120_000, 240_000, 270_000];
    for (let i = 1; i < delays.length; i++) f.request.mockResolvedValueOnce(reply({}, 503));
    try {
      await expect(f.client.connect(true)).rejects.toMatchObject({ status: 503 });
      for (const [index, min] of delays.entries()) {
        const delay = f.client.retryDelay;
        expect(delay).toBeGreaterThanOrEqual(min);
        expect(delay).toBeLessThanOrEqual(min * 1.1);
        expect(f.client.reconnectAt).toBe(Date.now() + delay);
        await vi.advanceTimersByTimeAsync(delay - 1);
        await expect(f.client.connect(true)).rejects.toMatchObject({ status: 503 });
        expect(f.request).toHaveBeenCalledTimes(index + 1);
        expect(f.proof).not.toHaveBeenCalled();
        f.challenge.expiresAt = Date.now() + 180_000;
        await vi.advanceTimersByTimeAsync(1);
      }
      expect(f.client.connected).toBe(true);
      expect(f.client.reconnectAt).toBeUndefined();
      await vi.advanceTimersByTimeAsync(300_000);
      expect(f.proof).toHaveBeenCalledTimes(1);
      expect(f.request).toHaveBeenCalledTimes(delays.length + 3);
    } finally { f.client.destroy(); }
  });
  it("checks a slow verifier once per retry and keeps the existing challenge", async () => {
    vi.useFakeTimers();
    let ready = false;
    const f = fixture(async () => reply({ ready }));
    try {
      await expect(f.client.connect(true)).rejects.toThrow("verifier_unavailable");
      const count = f.request.mock.calls.length;
      await vi.advanceTimersByTimeAsync(f.client.retryDelay);
      expect(f.request).toHaveBeenCalledTimes(count + 1);
      expect(f.proof).not.toHaveBeenCalled();
      ready = true;
      await vi.advanceTimersByTimeAsync(f.client.retryDelay);
      expect(f.client.connected).toBe(true);
      expect(f.proof).toHaveBeenCalledTimes(1);
      expect(f.request.mock.calls.filter(([url]) => String(url).endsWith("/challenges"))).toHaveLength(1);
    } finally { f.client.destroy(); }
  });
  it("only retries the exchange when a proof takes longer than the initial verification window", async () => {
    vi.useFakeTimers();
    let verified = false;
    const f = fixture(async () => reply({ ready: true }), () => verified
      ? reply({ memberNumber: 707, token: "t".repeat(43), expiresAt: Date.now() + 3600000 })
      : reply({ error: "verification_pending" }, 409));
    try {
      await expect(f.client.connect(true)).rejects.toThrow("verification_unavailable");
      const count = f.request.mock.calls.length;
      await vi.advanceTimersByTimeAsync(f.client.retryDelay);
      verified = true;
      await vi.advanceTimersByTimeAsync(f.client.retryDelay);
      expect(f.client.connected).toBe(true);
      expect(f.request).toHaveBeenCalledTimes(count + 2);
      expect(f.proof).toHaveBeenCalledTimes(2);
    } finally { f.client.destroy(); }
  });
  it("honors Retry-After even when the user clicks Connect", async () => {
    vi.useFakeTimers();
    const f = fixture(async () => reply({ ready: true }));
    f.request.mockResolvedValueOnce(new Response("", { status: 429, headers: { "Retry-After": "120" } }));
    try {
      await expect(f.client.connect()).rejects.toMatchObject({ status: 429 });
      await vi.advanceTimersByTimeAsync(119_999);
      await expect(f.client.connect()).rejects.toMatchObject({ retryAfterMs: 1 });
      expect(f.request).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(f.client.connected).toBe(true);
    } finally { f.client.destroy(); }
  });
  it("cancels the timer after a successful manual retry following a BC transport error", async () => {
    vi.useFakeTimers();
    const f = fixture(async () => reply({ ready: true }));
    f.proof.mockImplementationOnce(() => { throw new Error("BC reconnecting"); });
    try {
      await expect(f.client.connect(true)).rejects.toThrow("verification_delivery_unavailable");
      await f.client.connect();
      const count = f.request.mock.calls.length;
      await vi.advanceTimersByTimeAsync(300_000);
      expect(f.request).toHaveBeenCalledTimes(count);
      expect(f.client.connected).toBe(true);
    } finally { f.client.destroy(); }
  });
  it("recovers a rejected session without a device grant and never replays the failed write", async () => {
    vi.useFakeTimers();
    const f = fixture(async () => reply({ ready: true }));
    try {
      await f.client.connect(true);
      f.request.mockResolvedValueOnce(new Response("", { status: 401, headers: { "Retry-After": "60" } }));
      const path = "/v1/direct/909/messages";
      await expect(f.client.request("POST", path, {})).rejects.toMatchObject({ status: 401 });
      expect(f.client.retryDelay).toBe(60_000);
      f.challenge.challengeId = crypto.randomUUID();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(f.client.connected).toBe(true);
      expect(f.request.mock.calls.filter(([url]) => String(url).endsWith(path))).toHaveLength(1);
    } finally { f.client.destroy(); }
  });
  it.each(["logout", "destroy", "switch", "forbidden"])("stops automatic sign-in after %s", async action => {
    vi.useFakeTimers();
    const f = fixture(async () => reply({ ready: true }));
    f.request.mockResolvedValueOnce(reply({}, action === "forbidden" ? 403 : 503));
    try {
      await expect(f.client.connect(true)).rejects.toThrow();
      if (action === "logout") await f.client.logout();
      if (action === "destroy") f.client.destroy();
      if (action === "switch") f.setMember(708);
      await vi.advanceTimersByTimeAsync(600_000);
      expect(f.request).toHaveBeenCalledTimes(1);
      expect(f.proof).not.toHaveBeenCalled();
      expect(f.client.reconnectAt).toBeUndefined();
    } finally { f.client.destroy(); }
  });
});

describe("public Cloud enrollment", () => {
  it("waits for delivery preparation, coalesces connection attempts and sends only the proof through BC", async () => {
    let attempts = 0;
    const f = fixture(async () => reply({ ready: ++attempts === 3 }));
    try {
      await Promise.all([f.client.connect(), f.client.connect(), f.client.connect()]);
      expect(f.client.connected).toBe(true);
      expect(f.request.mock.calls.filter(([url]) => String(url).endsWith("/challenges"))).toHaveLength(1);
      expect(f.proof).toHaveBeenCalledTimes(1);
      const sent = f.proof.mock.calls[0]!;
      expect(sent[0]).toBe(909);
      expect(JSON.parse(sent[1])).toEqual({ t: "cloud-verify", v: 1,
        challengeId: f.challenge.challengeId, proof: f.challenge.proof });
      expect(sent[1]).not.toContain(f.challenge.exchange);
    } finally { f.client.destroy(); }
  });
  it.each([false, "malformed"])("does not send BC packets when receive readiness is %s", async (value) => {
    const f = fixture(async () => reply({ ready: value }));
    try {
      await expect(f.client.connect()).rejects.toThrow("verifier_unavailable");
      expect(f.proof).not.toHaveBeenCalled();
      expect(f.request.mock.calls.length).toBeLessThanOrEqual(4);
    } finally { f.client.destroy(); }
  });
  it("discards readiness completed after switching accounts", async () => {
    let settle!: (response: Response) => void;
    let began!: () => void;
    const started = new Promise<void>((resolve) => { began = resolve; });
    const f = fixture(() => { began(); return new Promise((resolve) => { settle = resolve; }); });
    try {
      const task = f.client.connect();
      const result = expect(task).rejects.toThrow("account_changed");
      await started;
      f.setMember(708); settle(reply({ ready: true }));
      await result;
      expect(f.proof).not.toHaveBeenCalled();
    } finally { f.client.destroy(); }
  });
  it("retries a lost initial native proof at most once and never changes the challenge identity", async () => {
    const f = fixture(async () => reply({ ready: true }), () => reply({ error: "verification_pending" }, 409));
    try {
      await expect(f.client.connect()).rejects.toThrow("verification_unavailable");
      expect(f.proof).toHaveBeenCalledTimes(2);
      expect(f.proof.mock.calls[0]).toEqual(f.proof.mock.calls[1]);
    } finally { f.client.destroy(); }
  });
  it("cancels a pending readiness request on teardown without emitting the proof", async () => {
    let settle!: (response: Response) => void;
    let began!: () => void;
    const started = new Promise<void>((resolve) => { began = resolve; });
    const f = fixture(() => { began(); return new Promise((resolve) => { settle = resolve; }); });
    const task = f.client.connect();
    const result = expect(task).rejects.toThrow();
    await started;
    f.client.destroy(); settle(reply({ ready: true }));
    await result;
    expect(f.proof).not.toHaveBeenCalled();
  });
});
