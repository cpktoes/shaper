import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildSignedWebhookRequest, buildUnsignedRequest, createTestSigningSecret } from "./clerk-webhook-test-signing";
import { STRIPE_KEY_ENV } from "./billing/stripe-catalog";
import { RESEND_SEND_URL } from "./contact/delivery";
import { CONTACT_RECIPIENT, CONTACT_SENDER } from "./contact/message";

/**
 * TDD RED for quick 260930-ckm, Task 2 (R1–R8): proof against the REAL route module — not the
 * injected-fakes core lib/clerk-webhook.test.ts already covers — that verification really runs
 * before the database is ever touched.
 *
 * The env is stubbed BEFORE the route is imported, and the route is imported dynamically inside
 * beforeAll: `lib/db/client.ts` calls `neon(process.env.DATABASE_URL!)` at module load, so a
 * static `import "@/app/api/webhooks/clerk/route"` at the top of this file would dial Neon with
 * no URL before the stub ever ran. The fake DATABASE_URL below is never actually dialled, because
 * every database call in this file goes through a `vi.spyOn(db, "batch")` — nothing here makes a
 * real network call. This is the mechanical proof that POST really wires verifyWebhook, the
 * signing-secret check, and deleteAccountData together in the order the core assumes.
 *
 * Phase 29 (plan 29-07): the route now reads the account's own record before it deletes anything, to end a paid plan
 * first. That read is a database call of its own, outside the batch this file spies on, so it is answered here by
 * `accountRecord.read`: no record unless a case says otherwise. Nothing here reaches Stripe: this file's server holds
 * no Stripe key (it is blanked below), and the one case with a Stripe customer proves that such a server deletes
 * nothing. A plan really being ended is proved with a pretend Stripe in lib/account/account-data.test.ts and
 * lib/billing/end-plan.test.ts.
 */

const accountRecord = vi.hoisted(() => ({
  /** What the route's read of the account's record answers: the account's Stripe customer, or null for no record. */
  read: null as unknown as import("vitest").Mock<(clerkUserId: string) => Promise<{ stripeCustomerId: string | null } | null>>,
}));
vi.mock("@/lib/db/billing-writes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db/billing-writes")>()),
  billingRowOf: (_database: unknown, clerkUserId: string) => accountRecord.read(clerkUserId),
}));

const ROUTE_USER_ID = "user_test_route";
const PINNED_MODELS_SQL = 'delete from "models" where "models"."clerk_user_id" = $1 returning "id"';
const PINNED_PREFS_SQL =
  'delete from "user_preferences" where "user_preferences"."clerk_user_id" = $1 returning "clerk_user_id"';
// Quick 261016-mkb: the shaper's saved blanks go with the account, in the same batch.
const PINNED_SAVED_BLANKS_SQL = 'delete from "user_blanks" where "user_blanks"."clerk_user_id" = $1 returning "id"';
// Phase 21: the stars the shaper gave other shapers' Shop boards go too.
const PINNED_RATINGS_SQL = 'delete from "model_ratings" where "model_ratings"."clerk_user_id" = $1 returning "model_id"';
// Phase 25: the account's own record of its tier goes too.
const PINNED_ENTITLEMENTS_SQL =
  'delete from "account_entitlements" where "account_entitlements"."clerk_user_id" = $1 returning "clerk_user_id"';
// Phase 26: the count of Pro files made for the shaper goes too.
const PINNED_PRO_FILE_EVENTS_SQL = 'delete from "pro_file_events" where "pro_file_events"."clerk_user_id" = $1 returning "id"';
// Phase 32: the plan the shaper chose and every answer to the email question go too.
const PINNED_PLAN_CHOICES_SQL = 'delete from "plan_choices" where "plan_choices"."clerk_user_id" = $1 returning "clerk_user_id"';
const PINNED_EMAIL_ANSWERS_SQL = 'delete from "email_answers" where "email_answers"."clerk_user_id" = $1 returning "id"';

let signingKey: Buffer;
let signingSecret: string;
let POST: (request: Request) => Promise<Response>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any;
let routeModule: Record<string, unknown>;

