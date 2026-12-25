// Browser plugin not available: Playwrightで、APIをモックした画面操作を検証する。
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.TEST_FRONTEND_URL || "http://127.0.0.1:5173";
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const periods = [
  { id: 1, name: "11月前半", start: "2026-11-01", end: "2026-11-15",
    business_dates: ["2026-11-01", "2026-11-02"], shift_version: 0, deadline: null },
  { id: 2, name: "11月後半", start: "2026-11-16", end: "2026-11-30",
    business_dates: ["2026-11-16", "2026-11-17"], shift_version: 0, deadline: "2026-11-10" },
];

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

async function setup(t, role, { onSave, mobile = false, users, shifts } = {}) {
  const context = await browser.newContext({ viewport: mobile
    ? { width: 320, height: 760 } : { width: 1280, height: 900 } });
  t.after(() => context.close());
  await context.addInitScript((role) => {
    // フロント表示用のダミー。実JWT認証はバックエンドの別テストで検証する。
    localStorage.setItem("token", `test.${btoa(JSON.stringify({
      sub: "staff", exp: Math.floor(Date.now() / 1000) + 3600,
    }))}.test`);
    localStorage.setItem("role", role);
  }, role);
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (!["xhr", "fetch"].includes(request.resourceType())) return route.continue();
    const url = new URL(request.url());
    const reply = (json, status = 200) => route.fulfill({ status, json });
    const period = periods.find((p) => p.id === Number(url.searchParams.get("period_id")))
      || (url.searchParams.get("latest") === "true" ? periods[1] : periods[0]);
    if (request.method() !== "GET") {
      if (onSave) return onSave(route, url);
      return reply({ message: "登録完了", version: 1 });
    }
    switch (url.pathname) {
      case "/periods": return reply(periods);
      case "/requests": return reply([{ id: 7, name: "田中" }]);
      case "/period":
        if (url.searchParams.get("period_id") === "bad") {
          return reply({ detail: [{ msg: "入力値が不正です", loc: ["query", "period_id"] }] }, 422);
        }
        return reply(period);
      case "/users": return reply(users || [{ id: "staff", name: "テストスタッフ", role: "staff" }]);
      case "/shifts": return reply(shifts || period.business_dates.map((day) => ({
        shift_date: day, members: [{ user_id: "staff", user_name: "テストスタッフ", remark: "" }],
      })));
      case "/shift/requests": return reply([]);
      case "/user/shift/requests": return reply({
        user_id: "staff", user_name: "テストスタッフ", version: 0,
        shift_dates: [{ shift_date: period.business_dates[0], remark: "" }],
      });
      default: throw new Error(`未定義のAPI: ${url.pathname}`);
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !/status of (409|422|500)|net::ERR_FAILED/.test(message.text())) {
      errors.push(message.text());
    }
  });
  t.after(() => assert.deepEqual(errors, []));
  return page;
}

test("管理者：保存中は編集不可、成功モーダルでTabが背後へ抜けない", async (t) => {
  const received = deferred();
  const release = deferred();
  const page = await setup(t, "admin", { onSave: async (route, url) => {
    assert.equal(url.searchParams.get("expected_version"), "0");
    received.resolve();
    await release.promise;
    await route.fulfill({ json: { message: "登録完了", version: 1 } });
  }});
  await page.goto(`${baseURL}/admin/shifts`);
  await page.getByRole("button", { name: "11月1日のシフトを編集" }).click();
  await page.getByPlaceholder("備考（時間帯など）").fill("編集内容");
  await page.getByRole("button", { name: "この日の編集を完了" }).click();
  await page.getByRole("button", { name: "シフトを登録", exact: true }).click();
  await received.promise;
  assert.equal(await page.getByRole("button", { name: "希望を反映" }).isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: "11月1日のシフトを編集" }).isDisabled(), true);
  release.resolve();
  await page.getByRole("dialog", { name: "処理完了" }).waitFor();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest("dialog"))), true);
  }
  await page.screenshot({ path: "/private/tmp/shift-review-modal.png", animations: "disabled" });
  await page.getByRole("button", { name: "戻る", exact: true }).click();
  await page.getByRole("link", { name: "その他" }).click();
  await page.getByRole("heading", { name: "その他", exact: true }).waitFor();
});

