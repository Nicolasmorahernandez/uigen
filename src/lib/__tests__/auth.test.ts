// @vitest-environment node
import { test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock server-only so it doesn't throw in the test environment
vi.mock("server-only", () => ({}));

// Cookie store mock shared across tests
const cookieStore = new Map<string, string>();
const mockCookieStore = {
  set: vi.fn((name: string, value: string) => cookieStore.set(name, value)),
  get: vi.fn((name: string) => {
    const value = cookieStore.get(name);
    return value ? { name, value } : undefined;
  }),
  delete: vi.fn((name: string) => cookieStore.delete(name)),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

// Import after mocks are set up
const { createSession, getSession, deleteSession, verifySession } =
  await import("@/lib/auth");

beforeEach(() => {
  cookieStore.clear();
  vi.clearAllMocks();
});

test("createSession sets an httpOnly cookie with a JWT", async () => {
  await createSession("user-123", "test@example.com");

  expect(mockCookieStore.set).toHaveBeenCalledOnce();
  const [name, token, options] = mockCookieStore.set.mock.calls[0];
  expect(name).toBe("auth-token");
  expect(typeof token).toBe("string");
  expect(token.split(".")).toHaveLength(3); // JWT has 3 parts
  expect(options.httpOnly).toBe(true);
  expect(options.sameSite).toBe("lax");
  expect(options.path).toBe("/");
});

test("createSession sets cookie expiry ~7 days in the future", async () => {
  const before = Date.now();
  await createSession("user-123", "test@example.com");
  const after = Date.now();

  const [, , options] = mockCookieStore.set.mock.calls[0];
  const expiresMs = options.expires.getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  expect(expiresMs).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
  expect(expiresMs).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
});

test("getSession returns null when no cookie is present", async () => {
  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns session payload after createSession", async () => {
  await createSession("user-123", "test@example.com");

  // Simulate the cookie being stored and readable
  const token = mockCookieStore.set.mock.calls[0][1];
  cookieStore.set("auth-token", token);

  const session = await getSession();
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-123");
  expect(session?.email).toBe("test@example.com");
});

test("getSession returns null for a tampered token", async () => {
  cookieStore.set("auth-token", "invalid.token.value");

  const session = await getSession();
  expect(session).toBeNull();
});

test("deleteSession removes the cookie", async () => {
  cookieStore.set("auth-token", "some-token");

  await deleteSession();

  expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
});

test("verifySession returns null when request has no cookie", async () => {
  const request = new NextRequest("http://localhost/");
  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns session payload for a valid token", async () => {
  await createSession("user-456", "another@example.com");
  const token = mockCookieStore.set.mock.calls[0][1];

  const request = new NextRequest("http://localhost/", {
    headers: { cookie: `auth-token=${token}` },
  });

  const session = await verifySession(request);
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-456");
  expect(session?.email).toBe("another@example.com");
});

test("verifySession returns null for a tampered token", async () => {
  const request = new NextRequest("http://localhost/", {
    headers: { cookie: "auth-token=bad.token.here" },
  });

  const session = await verifySession(request);
  expect(session).toBeNull();
});
