import { z } from "zod";

// Hostel validation schema
export const hostelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "Hostel name is required" })
    .max(100, { message: "Hostel name must be less than 100 characters" }),
  address: z
    .string()
    .trim()
    .max(255, { message: "Address must be less than 255 characters" })
    .optional()
    .nullable(),
  capacity: z
    .number()
    .int({ message: "Capacity must be a whole number" })
    .min(0, { message: "Capacity must be a positive number" })
    .max(10000, { message: "Capacity cannot exceed 10,000" }),
});

// Room validation schema
export const roomSchema = z.object({
  room_number: z
    .string()
    .trim()
    .min(1, { message: "Room number is required" })
    .max(20, { message: "Room number must be less than 20 characters" }),
  floor: z
    .number()
    .int({ message: "Floor must be a whole number" })
    .min(0, { message: "Floor must be 0 or greater" })
    .max(100, { message: "Floor cannot exceed 100" }),
  capacity: z
    .number()
    .int({ message: "Capacity must be a whole number" })
    .min(1, { message: "Room must have at least 1 bed" })
    .max(10, { message: "Room capacity cannot exceed 10" }),
  hostel_id: z.string().uuid({ message: "Invalid hostel ID" }),
});

// Student applicant validation schema
export const studentApplicantSchema = z.object({
  reg_no: z
    .string()
    .trim()
    .min(1, { message: "Registration number is required" })
    .max(50, { message: "Registration number must be less than 50 characters" }),
  full_name: z
    .string()
    .trim()
    .min(1, { message: "Full name is required" })
    .max(100, { message: "Full name must be less than 100 characters" }),
  email: z
    .string()
    .trim()
    .email({ message: "Invalid email address" })
    .max(255, { message: "Email must be less than 255 characters" }),
  phone: z
    .string()
    .trim()
    .min(1, { message: "Phone number is required" })
    .max(20, { message: "Phone number must be less than 20 characters" }),
  department: z
    .string()
    .trim()
    .min(1, { message: "Department is required" })
    .max(100, { message: "Department must be less than 100 characters" }),
  year: z
    .number()
    .int({ message: "Year must be a whole number" })
    .min(1, { message: "Year must be at least 1" })
    .max(6, { message: "Year cannot exceed 6" }),
});

// Warden validation schema
export const wardenSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, { message: "Full name is required" })
    .max(100, { message: "Full name must be less than 100 characters" }),
  email: z
    .string()
    .trim()
    .email({ message: "Invalid email address" })
    .max(255, { message: "Email must be less than 255 characters" }),
  phone: z
    .string()
    .trim()
    .min(1, { message: "Phone number is required" })
    .max(20, { message: "Phone number must be less than 20 characters" }),
  address: z
    .string()
    .trim()
    .max(255, { message: "Address must be less than 255 characters" })
    .optional()
    .nullable(),
  hostel_id: z.string().uuid({ message: "Please select a hostel" }),
  password: z
    .string()
    .min(6, { message: "Password must be at least 6 characters" })
    .max(100, { message: "Password must be less than 100 characters" }),
});

// Leave request validation schema
export const leaveRequestSchema = z.object({
  from_date: z.string().min(1, { message: "Start date is required" }),
  to_date: z.string().min(1, { message: "End date is required" }),
  reason: z
    .string()
    .trim()
    .min(1, { message: "Reason is required" })
    .max(500, { message: "Reason must be less than 500 characters" }),
}).refine((data) => new Date(data.from_date) <= new Date(data.to_date), {
  message: "End date must be after start date",
  path: ["to_date"],
});

// Visitor validation schema
export const visitorSchema = z.object({
  visitor_name: z
    .string()
    .trim()
    .min(1, { message: "Visitor name is required" })
    .max(100, { message: "Visitor name must be less than 100 characters" }),
  visitor_phone: z
    .string()
    .trim()
    .max(20, { message: "Phone must be less than 20 characters" })
    .optional()
    .nullable(),
  relationship: z
    .string()
    .trim()
    .max(50, { message: "Relationship must be less than 50 characters" })
    .optional()
    .nullable(),
  purpose: z
    .string()
    .trim()
    .max(255, { message: "Purpose must be less than 255 characters" })
    .optional()
    .nullable(),
  visit_date: z.string().min(1, { message: "Visit date is required" }),
});

// Fee validation schema
export const feeSchema = z.object({
  amount: z
    .number()
    .positive({ message: "Amount must be greater than 0" })
    .max(1000000, { message: "Amount cannot exceed 1,000,000" }),
  description: z
    .string()
    .trim()
    .max(255, { message: "Description must be less than 255 characters" })
    .optional()
    .nullable(),
  due_date: z.string().min(1, { message: "Due date is required" }),
  student_id: z.string().uuid({ message: "Please select a student" }),
});

// Announcement validation schema
export const announcementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: "Title is required" })
    .max(200, { message: "Title must be less than 200 characters" }),
  content: z
    .string()
    .trim()
    .min(1, { message: "Content is required" })
    .max(5000, { message: "Content must be less than 5000 characters" }),
  priority: z.enum(["low", "normal", "high"], { 
    message: "Please select a valid priority" 
  }),
  expires_at: z.string().optional().nullable(),
});

// Auth validation schemas
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email({ message: "Invalid email address" }),
  password: z
    .string()
    .min(1, { message: "Password is required" }),
});

export const signupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, { message: "Full name is required" })
    .max(100, { message: "Full name must be less than 100 characters" }),
  email: z
    .string()
    .trim()
    .email({ message: "Invalid email address" }),
  password: z
    .string()
    .min(6, { message: "Password must be at least 6 characters" }),
  confirmPassword: z
    .string()
    .min(1, { message: "Please confirm your password" }),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

// Type exports
export type HostelInput = z.infer<typeof hostelSchema>;
export type RoomInput = z.infer<typeof roomSchema>;
export type StudentApplicantInput = z.infer<typeof studentApplicantSchema>;
export type WardenInput = z.infer<typeof wardenSchema>;
export type LeaveRequestInput = z.infer<typeof leaveRequestSchema>;
export type VisitorInput = z.infer<typeof visitorSchema>;
export type FeeInput = z.infer<typeof feeSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