test("管理者：出勤回数を表示し、日付を開いた時点の多い順で並べる", async (t) => {
  const page = await setup(t, "admin", {
    mobile: true,
    users: [
      { id: "a", name: "とても長い名前のテストスタッフさん", role: "staff" },
      { id: "b", name: "佐藤", role: "staff" },
    ],
    shifts: [{ shift_date: "2026-11-01", members: [{ user_id: "b", user_name: "佐藤", remark: "" }] }],
  });
  const rows = page.locator(".member-row__toggle");
  const assertRows = async (expected) => {
    const actual = await rows.evaluateAll((elements) => elements.map((element) => [
      element.querySelector("strong").textContent,
      element.querySelector(".member-row__count").textContent,
    ]));
    assert.deepEqual(actual, expected);
  };
  const longName = "とても長い名前のテストスタッフさん";
  await page.goto(`${baseURL}/admin/shifts`);
  await page.getByRole("button", { name: "11月1日のシフトを編集" }).click();
  await assertRows([["佐藤", "1回"], [longName, "0回"]]);
  await rows.nth(1).click();
  await assertRows([["佐藤", "1回"], [longName, "1回"]]);
  await page.screenshot({ path: "/private/tmp/shift-count-mobile.png", animations: "disabled" });
  assert.equal(await page.locator(".shift-sheet__body").evaluate(
    (element) => element.scrollWidth <= element.clientWidth,
  ), true);
  await rows.nth(0).click();
  await assertRows([["佐藤", "0回"], [longName, "1回"]]);
  await page.getByRole("button", { name: "この日の編集を完了" }).click();
  await page.getByRole("button", { name: "11月2日のシフトを編集" }).click();
  await assertRows([[longName, "1回"], ["佐藤", "0回"]]);
});

test("スタッフ：競合時に編集内容を保持、期間切り替えキャンセルも保持", async (t) => {
  const page = await setup(t, "staff", { mobile: true, onSave: (route) => route.fulfill({
    status: 409, json: { detail: "他の画面で更新されています。最新のデータを読み直してください" },
  }) });
  await page.goto(`${baseURL}/staff/shift/requests`);
  const selector = page.getByRole("combobox", { name: "シフト期間を選択" });
  await page.getByRole("button", { name: /の備考を開く/ }).click();
  await page.getByPlaceholder("備考（時間帯など・任意）").fill("失いたくない内容");
  assert.equal(await selector.inputValue(), "2");
  await page.getByRole("button", { name: "希望を登録", exact: true }).click();
  await page.getByRole("button", { name: "最新のデータを読み込む" }).waitFor();
  assert.equal(await page.getByPlaceholder("備考（時間帯など・任意）").inputValue(), "失いたくない内容");
  const conflictPopup = page.getByRole("alertdialog", { name: "登録できませんでした" });
  await conflictPopup.getByRole("button", { name: "編集に戻る" }).click();
  // 閉じたあとの読み込みは、確認してから
  await page.getByRole("button", { name: "最新のデータを読み込む" }).click();
  await page.getByRole("button", { name: "編集を続ける" }).click();
  assert.equal(await page.getByPlaceholder("備考（時間帯など・任意）").inputValue(), "失いたくない内容");

  await selector.selectOption("1");
  await page.getByRole("button", { name: "編集を続ける" }).click();
  await page.getByRole("alertdialog").waitFor({ state: "hidden" });
  assert.equal(await selector.inputValue(), "2");
  assert.equal(await page.getByPlaceholder("備考（時間帯など・任意）").inputValue(), "失いたくない内容");
  await selector.selectOption("1");
  await page.getByRole("button", { name: "破棄して移動" }).click();
  await page.waitForURL("**/staff/shift/requests?period_id=1");
  await page.getByRole("button", { name: /11月1日（日）$/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.getByRole("alertdialog").count(), 0);
  await page.screenshot({ path: "/private/tmp/shift-review-mobile.png", animations: "disabled" });
});

test("スタッフ：保存中の入力を無効化し、次の保存には新バージョンを送信", async (t) => {
  const received = deferred();
  const release = deferred();
  const versions = [];
  const page = await setup(t, "staff", { onSave: async (route, url) => {
    versions.push(url.searchParams.get("expected_version"));
    if (versions.length === 1) {
      received.resolve();
      await release.promise;
    }
    await route.fulfill({ json: { message: "登録完了", version: versions.length } });
  }});
  await page.goto(`${baseURL}/staff/shift/requests`);
  await page.getByRole("button", { name: /の備考を開く/ }).click();
  const input = page.getByPlaceholder("備考（時間帯など・任意）");
  await input.fill("希望");
  await page.getByRole("button", { name: "希望を登録", exact: true }).click();
  await received.promise;
  assert.equal(await input.isDisabled(), true);
  release.resolve();
  await page.getByRole("button", { name: "戻る", exact: true }).click();
  await input.fill("次の希望");
  await page.getByRole("button", { name: "希望を登録", exact: true }).click();
  await page.getByRole("button", { name: "戻る", exact: true }).waitFor();
  assert.deepEqual(versions, ["0", "1"]);
});

test("スタッフ：閉じた備考の文字を押すと、選択を保ったまま備考欄が開く", async (t) => {
  const page = await setup(t, "staff", { mobile: true });
  await page.goto(`${baseURL}/staff/shift/requests`);
  await page.getByRole("button", { name: /の備考を開く/ }).click();
  const input = page.getByPlaceholder("備考（時間帯など・任意）");
  await input.fill("17時から");
  await page.getByRole("button", { name: /の備考を閉じる/ }).click();
  await page.getByText("17時から", { exact: true }).click();
  const day = page.getByRole("button", { name: "11月16日（月）", exact: true });
  assert.equal(await day.getAttribute("aria-pressed"), "true");
  assert.equal(await input.inputValue(), "17時から");
});

test("422の配列detailでも画面がクラッシュしない", async (t) => {
  const page = await setup(t, "staff");
  await page.goto(`${baseURL}/staff/shifts?period_id=bad`);
  await page.getByText("入力値が不正です", { exact: true }).waitFor();
  assert.equal(await page.locator("vite-error-overlay").count(), 0);
});

test("シフト詳細：TabとShift+Tabを内部で循環し、閉じると日付へ戻る", async (t) => {
  const page = await setup(t, "staff", { mobile: true });
  await page.goto(`${baseURL}/staff/shifts`);
  const trigger = page.getByRole("button", { name: "11月1日のシフト詳細を確認" });
  await trigger.click();
  await page.getByRole("dialog").waitFor();
  for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest("dialog"))), true);
  }
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await trigger.evaluate((element) => document.activeElement === element), true);
});

