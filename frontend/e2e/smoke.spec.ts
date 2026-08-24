import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

/**
 * End-to-end smoke test of the critical revenue path:
 *   log in → register a member → allocate a seat → record a payment
 * and then confirm the payment surfaces in the UI (member profile) and the
 * immutable audit log.
 *
 * Login and the final assertions go through the browser UI. The three write
 * steps go through the authenticated API using the very token the login UI
 * obtained — this keeps the test resilient to the 19-field dynamic registration
 * form while still exercising the whole gateway→services→datastore chain that a
 * librarian's clicks would trigger.
 */

// Defaults to the seeded demo tenant; override for another environment with
// E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD (see docs/DEPLOYMENT.md).
const OWNER = {
  email: process.env.E2E_OWNER_EMAIL ?? 'owner@sankalplibrary.in',
  password: process.env.E2E_OWNER_PASSWORD ?? 'Sankalp@2026',
};

async function login(page: Page): Promise<string> {
  await page.goto('/login');
  await page.locator('input[name="email"]').fill(OWNER.email);
  await page.locator('input[name="password"]').fill(OWNER.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  // The token the UI just stored — reused for the API-driven write steps.
  const raw = await page.evaluate(() => localStorage.getItem('library-auth'));
  expect(raw).toBeTruthy();
  const token = JSON.parse(raw!).state.session.accessToken as string;
  expect(token).toBeTruthy();
  return token;
}

function authed(request: APIRequestContext, token: string) {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  return {
    get: (url: string) => request.get(url, { headers }),
    post: (url: string, data: unknown) => request.post(url, { headers, data }),
  };
}

test('owner logs in, registers a member, allocates a seat, records a payment', async ({ page, request }) => {
  const token = await login(page);
  const api = authed(request, token);
  const stamp = Date.now();

  // 1. Register a member (all config-required student fields).
  const memberRes = await api.post('/api/members', {
    fullName: `E2E Smoke ${stamp}`,
    dob: '1999-01-01',
    gender: 'MALE',
    primaryMobile: String(9000000000 + (stamp % 1000000000)),
    permanentAddress: '1 Test Lane, Pune',
    guardianName: 'Guardian E2E',
    guardianMobile: '9812345678',
    idProofType: 'AADHAAR',
    houseRulesAck: true,
    termsAccepted: true,
  });
  expect(memberRes.ok(), await memberRes.text()).toBeTruthy();
  const memberId = (await memberRes.json()).memberId as string;
  expect(memberId).toBeTruthy();

  // 2. Allocate the first available seat for some room/shift/plan combination.
  const [rooms, shifts, plans] = await Promise.all([
    (await api.get('/api/rooms')).json(),
    (await api.get('/api/shifts')).json(),
    (await api.get('/api/plans')).json(),
  ]);
  expect(rooms.length, 'a seeded room exists').toBeGreaterThan(0);
  expect(shifts.length).toBeGreaterThan(0);
  expect(plans.length).toBeGreaterThan(0);

  let allocated: { seatId: string } | null = null;
  outer: for (const room of rooms) {
    for (const shift of shifts) {
      const avail = await (
        await api.get(`/api/allocations/availability?roomId=${room.id}&shiftId=${shift.id}`)
      ).json();
      const free = (avail as Array<{ seatId: string; status: string }>).find((s) => s.status === 'AVAILABLE');
      if (!free) continue;
      const res = await api.post('/api/allocations', {
        memberId,
        planId: plans[0].id,
        seatId: free.seatId,
      });
      if (res.ok()) {
        allocated = { seatId: free.seatId };
        break outer;
      }
    }
  }
  expect(allocated, 'a seat was allocated').not.toBeNull();

  // 3. Record a payment for the member.
  const paymentRes = await api.post('/api/payments', {
    memberId,
    amount: 1200,
    mode: 'CASH',
    type: 'PAYMENT',
  });
  expect(paymentRes.ok(), await paymentRes.text()).toBeTruthy();
  const receipt = (await paymentRes.json()).receiptNumber as string;
  expect(receipt).toBeTruthy();

  // 4. UI assertion: the payment shows on the member's profile.
  await page.goto(`/members/${memberId}`);
  await expect(page.getByText(/1,?200/).first()).toBeVisible();

  // 5. UI assertion: the payment is in the immutable audit log.
  await page.goto('/audit');
  await expect(page.getByText(new RegExp(`Payment ${receipt}`)).first()).toBeVisible();
});
