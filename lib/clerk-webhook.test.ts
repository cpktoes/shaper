import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { describe, expect, it, vi } from "vitest";
import type { AccountDataDeleted, ClerkWebhookDeps, ClerkWebhookLogLevel } from "./clerk-webhook";
import { CLERK_WEBHOOK_BODIES, handleClerkWebhook } from "./clerk-webhook";
import type { SignUpNoticeOutcome } from "./contact/sign-up-notice";
import { buildSignedWebhookRequest, buildUnsignedRequest, createTestSigningSecret } from "./clerk-webhook-test-signing";

/**
 * @clerk/nextjs/webhooks types verifyWebhook's parameter as NextRequest-only (`RequestLike`), but
 * its own implementation (node_modules/@clerk/nextjs/dist/cjs/webhooks.js) passes a plain Web
 * `Request` straight through to @clerk/backend's verifyWebhook unchanged when
 * `isRequestWebAPI(request)` is true — see app/api/webhooks/clerk/route.ts's matching comment.
 * This wraps that one cast so the real-signature cases below can call it with a standard Request.
 */
type ClerkVerifyRequest = Parameters<typeof verifyWebhook>[0];
function verifyReal(signingSecret: string) {
  return (r: Request) => verifyWebhook(r as unknown as ClerkVerifyRequest, { signingSecret });
}

/**
 * TDD RED for quick 260930-ckm, Task 1: the pure-ish core with every dependency injected as a
 * fake. Proves the eight behaviors the plan lists, including the real-signature cases (behavior
 * 8), before lib/clerk-webhook.ts exists. Every case also checks that no recorded log line and no
 * response body ever contains the shaper's Clerk user id, an email address, or a thrown error's
 * own message — because Drizzle's own query errors carry the id in their message, and this app
 * never repeats what Clerk tells it back into a log a stranger could read.
 */

const USER_ID = "user_test_2abc";
const EMAIL = "shaper@example.com";

type RecordedLog = { level: ClerkWebhookLogLevel; line: string };