beforeAll(async () => {
  const generated = createTestSigningSecret();
  signingKey = generated.key;
  signingSecret = generated.secret;

  vi.stubEnv("DATABASE_URL", "postgresql://nobody:nothing@localhost/none");
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", signingSecret);
  // Quick 261010-j2f: no case in this file may ever send a real email. The key and the stand-in
  // switch start blank; the sign-up cases below stub a fake key per case and restore it.
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("SHAPER_CONTACT_STAND_IN", "");
  // Phase 29: no case in this file may ever reach Stripe. This server holds no Stripe key.
  vi.stubEnv(STRIPE_KEY_ENV, "");

  routeModule = await import("@/app/api/webhooks/clerk/route");
  POST = routeModule.POST as typeof POST;
  db = (await import("@/lib/db/client")).db;
});

afterAll(() => {
  vi.unstubAllEnvs();
});

let batchSpy: ReturnType<typeof vi.spyOn>;
let fetchSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // Quick 261010-j2f: nothing in this file can reach the internet. Every case gets a fetch that
  // rejects; the sign-up cases replace it with a canned Resend answer.
  fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network in this file"));
  // Fresh spy per test (restored below): vi.spyOn on an already-mocked property returns the same
  // mock instance rather than a new one, which would otherwise leak call history across tests.
  batchSpy = vi.spyOn(db, "batch");
  // Phase 29: an account with no record, so no plan to end, unless a case says otherwise.
  accountRecord.read = vi.fn(async () => null);
});

afterEach(() => {
  batchSpy.mockRestore();
  fetchSpy.mockRestore();
});

function userDeletedBody(id: string): string {
  return JSON.stringify({ type: "user.deleted", data: { object: "user", id, deleted: true } });
}

const SIGN_UP_SUBJECT = "New Shaper Assistant sign-up: Jane Shaper";
const SIGN_UP_TEXT = [
  "A new shaper just created an account on Shaper Assistant.",
  "",
  "Name: Jane Shaper",
  "Email: jane@example.com",
  "Signed up with: Google",
  "When: Saturday, October 10, 2026 at 2:15 PM PDT (Pacific time)",
  "",
  "--",
  "Sent automatically by shaperassistant.com when an account is created.",
].join("\n");

function googleSignUpBody(): string {
  return JSON.stringify({
    type: "user.created",
    data: {
      object: "user",
      id: "user_test_signup",
      first_name: "Jane",
      last_name: "Shaper",
      primary_email_address_id: "idn_test_1",
      email_addresses: [
        {
          id: "idn_test_1",
          email_address: "jane@example.com",
          verification: { status: "verified", strategy: "from_oauth_google" },
          linked_to: [{ type: "oauth_google", id: "idn_test_2" }],
        },
      ],
      external_accounts: [{ provider: "oauth_google", verification: { strategy: "oauth_google" } }],
      password_enabled: false,
      image_url: "https://img.clerk.com/example",
      created_at: Date.UTC(2026, 9, 10, 21, 15),
    },
  });
}

function signedRequest(body: string, key: Buffer = signingKey): Request {
  return buildSignedWebhookRequest({ url: "https://www.shaperassistant.com/api/webhooks/clerk", body, key });
}

