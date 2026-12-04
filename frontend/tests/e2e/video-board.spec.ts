import { test, expect } from '@playwright/test';

test('재생 시각에 따라 하나의 사건을 저장하고 종료한다', async ({ page }, info) => {
  test.skip(process.env.VIDEO_BOARD_E2E !== '1', '촬영 영상과 MQTT 가상 보드가 필요한 통합 검사');
  await page.goto('/');
  await page.getByLabel('아이디').fill('handoff-viewer');
  await page.getByLabel('비밀번호').fill('parking1234!');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.getByRole('button', { name: '현장 관제', exact: true }).click();
  const video = page.locator('#sceneVideo');
  const panel = page.getByRole('region', { name: '가상 보드 사건' });
  const cues: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/video-board/')) cues.push(r.url().split('/').pop()!);
  });
  await video.evaluate((v: HTMLVideoElement) => {
    v.currentTime = 8;
  });
  await page.waitForTimeout(1300);
  expect(cues).toEqual([]);
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await expect(panel).toContainText('차량 관측 중');
  const href = await panel.getByRole('link').getAttribute('href');
  const id = href!.split('/').pop()!;
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') });
  await expect(panel.locator('li')).toHaveCount(1);
  await shot('09-observing');
  await expect(panel).toContainText('정차 확인');
  await expect(panel.getByRole('link')).toHaveAttribute('href', href!);
  await expect(panel.locator('li')).toHaveCount(2);
  await shot('10-stopped');
  await expect(panel).toContainText('차량 이탈 · 사건 종료', { timeout: 35000 });
  await expect(panel.getByRole('link')).toHaveAttribute('href', href!);
  await expect(panel.locator('time')).toHaveText(['00:09', '00:10', '00:38']);
  await shot('38-closed');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile');
  await panel.getByRole('link').click();
  await expect(page.getByRole('heading', { name: '사건 상세', exact: true })).toBeVisible();
  await expect(page.getByText(id, { exact: true })).toBeVisible();
  const reports = page.locator('li').filter({ has: page.locator('details') });
  await expect(reports).toHaveCount(3);
  await reports.first().locator('summary').click();
  await expect(reports.first().locator('pre')).toContainText('EVENT_CLOSED_EXIT');
  await page.getByRole('link', { name: /사건 목록/ }).click();
  await expect(page.getByRole('link', { name: id + ' 사건 상세 보기', exact: true })).toBeVisible();
  const detail = await (await page.request.get('/api/events/' + id)).json();
  expect(detail.messages.map((m: { event_type: string }) => m.event_type)).toEqual([
    'EVENT_STARTED',
    'STOP_CONFIRMED',
    'EVENT_CLOSED_EXIT',
  ]);
  expect(cues).toEqual(['9', '10', '38']);
  console.log(id, detail.event.state, cues);
});
