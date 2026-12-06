import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { fakeFunds } from "../../fake-data/fixtures/giving";
import { funds } from "../../src/content/giving";
import { parseVietQr } from "../../src/lib/vietqr";

// 002 T006: the giving page (US4). The page is static, so its funds are fixed at build time:
// a build with E2E_FAKE_FUNDS=1 (CI) shows the fake funds, a normal build the real list
// (empty until the church's accounts are confirmed). Plan S2.
const withFakeFunds = process.env.E2E_FAKE_FUNDS === "1";

function decodeDataUrl(dataUrl: string): string {
    const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
    const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    if (!code) throw new Error("QR code not readable");
    return code.data;
}

test("give page: title, scam warning, both languages", async ({ page }) => {
    await page.goto("/give");
    await expect(page).toHaveTitle("Give | Vision English Church");
    await expect(
        page.getByRole("complementary", { name: "Beware of scams" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Tiếng Việt" }).click();
    await expect(page).toHaveURL(/\/vi\/give$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page).toHaveTitle("Dâng hiến | Vision English Church");
    await expect(
        page.getByRole("complementary", { name: "Cảnh giác lừa đảo" }),
    ).toBeVisible();
});

test("give page without funds says details are coming, no account", async ({
    page,
}) => {
    test.skip(withFakeFunds, "this build shows the fake funds");
    test.skip(funds.length > 0, "the church has real funds");
    await page.goto("/give");
    const main = page.getByRole("main");
    await expect(main).toContainText("Giving details are coming soon.");
    await expect(main.locator("[data-fund]")).toHaveCount(0);
    await expect(main.getByRole("img")).toHaveCount(0);
    await page.goto("/vi/give");
    await expect(page.getByRole("main")).toContainText(
        "Thông tin dâng hiến sẽ sớm được cập nhật.",
    );
});

test.describe("with the fake funds", () => {
    test.skip(!withFakeFunds, "needs a build with E2E_FAKE_FUNDS=1");

    test("each card has every detail, and its QR code matches them", async ({
        page,
    }) => {
        await page.goto("/give");
        const cards = page.locator("[data-fund]");
        await expect(cards).toHaveCount(fakeFunds.length);
        for (const fund of fakeFunds) {
            const card = page.locator(`[data-fund="${fund.id}"]`);
            for (const [field, value] of [
                ["bank", fund.bankName],
                ["account", fund.accountNumber],
                ["holder", fund.accountHolder],
                ["note", fund.transferNote],
            ]) {
                await expect(
                    card.locator(`[data-field="${field}"] dd`),
                ).toContainText(value);
            }
            const img = card.getByRole("img");
            await expect(img).toHaveAttribute("alt", /^VietQR code for /);
            const src = (await img.getAttribute("src"))!;
            const qr = parseVietQr(decodeDataUrl(src));
            expect(qr).toMatchObject({
                bin: fund.bankBin,
                accountNumber: fund.accountNumber,
                note: fund.transferNote,
            });
            await expect(
                card.getByRole("link", { name: "Download QR image" }),
            ).toHaveAttribute("download", `vietqr-${fund.id}.png`);
        }
    });

    test("copy buttons copy the value and say so", async ({
        page,
        context,
    }) => {
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
        await page.goto("/vi/give");
        const fund = fakeFunds[0];
        const row = page
            .locator(`[data-fund="${fund.id}"]`)
            .locator('[data-field="account"]');
        await row
            .getByRole("button", { name: "Sao chép Số tài khoản" })
            .click();
        await expect(row.locator("[aria-live]")).toHaveText("Đã sao chép");
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
            fund.accountNumber,
        );
    });
});