describe("POST /api/webhooks/clerk (the real route)", () => {
  it("R1. a correctly signed user.deleted reaches the database through eight owner-scoped deletes (Phase 21: the ratings too; Phase 25: the account record too; Phase 26: the file counts too; Phase 32: the plan choice and the email answers too)", async () => {
    // One result array per statement, in the batch's order: boards, settings, saved blanks, ratings, the account record,
    // the file counts, the plan choice, the email answers (what the driver returns).
    batchSpy.mockResolvedValue([
      [{ id: "a" }],
      [{ clerkUserId: ROUTE_USER_ID }],
      [{ id: "b" }, { id: "c" }],
      [{ modelId: "m1" }],
      [{ clerkUserId: ROUTE_USER_ID }],
      [{ id: 1 }, { id: 2 }, { id: 3 }],
      [{ clerkUserId: ROUTE_USER_ID }],
      [{ id: "d" }, { id: "e" }],
    ]);
    const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Deleted: saved boards 1, settings rows 1, saved blanks 2, ratings 1, account records 1, file counts 3");
    // Phase 29: the account's own record was read first, for the account the signed message names.
    expect(accountRecord.read.mock.calls).toEqual([[ROUTE_USER_ID]]);
    expect(batchSpy).toHaveBeenCalledTimes(1);
    const statements = batchSpy.mock.calls[0][0] as { toSQL: () => { sql: string; params: unknown[] } }[];
    expect(statements).toHaveLength(8);
    expect(statements[0].toSQL()).toEqual({ sql: PINNED_MODELS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[1].toSQL()).toEqual({ sql: PINNED_PREFS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[2].toSQL()).toEqual({ sql: PINNED_SAVED_BLANKS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[3].toSQL()).toEqual({ sql: PINNED_RATINGS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[4].toSQL()).toEqual({ sql: PINNED_ENTITLEMENTS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[5].toSQL()).toEqual({ sql: PINNED_PRO_FILE_EVENTS_SQL, params: [ROUTE_USER_ID] });
    expect(statements[6].toSQL()).toEqual({ sql: PINNED_PLAN_CHOICES_SQL, params: [ROUTE_USER_ID] });
    expect(statements[7].toSQL()).toEqual({ sql: PINNED_EMAIL_ANSWERS_SQL, params: [ROUTE_USER_ID] });
  });

  it("R2. a correctly signed session.created is ignored; batch is never called", async () => {
    const body = JSON.stringify({ type: "session.created", data: { object: "session", id: "sess_test" } });
    const response = await POST(signedRequest(body));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Ignored");
    expect(batchSpy).not.toHaveBeenCalled();
  });

  it("R3. the signed user.deleted with its body altered after signing is refused; batch is never called", async () => {
    const signed = signedRequest(userDeletedBody(ROUTE_USER_ID));
    const tampered = new Request(signed.url, {
      method: "POST",
      body: userDeletedBody("user_someone_else"),
      headers: signed.headers,
    });
    const response = await POST(tampered);

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Webhook refused");
    expect(batchSpy).not.toHaveBeenCalled();
  });

  it("R4. an unsigned POST with a JSON body and no svix headers is refused; batch is never called", async () => {
    const response = await POST(
      buildUnsignedRequest("https://www.shaperassistant.com/api/webhooks/clerk", userDeletedBody(ROUTE_USER_ID)),
    );

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Webhook refused");
    expect(batchSpy).not.toHaveBeenCalled();
  });

  it("R5. with no signing secret set on the server, a request signed with the real secret is still refused", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "");
    try {
      const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));
      expect(response.status).toBe(400);
      expect(await response.text()).toBe("Webhook refused");
      expect(batchSpy).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", signingSecret);
    }
  });

  it("R6. a database failure answers 500 so Clerk retries", async () => {
    batchSpy.mockRejectedValue(new Error(`Failed query: ...\nparams: ["${ROUTE_USER_ID}"]`));
    const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Webhook failed");
  });

  it("R13. an account with a Stripe customer, on a server with no Stripe key: 500 'Plan not ended', nothing is deleted and nothing is sent anywhere (plan 29-07)", async () => {
    accountRecord.read = vi.fn(async () => ({ stripeCustomerId: "cus_made-up-customer" }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));
      const body = await response.text();

      expect(response.status).toBe(500);
      expect(body).toBe("Plan not ended");
      expect(batchSpy).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
      const logged = JSON.stringify(errorSpy.mock.calls);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      for (const said of [body, logged]) {
        expect(said).not.toContain(ROUTE_USER_ID);
        expect(said).not.toContain("cus_made-up-customer");
      }
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("R14. the account's record can't be read: 500 so Clerk retries, and nothing is deleted. A record that can't be read is never taken for no plan (plan 29-07)", async () => {
    accountRecord.read = vi.fn(async () => Promise.reject(new Error(`Failed query: ...\nparams: ["${ROUTE_USER_ID}"]`)));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));

      expect(response.status).toBe(500);
      expect(await response.text()).toBe("Plan not ended");
      expect(batchSpy).not.toHaveBeenCalled();
      expect(JSON.stringify(errorSpy.mock.calls)).not.toContain(ROUTE_USER_ID);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("R15. a record with no Stripe customer (a plan given by hand) has nothing to end: the delete runs, with no Stripe key needed (plan 29-07)", async () => {
    accountRecord.read = vi.fn(async () => ({ stripeCustomerId: null }));
    batchSpy.mockResolvedValue([[], [], [], [], [{ clerkUserId: ROUTE_USER_ID }], [], [], []]);
    const response = await POST(signedRequest(userDeletedBody(ROUTE_USER_ID)));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Deleted: saved boards 0, settings rows 0, saved blanks 0, ratings 0, account records 1, file counts 0");
    expect(batchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("R16. a message that is not user.deleted, and one that is refused, never read the account's record (plan 29-07)", async () => {
    const other = await POST(signedRequest(JSON.stringify({ type: "session.created", data: { object: "session", id: "sess_test" } })));
    expect(other.status).toBe(200);
    const unsigned = await POST(buildUnsignedRequest("https://www.shaperassistant.com/api/webhooks/clerk", userDeletedBody(ROUTE_USER_ID)));
    expect(unsigned.status).toBe(400);
    expect(accountRecord.read).not.toHaveBeenCalled();
    expect(batchSpy).not.toHaveBeenCalled();
  });

  it("R7. the route module exports POST only — no GET, PUT, PATCH, DELETE or HEAD", () => {
    expect(typeof routeModule.POST).toBe("function");
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD"]) {
      expect(routeModule[method]).toBeUndefined();
    }
  });
});

describe("POST /api/webhooks/clerk — user.created sign-up note (quick 261010-j2f)", () => {
  it("R9. a correctly signed Google user.created sends exactly one Resend request carrying the pinned note", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_not_a_real_key");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "re_test_1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    try {
      const response = await POST(signedRequest(googleSignUpBody()));

      expect(response.status).toBe(200);
      expect(await response.text()).toBe("Sign-up email sent");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(RESEND_SEND_URL);
      const sent = JSON.parse(init.body as string);
      expect(sent).toEqual({
        from: CONTACT_SENDER,
        to: [CONTACT_RECIPIENT],
        subject: SIGN_UP_SUBJECT,
        text: SIGN_UP_TEXT,
        reply_to: "jane@example.com",
      });
      expect("html" in sent).toBe(false);
      expect(batchSpy).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv("RESEND_API_KEY", "");
    }
  });
});

describe("POST /api/webhooks/clerk — user.created when the note cannot or does not send (quick 261010-j2f)", () => {
  it("R10. with no RESEND_API_KEY the answer is 200 'skipped' and fetch is never called", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const response = await POST(signedRequest(googleSignUpBody()));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Sign-up email skipped: no email key on this server");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("R11. with a key set AND the browser suite's stand-in switch on, the answer is the same 'skipped' and fetch is never called", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_not_a_real_key");
    vi.stubEnv("SHAPER_CONTACT_STAND_IN", "1");
    try {
      const response = await POST(signedRequest(googleSignUpBody()));

      expect(response.status).toBe(200);
      expect(await response.text()).toBe("Sign-up email skipped: no email key on this server");
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv("RESEND_API_KEY", "");
      vi.stubEnv("SHAPER_CONTACT_STAND_IN", "");
    }
  });

  it("R12. with a key set and Resend answering 500 the answer is still 200 'Sign-up email failed'", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_not_a_real_key");
    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ name: "application_error" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await POST(signedRequest(googleSignUpBody()));

      expect(response.status).toBe(200);
      expect(await response.text()).toBe("Sign-up email failed");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(errorSpy.mock.calls);
      expect(logged).not.toContain("jane@example.com");
      expect(logged).not.toContain("Jane");
      expect(logged).not.toContain("user_test_signup");
      expect(logged).not.toContain("re_test_not_a_real_key");
    } finally {
      errorSpy.mockRestore();
      vi.stubEnv("RESEND_API_KEY", "");
    }
  });
});

describe("boundary: the signing secret never carries Next's public-variable prefix", () => {
  function collectSourceFiles(dir: string): string[] {
    const entries = readdirSync(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...collectSourceFiles(full));
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        files.push(full);
      }
    }
    return files;
  }

  it("R8. no non-test file under app/, components/ or lib/ names CLERK_WEBHOOK_SIGNING_SECRET with the public prefix", () => {
    // Built from parts (the delivery.test.ts boundary (b) idiom) so this test's own source never
    // matches its own search needle.
    const publicPrefix = ["NEXT", "_PUBLIC_"].join("");
    const keyName = ["CLERK_WEBHOOK", "_SIGNING_SECRET"].join("");
    const needle = publicPrefix + keyName;

    const repoRoot = fileURLToPath(new URL("..", import.meta.url));
    const dirs = ["app", "components", "lib"].map((d) => join(repoRoot, d));
    const offenders: string[] = [];
    for (const dir of dirs) {
      for (const file of collectSourceFiles(dir)) {
        if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
        if (readFileSync(file, "utf8").includes(needle)) offenders.push(file);
      }
    }
    expect(offenders, `Found the public-prefixed key name in: ${offenders.join(", ")}`).toEqual([]);
  });
});
