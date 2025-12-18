import { describe, it, expect } from 'vitest';
import {
  hostelSchema,
  roomSchema,
  studentApplicantSchema,
  wardenSchema,
  leaveRequestSchema,
  visitorSchema,
  feeSchema,
  announcementSchema,
  loginSchema,
  signupSchema,
} from '@/lib/validations';

describe('Hostel Validation', () => {
  it('should validate a valid hostel', () => {
    const validHostel = {
      name: 'Boys Hostel A',
      address: '123 Campus Road',
      capacity: 100,
    };
    const result = hostelSchema.safeParse(validHostel);
    expect(result.success).toBe(true);
  });

  it('should reject empty hostel name', () => {
    const invalidHostel = {
      name: '',
      address: '123 Campus Road',
      capacity: 100,
    };
    const result = hostelSchema.safeParse(invalidHostel);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('Hostel name is required');
    }
  });

  it('should reject negative capacity', () => {
    const invalidHostel = {
      name: 'Test Hostel',
      address: null,
      capacity: -5,
    };
    const result = hostelSchema.safeParse(invalidHostel);
    expect(result.success).toBe(false);
  });

  it('should allow null address', () => {
    const validHostel = {
      name: 'Test Hostel',
      address: null,
      capacity: 50,
    };
    const result = hostelSchema.safeParse(validHostel);
    expect(result.success).toBe(true);
  });
});

