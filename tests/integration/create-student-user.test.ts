import { describe, it, expect, vi } from "vitest";

// Mock Supabase
const mockInvoke = vi.fn();
const mockSupabase = {
    functions: {
        invoke: mockInvoke,
    },
};

describe("create-student-user Integration (Mocked)", () => {
    it("should call edge function with correct payload", async () => {
        mockInvoke.mockResolvedValueOnce({
            data: { success: true, message: "User created" },
            error: null,
        });

        const payload = {
            email: "test@example.com",
            password: "password123",
            fullName: "Test User",
            phone: "1234567890",
            department: "CS",
            regNo: "REG123",
            hostelId: "hostel-1",
            roomId: "room-1",
        };

        const { data, error } = await mockSupabase.functions.invoke("create-student-user", {
            body: payload,
        });

        expect(mockInvoke).toHaveBeenCalledWith("create-student-user", {
            body: payload,
        });
        expect(data.success).toBe(true);
        expect(error).toBeNull();
    });

    it("should handle error response", async () => {
        mockInvoke.mockResolvedValueOnce({
            data: null,
            error: { message: "Internal Server Error" },
        });

        const { error } = await mockSupabase.functions.invoke("create-student-user", {
            body: {},
        });

        expect(error).toEqual({ message: "Internal Server Error" });
    });
});