const focusedText = (page) => page.evaluate(() => document.activeElement.textContent);

test("管理者：保存の失敗はポップアップ、閉じると編集内容とフォーカスが戻る", async (t) => {
  const page = await setup(t, "admin", { onSave: (route) => route.abort() });
  await page.goto(`${baseURL}/admin/shifts`);
  await page.getByRole("button", { name: "11月1日のシフトを編集" }).click();
  await page.getByPlaceholder("備考（時間帯など）").fill("残る内容");
  await page.getByRole("button", { name: "この日の編集を完了" }).click();
  await page.getByRole("button", { name: "シフトを登録", exact: true }).click();
  const popup = page.getByRole("alertdialog", { name: "シフトを登録できませんでした" });
  await popup.getByText("サーバーに接続できません").waitFor();
  await popup.getByText("電波を確認して、もう一度登録してください。").waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await focusedText(page), "編集に戻る");
  await page.keyboard.press("Escape");
  await popup.waitFor({ state: "hidden" });
  assert.equal(await focusedText(page), "シフトを登録");
  await page.getByText("（残る内容）").waitFor();
});

test("管理者：409で「最新を読み込む」は重ねて確認せず読み直す", async (t) => {
  const page = await setup(t, "admin", { onSave: (route) => route.fulfill({
    status: 409, json: { detail: "他の画面で更新されています" },
  }) });
  await page.goto(`${baseURL}/admin/shifts`);
  await page.getByRole("button", { name: "シフトを登録", exact: true }).click();
  await page.getByRole("button", { name: "最新を読み込む" }).click();
  await page.getByRole("button", { name: "最新のデータを読み込む" }).waitFor({ state: "hidden" });
  assert.equal(await page.getByRole("alertdialog").count(), 0);
});

