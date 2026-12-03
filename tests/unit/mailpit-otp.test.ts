import { describe, expect, it } from "vitest";
import { extractOtp } from "@tests/e2e/helpers/mailpit";

describe("extractOtp", () => {
    it("finds the 6-digit code in an email body", () => {
        expect(
            extractOtp(
                "Your sign-in code is 123456. It expires in 10 minutes.",
            ),
        ).toBe("123456");
    });

    it("ignores longer digit runs", () => {
        expect(extractOtp("Ref 20261203 - code: 004211")).toBe("004211");
    });

    it("ignores digits inside a link token", () => {
        expect(() =>
            extractOtp(
                "Sign in ( http://127.0.0.1:54321/auth/v1/verify?token=fa877242a953de460&type=magiclink )",
            ),
        ).toThrow();
    });

    it("throws when there is no code", () => {
        expect(() => extractOtp("No code here")).toThrow();
    });
});
