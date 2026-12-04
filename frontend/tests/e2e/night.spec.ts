import { expect, test } from '@playwright/test';

test('night console: map, local video, demo history and authenticated zone on mobile', async ({
  page,
  browser,
}, info) => {
  const violations: string[] = [];
  await page.exposeFunction('recordPolicyViolation', (directive: string) =>
    violations.push(directive),
  );
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      (
        window as unknown as { recordPolicyViolation: (value: string) => void }
      ).recordPolicyViolation(e.effectiveDirective),
    ),
  );
  // Keep this test independent of the public tile server. CSP still applies to image requests.
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aHh8AAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const entry = await page.goto('/');
  expect(entry?.headers()['content-security-policy']).toContain("media-src 'self' blob:");
  await page.getByLabel('아이디').fill('handoff-viewer');
  await page.getByLabel('비밀번호').fill('parking1234!');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('heading', { name: '자치구 관리 현황' })).toBeVisible();
  await expect(page.getByRole('region', { name: '서버 관측' })).toContainText('최근 조회');
  expect(await page.locator('#district-select option').count()).toBe(26);
  await page.getByLabel('자치구', { exact: true }).selectOption('광진구');
  await page.getByRole('button', { name: /세종대 앞.*현장 보기/ }).click();
  await expect(page.getByRole('heading', { name: '세종대 앞 · 현장 관제' })).toBeVisible();
  await page.getByText('영상 연결', { exact: true }).click();
  if (await page.getByLabel('영상 방식').locator('option[value="field"]').count()) {
    const field = page.getByLabel('야간 골목 차량 진입·정차·이탈 녹화 영상');
    await expect(field).toBeVisible();
    await field.evaluate((v: HTMLVideoElement) => v.play());
    await expect
      .poll(() => field.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0);
  }
  // Record a synthetic clip locally, without storing camera footage in the repository.
  const recording = await browser.newContext({
    recordVideo: { dir: info.outputDir, size: { width: 160, height: 120 } },
  });
  const canvas = await recording.newPage();
  await canvas.setContent('<body style="background:teal">test clip</body>');
  await canvas.waitForTimeout(1000);
  const video = canvas.video()!;
  await recording.close();
  const file = await video.path();
  await page.getByLabel('영상 방식').selectOption('clips');
  await page.getByLabel('영상 파일', { exact: true }).setInputFiles(file);
  const player = page.locator('#sceneVideo');
  await expect
    .poll(() => player.evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThan(1);
  expect(await player.getAttribute('src')).toMatch(/^blob:/);
  await player.evaluate((v: HTMLVideoElement) => v.play());
  await page.getByLabel('영상 방식').selectOption('take');
  await page.getByLabel('원테이크 파일').setInputFiles(file);
  const bounds = page.getByRole('group', { name: '음성 이동·위험 안내 중' });
  await bounds.getByLabel('시작(초)').fill('0.1');
  await bounds.getByLabel('끝(초)').fill('0.4');
  await expect.poll(() => player.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(0.1);
  await player.evaluate((v: HTMLVideoElement) => v.play());
  await expect
    .poll(() =>
      player.evaluate((v: HTMLVideoElement) => v.paused && Math.abs(v.currentTime - 0.4) < 0.02),
    )
    .toBe(true);
  await page.getByRole('button', { name: /차량 이탈 확인/ }).click();
  await expect(page.getByAltText('세종대 앞 현장 예시 사진')).toBeVisible();
  await page.getByRole('button', { name: '시연 사건 이력', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: '차량 이탈 확인' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV 내보내기' }).click();
  expect((await download).suggestedFilename()).toBe('night-parking-demo.csv');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('link', { name: '구역 현황', exact: true }).click();
  await expect(page.getByRole('heading', { name: '구역 현황', exact: true })).toBeVisible();
  expect(violations).toEqual([]);
});
