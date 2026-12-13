const { test, expect } = require('@playwright/test');

test('writing workspace, shortcuts, synced scrolling and media library', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name.includes('mobile');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/wp-login.php');
  await page.fill('#user_login', mobile ? 'markdown-mobile' : 'markdown-desktop');
  await page.fill('#user_pass', 'password');
  await Promise.all([page.waitForURL(/wp-admin/), page.click('#wp-submit')]);
  await page.goto('/wp-admin/post-new.php');
  const cm = page.locator('.CodeMirror');
  const preview = page.frameLocator('.quietype-markdown-editor__preview');
  const dialog = page.locator('.md-prompt');
  const source = '## C#\n\n内容\n\n```bash\n# 不是标题\n```\n\n' +
    '普通公式 $x+1$ 和长公式 $\\frac{' + 'abcdefgh'.repeat(24) + '}{3}$\n\n' +
    '长文阅读与定位。\n\n'.repeat(52) + '### 结语\n';
  await cm.evaluate((el, text) => {
    el.CodeMirror.setValue(text);
    el.CodeMirror.setSelection({ line: 2, ch: 0 }, { line: 2, ch: 2 });
    el.CodeMirror.focus();
  }, source);
  await page.keyboard.press('Control+b');
  await expect(page.locator('#content')).toHaveValue(/\*\*内容\*\*/);
  await page.click('[data-md-fullscreen]');
  await page.click('[data-md-outline]');
  const outline = page.locator('#quietype-md-outline button');
  await expect(outline).toHaveText(['C#', '结语']);
  await page.click('[data-md-outline]');
  await page.click('[data-md-view="split"]');
  const divider = page.locator('.md-divider');
  if (mobile) await expect(divider).toBeHidden();
  else {
    await divider.press('ArrowRight');
    await expect(divider).toHaveAttribute('aria-valuenow', '55');
    await divider.dblclick();
    await expect(divider).toHaveAttribute('aria-valuenow', '50');
  }
  await expect(preview.locator('.math-scroll')).toHaveCount(1);
  expect(await preview.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await cm.evaluate(el => el.CodeMirror.scrollTo(null, 100000));
  await expect.poll(() => preview.locator('main').evaluate(el => el.ownerDocument.defaultView.scrollY)).toBeGreaterThan(300);
  await page.click('[data-md-view="write"]');
  await cm.evaluate(async el => {
    const blob = await new Promise(resolve => document.createElement('canvas').toBlob(resolve));
    const data = new DataTransfer();
    data.items.add(new File([blob], 'workspace.png', { type: 'image/png' }));
    el.CodeMirror.getInputField().dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(dialog.getByLabel('图片地址')).toHaveValue(/\/uploads\/.*workspace.*\.png$/);
  await dialog.getByLabel('替代文字').fill('界面截图');
  await dialog.getByLabel('题注').fill('图 1：编辑器');
  await dialog.getByRole('button', { name: '插入', exact: true }).click();
  await expect(page.locator('#content')).toHaveValue(/!\[界面截图\]\(.+\.png\)\n\[!CAPTION\] 图 1：编辑器/);
  await page.click('[data-md-command="video"]');
  await dialog.locator('[data-library="poster"]').click();
  await page.locator('.media-modal-close').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('.is-fullscreen.quietype-markdown-editor')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.quietype-markdown-editor.is-fullscreen')).toHaveCount(0);
  await page.fill('#title', 'Workspace autosave');
  await cm.evaluate(el => el.CodeMirror.focus());
  await page.keyboard.press('Control+s');
  await expect(page.locator('[data-md-save]')).toHaveText('已自动保存', { timeout: 12000 });
  expect(errors).toEqual([]);
});