test("期間の重複：やめると入力が残り、対象が変われば再確認して上書きする", async (t) => {
  const sent = [];
  const conflict = (route, targets) => route.fulfill({ status: 409, json: { detail: {
    message: "期間が重複しています", periods: targets,
  } } });
  const page = await setup(t, "admin", { onSave: (route) => {
    const ids = route.request().postDataJSON().overwrite_period_ids;
    sent.push(ids);
    if (!ids) return conflict(route, [periods[0]]);
    if (ids.length === 1) return conflict(route, periods);
    return route.fulfill({ status: 500, json: { detail: "営業日の登録に失敗しました" } });
  } });
  await page.goto(`${baseURL}/admin/period`);
  await page.getByLabel("開始日").fill("2026-11-01");
  await page.getByLabel("終了日").fill("2026-11-30");
  await page.getByLabel("締切日（任意）").fill("2026-10-20");
  const save = page.getByRole("button", { name: "この期間で保存" });
  await save.click();
  const confirm = page.getByRole("alertdialog", { name: "上書きしますか？" });
  await confirm.getByText("2026年11月1日 〜 11月15日").waitFor();
  assert.equal(await focusedText(page), "やめる");
  await page.keyboard.press("Escape");
  await confirm.waitFor({ state: "hidden" });
  assert.equal(await page.getByLabel("終了日").inputValue(), "2026-11-30");
  assert.equal(await page.getByLabel("締切日（任意）").inputValue(), "2026-10-20");
  await save.click();
  await confirm.getByRole("button", { name: "上書きする" }).click();
  await confirm.getByText("11月後半").waitFor();
  await confirm.getByRole("button", { name: "上書きする" }).click();
  const failure = page.getByRole("alertdialog", { name: "シフト期間を保存できませんでした" });
  await failure.getByText("営業日の登録に失敗しました").waitFor();
  await failure.getByRole("button", { name: "入力に戻る" }).click();
  assert.equal(await page.getByLabel("締切日（任意）").inputValue(), "2026-10-20");
  assert.deepEqual(sent, [undefined, undefined, [1], [1, 2]]);
});

test("管理者：削除と却下は確認してから送り、失敗はポップアップ", async (t) => {
  const sent = [];
  const release = deferred();
  const page = await setup(t, "admin", { onSave: async (route, url) => {
    sent.push(`${route.request().method()} ${url.pathname}`);
    if (sent.length === 1) await release.promise;
    return route.fulfill({ status: 500, json: { detail: "失敗" } });
  } });
  await page.goto(`${baseURL}/admin/users`);
  await page.getByRole("button", { name: "削除" }).click();
  await page.getByRole("button", { name: "キャンセル" }).click();
  assert.deepEqual(sent, []);
  await page.getByRole("button", { name: "削除" }).click();
  await page.getByRole("button", { name: "削除する" }).click();
  assert.equal(await page.getByRole("button", { name: "削除", exact: true }).isDisabled(), true);
  release.resolve();
  await page.getByRole("alertdialog", { name: "テストスタッフさんを削除できませんでした" })
    .getByRole("button", { name: "戻る" }).click();
  assert.equal(await focusedText(page), "削除");

  await page.goto(`${baseURL}/admin/user-requests`);
  await page.getByRole("button", { name: "却下" }).click();
  await page.getByRole("button", { name: "キャンセル" }).click();
  assert.equal(sent.length, 1);
  await page.getByRole("button", { name: "却下" }).click();
  await page.getByRole("button", { name: "却下する" }).click();
  await page.getByRole("alertdialog", { name: "田中さんの申請を却下できませんでした" })
    .getByRole("button", { name: "戻る" }).click();
  assert.equal(await focusedText(page), "却下");
  await page.getByRole("button", { name: "承認" }).click();
  await page.getByRole("alertdialog", { name: "田中さんの申請を承認できませんでした" })
    .getByRole("button", { name: "戻る" }).click();
  assert.equal(await focusedText(page), "承認");
  assert.deepEqual(sent, ["DELETE /user/staff", "PUT /reject/request/7", "POST /approve/request/7"]);
});

test("ログアウト：管理者もスタッフも、キャンセルで留まり承認でログイン画面へ", async (t) => {
  for (const role of ["admin", "staff"]) {
    const page = await setup(t, role);
    await page.goto(`${baseURL}/${role}/others`);
    const trigger = page.getByRole("button", { name: /ログアウト/ });
    await trigger.click();
    await page.getByRole("button", { name: "キャンセル" }).click();
    await page.getByRole("alertdialog").waitFor({ state: "hidden" });
    await trigger.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "ログアウト" }).click();
    await page.waitForURL("**/login");
  }
});