function makeDeps(overrides: Partial<ClerkWebhookDeps> = {}): {
  deps: ClerkWebhookDeps;
  logs: RecordedLog[];
  verify: ReturnType<typeof vi.fn>;
  deleteAccountData: ReturnType<typeof vi.fn>;
  notifySignUp: ReturnType<typeof vi.fn>;
  endPlan: ReturnType<typeof vi.fn>;
  /** The plan step and the delete, in the order they really ran. */
  order: string[];
} {
  const logs: RecordedLog[] = [];
  const order: string[] = [];
  const verify = vi.fn(async () => ({
    type: "user.deleted",
    object: "event",
    data: { object: "user", id: USER_ID, deleted: true },
    event_attributes: { http_request: { client_ip: "", user_agent: "" } },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as any;
  const given = {
    // Phase 29 (plan 29-07): ending the account's plan at Stripe, which runs before the delete. Here it has nothing to end.
    endPlan: vi.fn(async (): Promise<void> => {}),
    deleteAccountData: vi.fn(async (): Promise<AccountDataDeleted> => ({ boards: 2, settings: 1, savedBlanks: 3, ratings: 4, entitlements: 1, proFileEvents: 5, planChoices: 0, emailAnswers: 0 })),
    ...overrides,
  };
  const endPlan = vi.fn(async (id: string) => {
    order.push("endPlan");
    return given.endPlan(id);
  });
  const deleteAccountData = vi.fn(async (id: string) => {
    order.push("deleteAccountData");
    return given.deleteAccountData(id);
  });
  const notifySignUp = vi.fn(async (): Promise<SignUpNoticeOutcome> => "sent");
  const deps: ClerkWebhookDeps = {
    signingSecretSet: true,
    verify,
    notifySignUp,
    log: (level, line) => logs.push({ level, line }),
    ...overrides,
    endPlan,
    deleteAccountData,
  };
  return { deps, logs, verify, deleteAccountData, notifySignUp, endPlan, order };
}

/** A verify that answers one message of this type about this account. */
function verifyOf(type: string, ...account: [id?: unknown]) {
  // An id handed in as `undefined` is a message with no id, so it is told apart from no id handed in at all.
  const id = account.length === 0 ? USER_ID : account[0];
  return vi.fn(async () => ({
    type,
    object: "event",
    data: { object: "user", id, deleted: true },
    event_attributes: { http_request: { client_ip: "", user_agent: "" } },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  })) as any;
}

function fakeRequest(): Request {
  return new Request("https://www.shaperassistant.com/api/webhooks/clerk", { method: "POST", body: "{}" });
}

/** No response body text and no recorded log line may contain any of the given needles. */
function expectNothingLeaked(bodyText: string, logs: RecordedLog[], needles: string[]) {
  for (const needle of needles) {
    expect(bodyText).not.toContain(needle);
    for (const { line } of logs) {
      expect(line).not.toContain(needle);
    }
  }
}

describe("handleClerkWebhook", () => {
  it("1. no signing secret set on the server -> 400, verify and deleteAccountData never called, one warn line", async () => {
    const { deps, logs, verify, deleteAccountData } = makeDeps({ signingSecretSet: false });
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.refused);
    expect(verify).not.toHaveBeenCalled();
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(logs).toHaveLength(1);
    expect(logs[0].level).toBe("warn");
    expect(logs[0].line.toLowerCase()).toContain("signing secret");
  });

  it("2. verify rejects -> 400, deleteAccountData never called, one warn line that omits the thrown message", async () => {
    const thrown = new Error("Unable to verify incoming webhook: no matching signature found");
    const { deps, logs, deleteAccountData } = makeDeps({ verify: vi.fn(async () => Promise.reject(thrown)) });
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.refused);
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(logs).toHaveLength(1);
    expect(logs[0].level).toBe("warn");
    expect(logs[0].line).not.toContain(thrown.message);
    expect(logs[0].line).not.toContain("no matching signature");
  });

  it("3. user.deleted with an id -> deleteAccountData called once with that id, 200 with both counts, one info line", async () => {
    const { deps, logs, deleteAccountData } = makeDeps();
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(deleteAccountData).toHaveBeenCalledTimes(1);
    expect(deleteAccountData).toHaveBeenCalledWith(USER_ID);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Deleted: saved boards 2, settings rows 1, saved blanks 3, ratings 4, account records 1, file counts 5");
    const infoLines = logs.filter((l) => l.level === "info");
    expect(infoLines).toHaveLength(1);
    expect(infoLines[0].line).toContain("user.deleted");
    expect(infoLines[0].line).toContain("ratings 4, account records 1, file counts 5");
    expect(infoLines[0].line).toContain("2");
    expect(infoLines[0].line).toContain("1");
  });

  it("4. a repeat delivery resolving zero counts is still 200 and idempotent", async () => {
    const { deps } = makeDeps({ deleteAccountData: vi.fn(async () => ({ boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 })) });
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Deleted: saved boards 0, settings rows 0, saved blanks 0, ratings 0, account records 0, file counts 0");
  });

  it.each([
    ["missing id", undefined],
    ["empty string id", ""],
    ["non-string id", 12345 as unknown as string],
  ])("5. user.deleted with %s -> 200 'Nothing to delete', deleteAccountData never called", async (_label, id) => {
    const { deps, deleteAccountData } = makeDeps({
      verify: vi.fn(async () => ({
        type: "user.deleted",
        object: "event",
        data: { object: "user", id, deleted: true },
        event_attributes: { http_request: { client_ip: "", user_agent: "" } },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      })) as any,
    });
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.nothingToDelete);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  // quick 261010-j2f: user.created is no longer ignored (it sends the founder a sign-up note), so
  // the one existing case that had to change is swapped for user.updated.
  it.each(["user.updated", "session.created", "email.created"])(
    "6. %s is acknowledged and ignored, deleteAccountData and notifySignUp never called, the log names the type",
    async (eventType) => {
      const { deps, logs, deleteAccountData, notifySignUp } = makeDeps({
        verify: vi.fn(async () => ({
          type: eventType,
          object: "event",
          data: { object: "user", id: "irrelevant", email_addresses: [{ email_address: EMAIL }] },
          event_attributes: { http_request: { client_ip: "", user_agent: "" } },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        })) as any,
      });
      const response = await handleClerkWebhook(fakeRequest(), deps);
      const bodyText = await response.text();

      expect(response.status).toBe(200);
      expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.ignored);
      expect(deleteAccountData).not.toHaveBeenCalled();
      expect(notifySignUp).not.toHaveBeenCalled();
      expect(logs.some((l) => l.line.includes(eventType))).toBe(true);
      expectNothingLeaked(bodyText, logs, [EMAIL]);
    },
  );

  it("7. deleteAccountData rejects with an error whose message carries the id -> 500, one error line that omits it", async () => {
    const drizzleShapedError = new Error(`Failed query: delete from "models" ...\nparams: ["${USER_ID}"]`);
    const { deps, logs } = makeDeps({ deleteAccountData: vi.fn(async () => Promise.reject(drizzleShapedError)) });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(500);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.failed);
    const errorLines = logs.filter((l) => l.level === "error");
    expect(errorLines).toHaveLength(1);
    expectNothingLeaked(bodyText, logs, [USER_ID, drizzleShapedError.message]);
  });

  it("8. real signatures: a correctly signed user.deleted reaches deleteAccountData and answers 200", async () => {
    const { key, secret } = createTestSigningSecret();
    const body = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const request = buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body, key });
    const { deps, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(request, deps);

    expect(deleteAccountData).toHaveBeenCalledWith(USER_ID);
    expect(response.status).toBe(200);
  });

  it("8. real signatures: the body changed after signing -> 400, deleteAccountData never called", async () => {
    const { key, secret } = createTestSigningSecret();
    const signedBody = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const signed = buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body: signedBody, key });
    const tamperedBody = JSON.stringify({ type: "user.deleted", data: { object: "user", id: "user_someone_else", deleted: true } });
    const tampered = new Request(signed.url, { method: "POST", body: tamperedBody, headers: signed.headers });
    const { deps, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(tampered, deps);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.refused);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("8. real signatures: signed with a different runtime-generated key -> 400", async () => {
    const { secret } = createTestSigningSecret();
    const { key: wrongKey } = createTestSigningSecret();
    const body = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const request = buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body, key: wrongKey });
    const { deps, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(request, deps);

    expect(response.status).toBe(400);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("8. real signatures: signed with a timestamp 10 minutes in the past -> 400", async () => {
    const { key, secret } = createTestSigningSecret();
    const body = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const tenMinutesAgo = Math.floor(Date.now() / 1000) - 10 * 60;
    const request = buildSignedWebhookRequest({
      url: "https://www.shaperassistant.com/api/webhooks/clerk",
      body,
      key,
      timestampSeconds: tenMinutesAgo,
    });
    const { deps, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(request, deps);

    expect(response.status).toBe(400);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("8. real signatures: no svix headers at all -> 400", async () => {
    const { secret } = createTestSigningSecret();
    const body = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const request = buildUnsignedRequest("https://www.shaperassistant.com/api/webhooks/clerk", body);
    const { deps, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(request, deps);

    expect(response.status).toBe(400);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });
});

/**
 * Quick 261010-j2f: a verified user.created tells the founder about the new account. The email
 * itself is faked here (deps.notifySignUp); lib/contact/sign-up-notice.test.ts and the route tests
 * prove what the email says. What this block pins: the answer is 200 whatever happened to the
 * email (so Clerk never retries a sign-up note), one fixed log line per outcome, and nothing
 * identifying in any body or log line.
 */
/**
 * Phase 29 (plan 29-07; T-29-35, T-29-36, T-29-37): an account deleted from Clerk's own side, by the shaper in Clerk's
 * panel or by the founder in Clerk's dashboard, never passes through Delete my account. So the plan is ended here too,
 * before anything is deleted, and a plan that could not be ended stops the delete and asks Clerk to send the message
 * again. The account is only ever the one Clerk's verified message names.
 */
describe("user.deleted ends the account's paid plan before anything is deleted (plan 29-07)", () => {
  it("the plan is ended for the account the message names, and only then is its data deleted", async () => {
    const { deps, endPlan, deleteAccountData, order } = makeDeps();
    const response = await handleClerkWebhook(fakeRequest(), deps);

    expect(response.status).toBe(200);
    expect(order).toEqual(["endPlan", "deleteAccountData"]);
    expect(endPlan).toHaveBeenCalledTimes(1);
    expect(endPlan).toHaveBeenCalledWith(USER_ID);
    expect(deleteAccountData).toHaveBeenCalledWith(USER_ID);
  });

  it("the delete does not start until the plan step has finished", async () => {
    let finish: () => void = () => {};
    const { deps, order } = makeDeps({ endPlan: vi.fn(() => new Promise<void>((resolve) => (finish = resolve))) });
    const answered = handleClerkWebhook(fakeRequest(), deps);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(order).toEqual(["endPlan"]);
    finish();
    expect((await answered).status).toBe(200);
    expect(order).toEqual(["endPlan", "deleteAccountData"]);
  });

  it("the plan can't be ended -> 500 with its own fixed body so Clerk retries, nothing is deleted, one error line that names nobody", async () => {
    const stripeShapedError = new Error(`No such customer: cus_made-up-customer (account ${USER_ID})`);
    const { deps, logs, deleteAccountData, order } = makeDeps({ endPlan: vi.fn(async () => Promise.reject(stripeShapedError)) });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(500);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.planNotEnded);
    expect(bodyText).toBe("Plan not ended");
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(order).toEqual(["endPlan"]);
    const errorLines = logs.filter((l) => l.level === "error");
    expect(errorLines).toHaveLength(1);
    expect(logs).toHaveLength(1);
    expectNothingLeaked(bodyText, logs, [USER_ID, stripeShapedError.message, "cus_made-up-customer"]);
  });

  it("a plan step that throws something that is not an Error is answered the same way", async () => {
    const { deps, deleteAccountData } = makeDeps({ endPlan: vi.fn(async () => Promise.reject("no key on this server")) });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.planNotEnded);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("Clerk's retry after the plan could be ended deletes the data: the second delivery runs both steps", async () => {
    const endPlan = vi.fn<(id: string) => Promise<void>>().mockRejectedValueOnce(new Error("Stripe is down")).mockResolvedValue(undefined);
    const { deps, deleteAccountData, order } = makeDeps({ endPlan });
    expect((await handleClerkWebhook(fakeRequest(), deps)).status).toBe(500);
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect((await handleClerkWebhook(fakeRequest(), deps)).status).toBe(200);
    expect(order).toEqual(["endPlan", "endPlan", "deleteAccountData"]);
  });

  it("a second delivery after a success finds no plan and no data, and is answered as handled", async () => {
    const { deps, order } = makeDeps({
      deleteAccountData: vi
        .fn<() => Promise<AccountDataDeleted>>()
        .mockResolvedValueOnce({ boards: 2, settings: 1, savedBlanks: 0, ratings: 0, entitlements: 1, proFileEvents: 0, planChoices: 0, emailAnswers: 0 })
        .mockResolvedValue({ boards: 0, settings: 0, savedBlanks: 0, ratings: 0, entitlements: 0, proFileEvents: 0, planChoices: 0, emailAnswers: 0 }),
    });
    expect((await handleClerkWebhook(fakeRequest(), deps)).status).toBe(200);
    const again = await handleClerkWebhook(fakeRequest(), deps);
    expect(again.status).toBe(200);
    expect(await again.text()).toBe("Deleted: saved boards 0, settings rows 0, saved blanks 0, ratings 0, account records 0, file counts 0");
    expect(order).toEqual(["endPlan", "deleteAccountData", "endPlan", "deleteAccountData"]);
  });

  it("the data delete failing after the plan was ended is still 'Webhook failed', so the two failures can be told apart", async () => {
    const { deps, order } = makeDeps({ deleteAccountData: vi.fn(async () => Promise.reject(new Error("database is down"))) });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    expect(response.status).toBe(500);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.failed);
    expect(order).toEqual(["endPlan", "deleteAccountData"]);
  });

  it.each(["user.updated", "session.created", "email.created", "subscription.updated", "subscription.deleted", "subscriptionItem.canceled", "user.created"])(
    "%s ends nobody's plan and deletes nothing",
    async (eventType) => {
      const { deps, endPlan, deleteAccountData, order } = makeDeps({ verify: verifyOf(eventType) });
      const response = await handleClerkWebhook(fakeRequest(), deps);
      expect(response.status).toBe(200);
      expect(endPlan).not.toHaveBeenCalled();
      expect(deleteAccountData).not.toHaveBeenCalled();
      expect(order).toEqual([]);
    },
  );

  it.each([
    ["missing id", undefined],
    ["empty string id", ""],
    ["non-string id", 12345],
  ])("user.deleted with %s ends nobody's plan", async (_label, id) => {
    const { deps, endPlan, order } = makeDeps({ verify: verifyOf("user.deleted", id) });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.nothingToDelete);
    expect(endPlan).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it("an unsigned or refused request ends nobody's plan", async () => {
    const refused = makeDeps({ verify: vi.fn(async () => Promise.reject(new Error("no matching signature found"))) });
    expect((await handleClerkWebhook(fakeRequest(), refused.deps)).status).toBe(400);
    expect(refused.endPlan).not.toHaveBeenCalled();

    const noSecret = makeDeps({ signingSecretSet: false });
    expect((await handleClerkWebhook(fakeRequest(), noSecret.deps)).status).toBe(400);
    expect(noSecret.endPlan).not.toHaveBeenCalled();
  });

  it("real signatures: the account whose plan is ended is the one in the signed body, and a changed body ends nobody's", async () => {
    const { key, secret } = createTestSigningSecret();
    const url = "https://www.shaperassistant.com/api/webhooks/clerk";
    const body = JSON.stringify({ type: "user.deleted", data: { object: "user", id: USER_ID, deleted: true } });
    const signed = makeDeps({ verify: verifyReal(secret) });
    expect((await handleClerkWebhook(buildSignedWebhookRequest({ url, body, key }), signed.deps)).status).toBe(200);
    expect(signed.endPlan).toHaveBeenCalledWith(USER_ID);

    const original = buildSignedWebhookRequest({ url, body, key });
    const tampered = new Request(url, {
      method: "POST",
      body: JSON.stringify({ type: "user.deleted", data: { object: "user", id: "user_someone_else", deleted: true } }),
      headers: original.headers,
    });
    const changed = makeDeps({ verify: verifyReal(secret) });
    expect((await handleClerkWebhook(tampered, changed.deps)).status).toBe(400);
    expect(changed.endPlan).not.toHaveBeenCalled();
    expect(changed.deleteAccountData).not.toHaveBeenCalled();
  });

  it("the fixed bodies are eight, and none of them could name an account", () => {
    expect(Object.keys(CLERK_WEBHOOK_BODIES)).toHaveLength(8);
    expect(new Set(Object.values(CLERK_WEBHOOK_BODIES)).size).toBe(8);
    for (const body of Object.values(CLERK_WEBHOOK_BODIES)) expect(body).not.toMatch(/user_|cus_|sub_|@/);
  });
});

describe("user.created (quick 261010-j2f)", () => {
  const SIGN_UP_NAME = "Jane Shaper";
  const SIGN_UP_EMAIL = "jane@example.com";
  const SIGN_UP_ID = "user_test_2abc";
  const SIGN_UP_NEEDLES = [SIGN_UP_ID, SIGN_UP_EMAIL, "Jane", "Shaper Jane", SIGN_UP_NAME];

  const googleUserData = {
    object: "user",
    id: SIGN_UP_ID,
    first_name: "Jane",
    last_name: "Shaper",
    primary_email_address_id: "idn_test_1",
    email_addresses: [
      {
        id: "idn_test_1",
        email_address: SIGN_UP_EMAIL,
        verification: { status: "verified", strategy: "from_oauth_google" },
        linked_to: [{ type: "oauth_google", id: "idn_test_2" }],
      },
    ],
    external_accounts: [{ provider: "oauth_google", verification: { strategy: "oauth_google" } }],
    password_enabled: false,
    image_url: "https://img.clerk.com/example",
    created_at: Date.UTC(2026, 9, 10, 21, 15),
  };

  function userCreatedVerify() {
    return vi.fn(async () => ({
      type: "user.created",
      object: "event",
      data: googleUserData,
      event_attributes: { http_request: { client_ip: "203.0.113.9", user_agent: "test-agent" } },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    })) as any;
  }

  it("a 'sent' note answers 200 'Sign-up email sent', calls notifySignUp once with the event's data, one info line naming user.created", async () => {
    const { deps, logs, deleteAccountData, notifySignUp } = makeDeps({ verify: userCreatedVerify() });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(200);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.signUpEmailSent);
    expect(bodyText).toBe("Sign-up email sent");
    expect(notifySignUp).toHaveBeenCalledTimes(1);
    expect(notifySignUp).toHaveBeenCalledWith(googleUserData);
    expect(deleteAccountData).not.toHaveBeenCalled();
    expect(logs).toHaveLength(1);
    expect(logs[0].level).toBe("info");
    expect(logs[0].line).toContain("user.created");
    expectNothingLeaked(bodyText, logs, SIGN_UP_NEEDLES);
  });

  it("a 'skipped' note answers 200 'Sign-up email skipped: no email key on this server' with one info line saying no key is set", async () => {
    const { deps, logs } = makeDeps({
      verify: userCreatedVerify(),
      notifySignUp: vi.fn(async (): Promise<SignUpNoticeOutcome> => "skipped"),
    });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(200);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.signUpEmailSkipped);
    expect(bodyText).toBe("Sign-up email skipped: no email key on this server");
    expect(logs).toHaveLength(1);
    expect(logs[0].level).toBe("info");
    expect(logs[0].line).toContain("RESEND_API_KEY");
    expect(logs[0].line.toLowerCase()).toContain("skipped");
    expectNothingLeaked(bodyText, logs, SIGN_UP_NEEDLES);
  });

  it("a 'failed' note still answers 200 'Sign-up email failed' with one error line", async () => {
    const { deps, logs } = makeDeps({
      verify: userCreatedVerify(),
      notifySignUp: vi.fn(async (): Promise<SignUpNoticeOutcome> => "failed"),
    });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(200);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.signUpEmailFailed);
    expect(bodyText).toBe("Sign-up email failed");
    const errorLines = logs.filter((l) => l.level === "error");
    expect(errorLines).toHaveLength(1);
    expect(errorLines[0].line).toContain("user.created");
    expectNothingLeaked(bodyText, logs, SIGN_UP_NEEDLES);
  });

  it("notifySignUp throwing an Error that carries the email answers 200 'Sign-up email failed' and the error line omits the message", async () => {
    const thrown = new Error(`Resend refused ${SIGN_UP_EMAIL} for ${SIGN_UP_ID}`);
    const { deps, logs } = makeDeps({
      verify: userCreatedVerify(),
      notifySignUp: vi.fn(async () => Promise.reject(thrown)),
    });
    const response = await handleClerkWebhook(fakeRequest(), deps);
    const bodyText = await response.text();

    expect(response.status).toBe(200);
    expect(bodyText).toBe(CLERK_WEBHOOK_BODIES.signUpEmailFailed);
    expect(logs.filter((l) => l.level === "error")).toHaveLength(1);
    expectNothingLeaked(bodyText, logs, [...SIGN_UP_NEEDLES, thrown.message]);
  });

  it("real signatures: a correctly signed user.created reaches notifySignUp with the parsed email_addresses", async () => {
    const { key, secret } = createTestSigningSecret();
    const body = JSON.stringify({ type: "user.created", data: googleUserData });
    const request = buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body, key });
    const { deps, notifySignUp, deleteAccountData } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(request, deps);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.signUpEmailSent);
    expect(notifySignUp).toHaveBeenCalledTimes(1);
    const passed = notifySignUp.mock.calls[0][0] as { email_addresses: { email_address: string }[] };
    expect(passed.email_addresses[0].email_address).toBe(SIGN_UP_EMAIL);
    expect(deleteAccountData).not.toHaveBeenCalled();
  });

  it("real signatures: a user.created whose body changed after signing -> 400 and notifySignUp is never called", async () => {
    const { key, secret } = createTestSigningSecret();
    const signedBody = JSON.stringify({ type: "user.created", data: googleUserData });
    const signed = buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body: signedBody, key });
    const tamperedBody = JSON.stringify({
      type: "user.created",
      data: { ...googleUserData, first_name: "Mallory" },
    });
    const tampered = new Request(signed.url, { method: "POST", body: tamperedBody, headers: signed.headers });
    const { deps, notifySignUp } = makeDeps({ verify: verifyReal(secret) });

    const response = await handleClerkWebhook(tampered, deps);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe(CLERK_WEBHOOK_BODIES.refused);
    expect(notifySignUp).not.toHaveBeenCalled();
  });
});