describe('Room Validation', () => {
  it('should validate a valid room', () => {
    const validRoom = {
      room_number: '101',
      floor: 1,
      capacity: 2,
      hostel_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = roomSchema.safeParse(validRoom);
    expect(result.success).toBe(true);
  });

  it('should reject empty room number', () => {
    const invalidRoom = {
      room_number: '',
      floor: 1,
      capacity: 2,
      hostel_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = roomSchema.safeParse(invalidRoom);
    expect(result.success).toBe(false);
  });

  it('should reject capacity less than 1', () => {
    const invalidRoom = {
      room_number: '101',
      floor: 1,
      capacity: 0,
      hostel_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = roomSchema.safeParse(invalidRoom);
    expect(result.success).toBe(false);
  });

  it('should reject invalid hostel_id', () => {
    const invalidRoom = {
      room_number: '101',
      floor: 1,
      capacity: 2,
      hostel_id: 'invalid-uuid',
    };
    const result = roomSchema.safeParse(invalidRoom);
    expect(result.success).toBe(false);
  });
});

describe('Student Applicant Validation', () => {
  it('should validate a valid student applicant', () => {
    const validApplicant = {
      reg_no: 'REG001',
      full_name: 'John Doe',
      email: 'john@example.com',
      phone: '1234567890',
      department: 'Computer Science',
      year: 2,
    };
    const result = studentApplicantSchema.safeParse(validApplicant);
    expect(result.success).toBe(true);
  });

  it('should reject invalid email', () => {
    const invalidApplicant = {
      reg_no: 'REG001',
      full_name: 'John Doe',
      email: 'invalid-email',
      phone: '1234567890',
      department: 'Computer Science',
      year: 2,
    };
    const result = studentApplicantSchema.safeParse(invalidApplicant);
    expect(result.success).toBe(false);
  });

  it('should reject year greater than 6', () => {
    const invalidApplicant = {
      reg_no: 'REG001',
      full_name: 'John Doe',
      email: 'john@example.com',
      phone: '1234567890',
      department: 'Computer Science',
      year: 7,
    };
    const result = studentApplicantSchema.safeParse(invalidApplicant);
    expect(result.success).toBe(false);
  });
});

describe('Warden Validation', () => {
  it('should validate a valid warden', () => {
    const validWarden = {
      full_name: 'Jane Smith',
      email: 'jane@example.com',
      phone: '9876543210',
      address: '456 Faculty Lane',
      hostel_id: '550e8400-e29b-41d4-a716-446655440000',
      password: 'securepassword123',
    };
    const result = wardenSchema.safeParse(validWarden);
    expect(result.success).toBe(true);
  });

  it('should reject password shorter than 6 characters', () => {
    const invalidWarden = {
      full_name: 'Jane Smith',
      email: 'jane@example.com',
      phone: '9876543210',
      address: null,
      hostel_id: '550e8400-e29b-41d4-a716-446655440000',
      password: '12345',
    };
    const result = wardenSchema.safeParse(invalidWarden);
    expect(result.success).toBe(false);
  });
});

describe('Leave Request Validation', () => {
  it('should validate a valid leave request', () => {
    const validLeave = {
      from_date: '2024-01-15',
      to_date: '2024-01-20',
      reason: 'Family function',
    };
    const result = leaveRequestSchema.safeParse(validLeave);
    expect(result.success).toBe(true);
  });

  it('should reject when end date is before start date', () => {
    const invalidLeave = {
      from_date: '2024-01-20',
      to_date: '2024-01-15',
      reason: 'Family function',
    };
    const result = leaveRequestSchema.safeParse(invalidLeave);
    expect(result.success).toBe(false);
  });

  it('should reject empty reason', () => {
    const invalidLeave = {
      from_date: '2024-01-15',
      to_date: '2024-01-20',
      reason: '',
    };
    const result = leaveRequestSchema.safeParse(invalidLeave);
    expect(result.success).toBe(false);
  });
});

describe('Visitor Validation', () => {
  it('should validate a valid visitor', () => {
    const validVisitor = {
      visitor_name: 'Parent Name',
      visitor_phone: '1234567890',
      relationship: 'Parent',
      purpose: 'Meeting',
      visit_date: '2024-01-15',
    };
    const result = visitorSchema.safeParse(validVisitor);
    expect(result.success).toBe(true);
  });

  it('should reject empty visitor name', () => {
    const invalidVisitor = {
      visitor_name: '',
      visitor_phone: '1234567890',
      relationship: 'Parent',
      purpose: 'Meeting',
      visit_date: '2024-01-15',
    };
    const result = visitorSchema.safeParse(invalidVisitor);
    expect(result.success).toBe(false);
  });
});

describe('Fee Validation', () => {
  it('should validate a valid fee', () => {
    const validFee = {
      amount: 5000,
      description: 'Monthly hostel fee',
      due_date: '2024-02-01',
      student_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = feeSchema.safeParse(validFee);
    expect(result.success).toBe(true);
  });

  it('should reject negative amount', () => {
    const invalidFee = {
      amount: -100,
      description: 'Test',
      due_date: '2024-02-01',
      student_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = feeSchema.safeParse(invalidFee);
    expect(result.success).toBe(false);
  });

  it('should reject zero amount', () => {
    const invalidFee = {
      amount: 0,
      description: 'Test',
      due_date: '2024-02-01',
      student_id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const result = feeSchema.safeParse(invalidFee);
    expect(result.success).toBe(false);
  });
});

describe('Announcement Validation', () => {
  it('should validate a valid announcement', () => {
    const validAnnouncement = {
      title: 'Important Notice',
      content: 'This is an important announcement for all students.',
      priority: 'high' as const,
      expires_at: null,
    };
    const result = announcementSchema.safeParse(validAnnouncement);
    expect(result.success).toBe(true);
  });

  it('should reject empty title', () => {
    const invalidAnnouncement = {
      title: '',
      content: 'Some content',
      priority: 'normal' as const,
      expires_at: null,
    };
    const result = announcementSchema.safeParse(invalidAnnouncement);
    expect(result.success).toBe(false);
  });

  it('should reject invalid priority', () => {
    const invalidAnnouncement = {
      title: 'Test',
      content: 'Some content',
      priority: 'urgent',
      expires_at: null,
    };
    const result = announcementSchema.safeParse(invalidAnnouncement);
    expect(result.success).toBe(false);
  });
});

describe('Auth Validation', () => {
  describe('Login', () => {
    it('should validate valid login credentials', () => {
      const validLogin = {
        email: 'user@example.com',
        password: 'password123',
      };
      const result = loginSchema.safeParse(validLogin);
      expect(result.success).toBe(true);
    });

    it('should reject invalid email', () => {
      const invalidLogin = {
        email: 'not-an-email',
        password: 'password123',
      };
      const result = loginSchema.safeParse(invalidLogin);
      expect(result.success).toBe(false);
    });
  });

  describe('Signup', () => {
    it('should validate valid signup data', () => {
      const validSignup = {
        full_name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      };
      const result = signupSchema.safeParse(validSignup);
      expect(result.success).toBe(true);
    });

    it('should reject when passwords do not match', () => {
      const invalidSignup = {
        full_name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        confirmPassword: 'differentpassword',
      };
      const result = signupSchema.safeParse(invalidSignup);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Passwords do not match');
      }
    });

    it('should reject short password', () => {
      const invalidSignup = {
        full_name: 'John Doe',
        email: 'john@example.com',
        password: '12345',
        confirmPassword: '12345',
      };
      const result = signupSchema.safeParse(invalidSignup);
      expect(result.success).toBe(false);
    });
  });
});