test("離脱確認中に保存が成功したら確認を閉じて留まり、失敗なら順に閉じられる", async (t) => {
  let release = deferred();
  let fail = true;
  const page = await setup(t, "staff", { onSave: async (route) => {
    await release.promise;
    await route.fulfill(fail
      ? { status: 500, json: { detail: "失敗" } }
      : { json: { message: "登録完了", version: 1 } });
  } });
  await page.goto(`${baseURL}/staff/shift/requests`);
  await page.getByRole("button", { name: /の備考を開く/ }).click();
  await page.getByPlaceholder("備考（時間帯など・任意）").fill("希望");
  const leave = page.getByRole("alertdialog", { name: "画面を切り替えますか？" });
  const saveAndLeave = async () => {
    await page.getByRole("button", { name: "希望を登録", exact: true }).click();
    await page.getByRole("link", { name: "その他" }).click();
    await leave.waitFor();
    release.resolve();
  };

  await saveAndLeave();
  const failure = page.getByRole("alertdialog", { name: "シフト希望を登録できませんでした" });
  await failure.waitFor();
  // Escでは上のエラーだけが閉じ、離脱確認を続けて操作できる
  await page.keyboard.press("Escape");
  await failure.waitFor({ state: "hidden" });
  assert.equal(await leave.isVisible(), true);
  await page.keyboard.press("Escape");
  await leave.waitFor({ state: "hidden" });

  fail = false;
  release = deferred();
  await saveAndLeave();
  await page.getByRole("dialog", { name: "処理完了" }).waitFor();
  assert.equal(await page.getByRole("alertdialog").count(), 0);
  assert.match(page.url(), /shift\/requests/);
});

test("保存中に別の期間へ移ったら、前の期間の結果を反映しない", async (t) => {
  const cases = [
    { role: "staff", path: "/staff/shift/requests", saveName: "希望を登録" },
    { role: "admin", path: "/admin/shifts", saveName: "シフトを登録" },
  ].flatMap((item) => [{ ...item, fail: false }, { ...item, fail: true }]);

  for (const { role, path, saveName, fail } of cases) {
    const oldSave = deferred();
    const newSave = deferred();
    const saves = [];
    const page = await setup(t, role, { onSave: async (route, url) => {
      const { period_id: id, expected_version: version } = Object.fromEntries(url.searchParams);
      const count = saves.push(`${id}:${version}`);
      if (count === 1) await oldSave.promise;
      if (count === 2) await newSave.promise;
      await route.fulfill(fail && count === 1
        ? { status: 500, json: { detail: "失敗" } }
        : { json: { message: "登録完了", version: count + 4 } });
    } });
    const save = page.getByRole("button", { name: saveName, exact: true });
    const isSaving = () => page.locator("fieldset.edit-controls").evaluate((item) => item.disabled);

    await page.goto(`${baseURL}${path}?period_id=1`);
    await page.getByRole("combobox", { name: "シフト期間を選択" }).selectOption("2");
    if (role === "staff") {
      await page.getByRole("button", { name: /11月17日（火）$/ }).click();
    } else {
      await page.getByRole("button", { name: "11月16日のシフトを編集" }).click();
      await page.getByPlaceholder("備考（時間帯など）").fill("編集内容");
      await page.getByRole("button", { name: "この日の編集を完了" }).click();
    }
    await save.click();
    await page.goBack();
    await page.getByRole("button", { name: "破棄して移動" }).click();
    await page.getByRole("button", { name: /11月1日/ }).first().waitFor();

    // 移動先の保存中に、前の期間の結果が届く
    const secondRequest = page.waitForRequest((request) => request.method() === "PUT");
    await save.click();
    await secondRequest;
    const oldResponse = page.waitForResponse((response) => response.request().method() === "PUT");
    oldSave.resolve();
    await (await oldResponse).finished();
    await page.waitForTimeout(100);
    assert.equal(await page.locator("dialog[open]").count(), 0);
    assert.equal(await isSaving(), true);

    newSave.resolve();
    await page.getByRole("dialog", { name: "処理完了" }).getByRole("button", { name: "戻る" }).click();
    await save.click();
    await page.getByRole("dialog", { name: "処理完了" }).waitFor();
    assert.deepEqual(saves, ["2:0", "1:0", "1:6"]);
  }
});

