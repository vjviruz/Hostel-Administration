import { describe, it, expect } from 'vitest';
import { hostelSchema, studentApplicantSchema } from '@/lib/validations';

describe('Stress Test: Validation Schemas', () => {
    it('should handle 10,000 hostel validations under 1 second', () => {
        const validHostel = {
            name: 'Stress Test Hostel',
            address: '123 Stress Road',
            capacity: 500,
        };

        const start = performance.now();
        for (let i = 0; i < 10000; i++) {
            const result = hostelSchema.safeParse(validHostel);
            expect(result.success).toBe(true);
        }
        const end = performance.now();
        const duration = end - start;

        console.log(`10,000 validations took ${duration.toFixed(2)}ms`);
        expect(duration).toBeLessThan(1000); // Expecting it to be fast
    });

    it('should handle 10,000 complex student validations under 2 seconds', () => {
        const validApplicant = {
            reg_no: 'REG999',
            full_name: 'Stress Test Student',
            email: 'stress@example.com',
            phone: '1234567890',
            department: 'Computer Science',
            year: 3,
        };

        const start = performance.now();
        for (let i = 0; i < 10000; i++) {
            const result = studentApplicantSchema.safeParse(validApplicant);
            expect(result.success).toBe(true);
        }
        const end = performance.now();
        const duration = end - start;

        console.log(`10,000 complex validations took ${duration.toFixed(2)}ms`);
        expect(duration).toBeLessThan(2000);
    });
});
