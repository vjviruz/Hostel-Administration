import { describe, it, expect } from "vitest";
import { generatePassword } from "@/utils/helpers";

describe("generatePassword", () => {
    it("should generate a password of length 13 (Hostel@ + 6 chars)", () => {
        const password = generatePassword();
        expect(password.length).toBe(13);
    });

    it("should start with 'Hostel@'", () => {
        const password = generatePassword();
        expect(password.startsWith("Hostel@")).toBe(true);
    });

    it("should generate different passwords on subsequent calls", () => {
        const pwd1 = generatePassword();
        const pwd2 = generatePassword();
        expect(pwd1).not.toBe(pwd2);
    });
});
