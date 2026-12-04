import { test, expect, type Page } from '@playwright/test';

async function enterSite(page: Page) {
  await page.goto('/night?view=site');
  await page.getByLabel('아이디').fill('handoff-viewer');
  await page.getByLabel('비밀번호').fill('parking1234!');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.locator('#sceneVideo')).toBeVisible();
}

test('두 관제 화면의 동시 시작과 중간 합류는 같은 재생 시각과 사건을 공유한다', async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.VIDEO_BOARD_E2E !== '1', '로컬 촬영 영상과 가상 보드가 필요합니다.');
  const context = await browser.newContext({ baseURL });
  try {
    const other = await context.newPage();
    await Promise.all([enterSite(page), enterSite(other)]);
    const list = '/api/events?zone_id=zone-01&limit=20';
    const before = (await (await page.request.get(list)).json()).items.map(
      (e: { event_id: string }) => e.event_id,
    );
    await Promise.all(
      [page, other].map((p) => p.getByRole('button', { name: /공유 시연 시작|다시 시연/ }).click()),
    );
    const link = (p: Page) => p.getByRole('link', { name: /저장된 사건 보기/ });
    await expect(page.locator('.board-log li').first()).toContainText('00:09', { timeout: 16000 });
    const href = await link(page).getAttribute('href');
    await expect(link(other)).toHaveAttribute('href', href!);
    await expect(page.locator('.board-state')).toContainText('정차 확인');
    await other.reload();
    await expect(link(other)).toHaveAttribute('href', href!);
    const positions = await Promise.all(
      [page, other].map((p) =>
        p.locator('#sceneVideo').evaluate((v: HTMLVideoElement) => v.currentTime),
      ),
    );
    expect(Math.min(...positions)).toBeGreaterThan(9);
    expect(Math.abs(positions[0] - positions[1])).toBeLessThan(1);
    await Promise.all(
      [page, other].map((p) =>
        expect(p.locator('.board-state')).toContainText('사건 종료', { timeout: 35000 }),
      ),
    );
    const id = href!.split('/').pop();
    const after = (await (await page.request.get(list)).json()).items.map(
      (e: { event_id: string }) => e.event_id,
    );
    expect(after.filter((item: string) => !before.includes(item))).toEqual([id]);
    await link(page).click();
    await expect(page.getByText(id!, { exact: true })).toBeVisible();
    const detail = await (await page.request.get('/api/events/' + id)).json();
    expect(detail.messages.map((m: { event_type: string }) => m.event_type)).toEqual([
      'EVENT_STARTED',
      'STOP_CONFIRMED',
      'EVENT_CLOSED_EXIT',
    ]);
    console.log('Shared event', id, 'playback positions', positions);
  } finally {
    await context.close();
  }
});