test("締切日：入力した日か空ならnullを送り、開始日より後なら送らない", async (t) => {
  const sent = [];
  const page = await setup(t, "admin", { onSave: (route) => {
    sent.push(route.request().postDataJSON().deadline);
    return route.fulfill({ json: { message: "登録完了" } });
  } });
  await page.goto(`${baseURL}/admin/period`);
  await page.getByLabel("開始日").fill("2026-11-01");
  await page.getByLabel("終了日").fill("2026-11-30");
  const deadline = page.getByLabel("締切日（任意）");
  const save = page.getByRole("button", { name: "この期間で保存" });
  await deadline.fill("2026-11-02");
  const error = page.getByText("締切日は開始日以前の日付を設定してください。");
  await page.setViewportSize({ width: 390, height: 760 });
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    assert.ok(await page.evaluate(() => scrollY) > 0);
    await save.click();
    await error.waitFor();
    const { y } = await error.boundingBox();
    assert.ok(y >= 0 && y < 760);
  }
  assert.deepEqual(sent, []);
  for (const value of ["2026-11-01", ""]) {
    await deadline.fill(value);
    await save.click();
    await page.getByRole("dialog", { name: "処理完了" }).getByRole("button", { name: "戻る" }).click();
  }
  assert.deepEqual(sent, ["2026-11-01", null]);
});

test("締切日：スタッフの希望提出に表示し、未設定の期間では出さない", async (t) => {
  const page = await setup(t, "staff", { mobile: true });
  await page.goto(`${baseURL}/staff/shift/requests`);
  await page.getByText("締切：11月10日（火）", { exact: true }).waitFor();
  await page.getByRole("combobox", { name: "シフト期間を選択" }).selectOption("1");
  await page.getByRole("button", { name: /11月1日（日）$/ }).waitFor();
  assert.equal(await page.getByText(/締切：/).count(), 0);
  await page.getByRole("combobox", { name: "シフト期間を選択" }).selectOption("2");
  await page.getByText("締切：11月10日（火）", { exact: true }).waitFor();
});

test("共有：期間とシフトの登録後だけ、案内文とURLを共有メニューかコピーで渡す", async (t) => {
  const page = await setup(t, "admin");
  await page.addInitScript(() => {
    window.shared = [];
    navigator.share = async ({ text }) => {
      window.shared.push(text);
      if (window.cancelShare) throw new DOMException("", "AbortError");
    };
    navigator.clipboard.writeText = async (text) => { window.copied = text; };
  });
  const popup = page.getByRole("dialog", { name: "処理完了" });
  const share = popup.getByRole("button", { name: "共有する" });
  const close = popup.getByRole("button", { name: "戻る" });
  const lastShared = () => page.evaluate(() => window.shared.at(-1));
  const link = `${new URL(baseURL).origin}/staff/shifts`;

  await page.goto(`${baseURL}/admin/period`);
  await page.getByLabel("開始日").fill("2026-12-16");
  await page.getByLabel("終了日").fill("2026-12-31");
  const save = page.getByRole("button", { name: "この期間で保存" });
  await save.click();
  await share.click();
  assert.equal(await lastShared(), `12月16日〜12月31日のシフトをお願いします🙇‍♀️\n${link}`);
  await close.click();

  await page.getByLabel("期間名").fill("12月後半");
  await page.getByLabel("締切日（任意）").fill("2026-12-10");
  await save.click();
  await page.evaluate(() => { window.cancelShare = true; });
  await share.click();
  const text = `12月後半のシフトを12月10日（木）までにお願いします🙇‍♀️\n${link}`;
  assert.equal(await lastShared(), text);
  // 共有をやめてもポップアップは残り、コピーもしない
  assert.equal(await page.evaluate(() => window.copied), undefined);
  await page.evaluate(() => { navigator.share = undefined; });
  await share.click();
  await popup.getByText("案内文をコピーしました").waitFor();
  assert.equal(await page.evaluate(() => window.copied), text);

  await page.goto(`${baseURL}/admin/shifts`);
  await page.getByRole("button", { name: "希望を反映" }).click();
  await close.waitFor();
  assert.equal(await share.count(), 0);
  await close.click();
  await page.getByRole("button", { name: "シフトを登録", exact: true }).click();
  await share.click();
  assert.equal(await lastShared(), `11月前半のシフト確認お願いします！\n${link}`);
});
