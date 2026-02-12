import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Users, Search, Plus, Upload, UserPlus, Home, Filter, CheckSquare, Mail, Download } from "lucide-react";
import * as XLSX from "xlsx";
import * as z from "zod";
import { generatePassword } from "@/utils/helpers";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Applicant {
  id: string;
  reg_no: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  stream: string;
  year: number;
  hostel_category: string;
  status: string;
  applied_at: string;
  gender: string;
}

interface Hostel {
  id: string;
  name: string;
  capacity: number;
  type?: string;
  category?: string; // general, deluxe, international
}

interface Room {
  id: string;
  room_number: string;
  floor: number;
  capacity: number;
  occupied_count: number;
  hostel_id: string;
}

const STREAM_OPTIONS = ["Aided", "Shift-I", "Shift-II"];

// Hostel categories with pricing
const HOSTEL_CATEGORIES = [
  { value: "general", label: "General", amount: 50000 },
  { value: "deluxe", label: "Deluxe", amount: 75000 },
  { value: "international", label: "International", amount: 100000 },
];

// Hardcoded department list
const DEPARTMENTS = [
  "Computer Science",
  "Information Technology",
  "Electronics & Communication",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Chemical Engineering",
  "Biotechnology",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Commerce",
  "Business Administration",
  "Economics",
  "English",
];

// Helper to get fee amount from category
const getFeeAmount = (category: string) => {
  const normalizedCategory = category.toLowerCase() === "delux" ? "deluxe" : category.toLowerCase();
  const cat = HOSTEL_CATEGORIES.find(c => c.value === normalizedCategory);
  return cat ? cat.amount : 50000;
};

// Form Validation Schema
const applicantSchema = z.object({
  reg_no: z.string().min(5, "Registration number must be at least 5 characters"),
  full_name: z.string().min(3, "Full name must be at least 3 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  department: z.string().min(1, "Department is required"),
  stream: z.string().min(1, "Stream is required"),
  year: z.string().min(1, "Year is required"),
  hostel_category: z.string().min(1, "Hostel category is required"),
  gender: z.string().min(1, "Gender is required"),
});

const StudentApplicants = () => {
  const navigate = useNavigate();
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [bulkAssignDialogOpen, setBulkAssignDialogOpen] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);
  const [selectedHostelId, setSelectedHostelId] = useState<string>("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [filterYear, setFilterYear] = useState<string>("all");
  const [filterDepartment, setFilterDepartment] = useState<string>("all");
  const [filterStream, setFilterStream] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [assigning, setAssigning] = useState(false); // Prevent double-click on Assign button
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newApplicant, setNewApplicant] = useState({
    reg_no: "",
    full_name: "",
    email: "",
    phone: "",
    department: "",
    stream: "Aided",
    year: "1",
    hostel_category: "general",
    gender: "male",
  });

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id);

    const isAdmin = roles?.some((r) => r.role === "admin");
    if (!isAdmin) {
      navigate("/dashboard");
      return;
    }

    fetchApplicants();
    fetchHostels();
  };

  const fetchApplicants = async () => {
    try {
      const { data, error } = await supabase
        .from("student_applicants")
        .select("*")
        .eq("status", "pending")
        .order("applied_at", { ascending: false });

      if (error) throw error;
      setApplicants((data as unknown as Applicant[]) || []);
    } catch (error: any) {
      toast.error("Error fetching applicants");
    } finally {
      setLoading(false);
    }
  };

  const fetchHostels = async () => {
    try {
      const { data, error } = await supabase
        .from("hostels")
        .select("*")
        .order("name");

      if (error) throw error;
      setHostels(data || []);
    } catch (error: any) {
      toast.error("Error fetching hostels");
    }
  };

  const fetchRoomsForHostel = async (hostelId: string) => {
    try {
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("hostel_id", hostelId)
        .order("room_number");

      if (error) throw error;
      setRooms(data || []);
    } catch (error: any) {
      toast.error("Error fetching rooms");
    }
  };

  const handleAddApplicant = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate inputs
    const validationResult = applicantSchema.safeParse(newApplicant);
    if (!validationResult.success) {
      validationResult.error.errors.forEach((err) => {
        toast.error(err.message);
      });
      return;
    }

    try {
      const { error } = await supabase.from("student_applicants").insert([
        {
          reg_no: newApplicant.reg_no,
          full_name: newApplicant.full_name,
          email: newApplicant.email,
          phone: newApplicant.phone,
          department: newApplicant.department,
          stream: newApplicant.stream,
          year: parseInt(newApplicant.year),
          hostel_category: newApplicant.hostel_category,
          gender: newApplicant.gender,
          status: "pending",
        },
      ]);

      if (error) throw error;

      toast.success("Applicant added successfully");
      setAddDialogOpen(false);
      setNewApplicant({
        reg_no: "",
        full_name: "",
        email: "",
        phone: "",
        department: "",
        stream: "Aided",
        year: "1",
        hostel_category: "general",
        gender: "male",
      });
      fetchApplicants();
    } catch (error: any) {
      toast.error(error.message || "Error adding applicant");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const data = event.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet);

        const applicantsToInsert = jsonData.map((row: any) => ({
          reg_no: row.reg_no || row["Registration No"] || row.RegNo || "",
          full_name: row.full_name || row.Name || row["Full Name"] || "",
          email: row.email || row.Email || "",
          phone: row.phone || row.Phone || row["Phone Number"] || "",
          department: row.department || row.Department || "",
          stream: row.stream || row.Stream || "Aided",
          year: parseInt(row.year || row.Year || "1"),
          hostel_category: (row.hostel_category || row["Hostel Category"] || row.category || "general").toLowerCase(),
          gender: (row.gender || row.Gender || "male").toLowerCase(),
          status: "pending",
        }));

        const validApplicants = applicantsToInsert.filter(
          (a: any) => a.reg_no && a.full_name && a.email
        );

        if (validApplicants.length === 0) {
          toast.error("No valid data found in file");
          return;
        }

        const { error } = await supabase
          .from("student_applicants")
          .insert(validApplicants);

        if (error) throw error;

        toast.success(`${validApplicants.length} applicants uploaded successfully`);
        fetchApplicants();
      };
      reader.readAsBinaryString(file);
    } catch (error: any) {
      toast.error(error.message || "Error uploading file");
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Send email notification via Edge Function
  const sendAssignmentEmail = async (
    email: string,
    fullName: string,
    hostelName: string,
    roomNumber: string,
    floor: number,
    password: string
  ) => {
    try {
      const { error } = await supabase.functions.invoke("send-hostel-notification", {
        body: {
          type: "assignment",
          to: email,
          studentName: fullName,
          hostelName,
          roomNumber,
          floor,
          password,
        },
      });
      if (error) {
        console.error("Email error:", error);
      }
    } catch (err) {
      console.error("Failed to send email:", err);
    }
  };

  const handleAssignHostel = async () => {
    if (!selectedApplicant || !selectedHostelId || !selectedRoomId) {
      toast.error("Please select both hostel and room");
      return;
    }

    // Prevent double submission
    if (assigning) return;
    setAssigning(true);

    try {
      const room = rooms.find((r) => r.id === selectedRoomId);
      const hostel = hostels.find((h) => h.id === selectedHostelId);

      if (room && room.occupied_count >= room.capacity) {
        toast.error("Selected room is full");
        return;
      }

      // Gender validation: Prevent assigning wrong gender to hostel
      if (hostel && (hostel as any).type && (hostel as any).type !== 'co-ed') {
        const applicantGender = selectedApplicant.gender || 'male';
        const hostelType = (hostel as any).type;
        if (hostelType === 'girls' && applicantGender !== 'female') {
          toast.error("Cannot assign a male applicant to a Girls hostel!");
          return;
        }
        if (hostelType === 'boys' && applicantGender === 'female') {
          toast.error("Cannot assign a female applicant to a Boys hostel!");
          return;
        }
      }

      // Generate password
      const tempPassword = generatePassword();

      // Get current admin's user ID for audit tracking
      const { data: { session } } = await supabase.auth.getSession();
      const adminUserId = session?.user?.id;

      // Create auth user via Edge Function (won't log out admin)
      const { data: createUserData, error: createUserError } = await supabase.functions.invoke("create-student-user", {
        body: {
          email: selectedApplicant.email,
          password: tempPassword,
          fullName: selectedApplicant.full_name,
          phone: selectedApplicant.phone,
          department: selectedApplicant.department,
          regNo: selectedApplicant.reg_no,
          hostelId: selectedHostelId,
          roomId: selectedRoomId,
          gender: selectedApplicant.gender || "male",
          adminUserId: adminUserId, // Pass admin ID for audit tracking
          adminUserRole: 'Admin', // Pass role for audit display
        },
      });



      // Detailed error logging
      if (createUserError) {
        console.error("Edge Function Error:", createUserError);
        console.error("Error details:", JSON.stringify(createUserError, null, 2));
        throw new Error(`Edge Function Error: ${createUserError.message || JSON.stringify(createUserError)}`);
      }

      if (createUserData?.error) {
        console.error("User creation error:", createUserData.error);
        throw new Error(createUserData.error);
      }

      console.log("User created successfully:", createUserData);
      const userId = createUserData?.user?.id;

      if (!userId) throw new Error("Failed to create user account");

      // Ensure user_roles record exists
      await supabase
        .from("user_roles")
        .upsert({ user_id: userId, role: "student" }, { onConflict: 'user_id,role' })
        .select();

      // Update applicant status
      await supabase
        .from("student_applicants")
        .update({ status: "assigned" })
        .eq("id", selectedApplicant.id);

      // Update/create student record with hostel and room
      console.log("Upserting student with hostel_id:", selectedHostelId, "room_id:", selectedRoomId);
      const { data: studentData, error: studentError } = await supabase
        .from("students")
        .upsert({
          user_id: userId,
          reg_no: selectedApplicant.reg_no,
          full_name: selectedApplicant.full_name,
          email: selectedApplicant.email,
          phone: selectedApplicant.phone || "",
          department: selectedApplicant.department || "",
          hostel_id: selectedHostelId,
          room_id: selectedRoomId,
          year: selectedApplicant.year,
          stream: selectedApplicant.stream,
          hostel_category: selectedApplicant.hostel_category || "general",
          fee_amount: getFeeAmount(selectedApplicant.hostel_category || "general"),
          fee_paid: false,
          gender: selectedApplicant.gender || "male",
        }, { onConflict: 'user_id' })
        .select();

      if (studentError) {
        console.error("Error upserting student:", studentError);
        toast.error("Warning: Student record may not have been created properly");
      } else {
        console.log("Student upserted successfully:", studentData);
      }


      // Send email notification
      if (hostel && room) {
        await sendAssignmentEmail(
          selectedApplicant.email,
          selectedApplicant.full_name,
          hostel.name,
          room.room_number,
          room.floor,
          tempPassword
        );
      }

      toast.success("Student assigned successfully. Email sent with credentials.");

      setAssignDialogOpen(false);
      setSelectedApplicant(null);
      setSelectedHostelId("");
      setSelectedRoomId("");
      fetchApplicants();
    } catch (error: any) {
      console.error("Assign student error:", error);
      toast.error(error.message || "Error assigning student");
    } finally {
      setAssigning(false);
    }
  };

  // Bulk assignment
  const handleBulkAssign = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select students to assign");
      return;
    }

    if (!selectedHostelId) {
      toast.error("Please select a hostel");
      return;
    }

    setBulkAssigning(true);

    try {
      const hostel = hostels.find((h) => h.id === selectedHostelId);
      const availableRooms = rooms.filter((r) => r.occupied_count < r.capacity);

      if (availableRooms.length === 0) {
        toast.error("No available rooms in selected hostel");
        setBulkAssigning(false);
        return;
      }

      const selectedApplicants = applicants.filter((a) => selectedIds.has(a.id));
      let roomIndex = 0;
      let currentRoom = availableRooms[roomIndex];
      let roomOccupancy = currentRoom.occupied_count;

      let successCount = 0;
      let failCount = 0;

      for (const applicant of selectedApplicants) {
        // Find next available room
        while (roomOccupancy >= currentRoom.capacity) {
          roomIndex++;
          if (roomIndex >= availableRooms.length) {
            toast.error(`Ran out of room space after assigning ${successCount} students`);
            break;
          }
          currentRoom = availableRooms[roomIndex];
          roomOccupancy = currentRoom.occupied_count;
        }

        if (roomIndex >= availableRooms.length) break;

        try {
          const tempPassword = generatePassword();

          // Create auth user via Edge Function (won't log out admin)
          const { data: createUserData, error: createUserError } = await supabase.functions.invoke("create-student-user", {
            body: {
              email: applicant.email,
              password: tempPassword,
              fullName: applicant.full_name,
              phone: applicant.phone,
              department: applicant.department,
              regNo: applicant.reg_no,
            },
          });

          if (createUserError || createUserData?.error) {
            console.error("Error creating user:", createUserError || createUserData?.error);
            failCount++;
            continue;
          }

          const userId = createUserData?.user?.id;
          if (!userId) {
            console.error("No user ID returned");
            failCount++;
            continue;
          }

          // Ensure user_roles record exists
          await supabase
            .from("user_roles")
            .upsert({ user_id: userId, role: "student" }, { onConflict: 'user_id,role' })
            .select();

          // Update applicant status
          await supabase
            .from("student_applicants")
            .update({ status: "assigned" })
            .eq("id", applicant.id);

          // Update/create student record
          const { error: studentError } = await supabase
            .from("students")
            .upsert({
              user_id: userId,
              reg_no: applicant.reg_no,
              full_name: applicant.full_name,
              email: applicant.email,
              phone: applicant.phone || "",
              department: applicant.department || "",
              hostel_id: selectedHostelId,
              room_id: currentRoom.id,
              year: applicant.year,
              stream: applicant.stream,
              hostel_category: applicant.hostel_category || "general",
              fee_amount: getFeeAmount(applicant.hostel_category || "general"),
              fee_paid: false,
            }, { onConflict: 'user_id' });

          if (studentError) {
            console.error("Error upserting student:", studentError);
          }

          // Send email
          if (hostel) {
            await sendAssignmentEmail(
              applicant.email,
              applicant.full_name,
              hostel.name,
              currentRoom.room_number,
              currentRoom.floor,
              tempPassword
            );
          }

          roomOccupancy++;
          successCount++;
        } catch (err) {
          console.error("Error assigning:", err);
          failCount++;
        }
      }

      if (successCount > 0) {
        toast.success(`Successfully assigned ${successCount} students. Emails sent.`);
      }

      if (failCount > 0) {
        toast.error(`Failed to assign ${failCount} students`);
      }

      setBulkAssignDialogOpen(false);
      setSelectedIds(new Set());
      setSelectedHostelId("");
      fetchApplicants();
    } catch (error: any) {
      toast.error(error.message || "Error in bulk assignment");
    } finally {
      setBulkAssigning(false);
    }
  };

  // Toggle selection
  const toggleSelection = (id: string) => {
    const newSelection = new Set(selectedIds);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedIds(newSelection);
  };

  // Select all visible
  const selectAllVisible = () => {
    const newSelection = new Set(selectedIds);
    // If all are already selected, unselect them (from visible)
    // Actually the user asked for a "Select All" and "Unselect All" button separately.
    // But the toggle logic usually works like: if all visible are selected -> unselect all.
    // However, I added distinct buttons in the UI for clarity.
    // Here, let's just make this "Add all visible to selection"
    filteredApplicants.forEach((a) => newSelection.add(a.id));
    setSelectedIds(newSelection);
  };

  // Clear selection
  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const departments = [...new Set(applicants.map((a) => a.department))];
  const streams = [...new Set(applicants.map((a) => a.stream || "Aided"))];

  const filteredApplicants = applicants.filter((applicant) => {
    const matchesSearch =
      applicant.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      applicant.reg_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
      applicant.department.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesYear = filterYear === "all" || applicant.year.toString() === filterYear;
    const matchesDepartment = filterDepartment === "all" || applicant.department === filterDepartment;
    const matchesStream = filterStream === "all" || (applicant.stream || "Aided") === filterStream;

    return matchesSearch && matchesYear && matchesDepartment && matchesStream;
  });

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Loading applicants...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Users className="w-8 h-8 text-primary" />
            Student Applicants
          </h1>
          <p className="text-muted-foreground">
            Manage hostel applications and assign students to hostels
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-4 mb-6">
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Applicant
          </Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4 mr-2" />
            Upload Excel/CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const csvContent = `reg_no,full_name,email,phone,department,stream,year,hostel_category,gender
245213001,Student Name,student@email.com,9876543210,Computer Science,Aided,1,general,male
245213002,Another Student,another@email.com,9876543211,Electronics,Shift-I,2,delux,female`;
              const blob = new Blob([csvContent], { type: 'text/csv' });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'student_upload_template.csv';
              a.click();
              window.URL.revokeObjectURL(url);
              toast.success('Template downloaded!');
            }}
          >
            <Download className="w-4 h-4 mr-2" />
            Download Template
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          {selectedIds.size > 0 && (
            <Button
              variant="default"
              className="bg-green-600 hover:bg-green-700"
              onClick={() => {
                setSelectedHostelId("");
                setRooms([]);
                setBulkAssignDialogOpen(true);
              }}
            >
              <CheckSquare className="w-4 h-4 mr-2" />
              Bulk Assign ({selectedIds.size})
            </Button>
          )}
        </div>

        {/* Search and Filters */}
        <Card className="mb-6 shadow-card">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-5 h-5" />
                <Input
                  placeholder="Search by name, reg no, or department..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterYear} onValueChange={setFilterYear}>
                <SelectTrigger>
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Filter by Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Years</SelectItem>
                  <SelectItem value="1">1st Year</SelectItem>
                  <SelectItem value="2">2nd Year</SelectItem>
                  <SelectItem value="3">3rd Year</SelectItem>
                  <SelectItem value="4">4th Year</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterDepartment} onValueChange={setFilterDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStream} onValueChange={setFilterStream}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by Stream" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Streams</SelectItem>
                  {STREAM_OPTIONS.map((stream) => (
                    <SelectItem key={stream} value={stream}>
                      {stream}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Selection Controls & Stats */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={selectAllVisible}>
              <CheckSquare className="w-4 h-4 mr-2" />
              Select All ({filteredApplicants.length})
            </Button>
            {selectedIds.size > 0 && (
              <Button variant="ghost" size="sm" onClick={clearSelection} className="text-destructive hover:text-destructive">
                Unselect All
              </Button>
            )}
            <span className="text-sm text-muted-foreground ml-2">
              {selectedIds.size} selected
            </span>
          </div>

          <div className="flex flex-wrap gap-6 text-base font-medium text-foreground p-4 bg-muted/30 rounded-lg border">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Total:</span>
              <span className="text-xl font-bold">{applicants.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">General:</span>
              <span className="text-xl font-bold">{applicants.filter(a => (a.hostel_category || 'general').toLowerCase() === 'general').length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Deluxe:</span>
              <span className="text-xl font-bold">{applicants.filter(a => {
                const cat = (a.hostel_category || '').toLowerCase();
                return cat === 'deluxe' || cat === 'delux';
              }).length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">International:</span>
              <span className="text-xl font-bold">{applicants.filter(a => (a.hostel_category || '').toLowerCase() === 'international').length}</span>
            </div>
          </div>
        </div>

        {/* Applicants Table */}
        <Card className="shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <Checkbox
                      checked={filteredApplicants.length > 0 && filteredApplicants.every(a => selectedIds.has(a.id))}
                      onCheckedChange={() => {
                        const allVisibleSelected = filteredApplicants.length > 0 && filteredApplicants.every(a => selectedIds.has(a.id));
                        if (allVisibleSelected) {
                          const newSelection = new Set(selectedIds);
                          filteredApplicants.forEach(a => newSelection.delete(a.id));
                          setSelectedIds(newSelection);
                        } else {
                          selectAllVisible();
                        }
                      }}
                    />
                  </TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Student Details</TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Department & Year</TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Stream</TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Category</TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Gender</TableHead>
                  <TableHead className="text-base font-semibold text-foreground">Contact</TableHead>
                  <TableHead className="text-right text-base font-semibold text-foreground">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredApplicants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-lg">
                      No applicants found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredApplicants.map((applicant) => (
                    <TableRow
                      key={applicant.id}
                      className={selectedIds.has(applicant.id) ? "bg-muted/50" : ""}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(applicant.id)}
                          onCheckedChange={() => toggleSelection(applicant.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="text-base font-medium">{applicant.full_name}</div>
                        <div className="text-sm text-muted-foreground">{applicant.reg_no}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-base">{applicant.department}</div>
                        <div className="text-sm text-muted-foreground">Year {applicant.year}</div>
                      </TableCell>
                      <TableCell className="text-base">
                        {applicant.stream || "Aided"}
                      </TableCell>
                      <TableCell>
                        <span className="text-base capitalize">
                          {HOSTEL_CATEGORIES.find(c => c.value === (applicant.hostel_category.toLowerCase() === 'delux' ? 'deluxe' : applicant.hostel_category.toLowerCase()))?.label || applicant.hostel_category || "General"}
                        </span>
                        <div className="text-sm text-muted-foreground">
                          ₹{getFeeAmount(applicant.hostel_category || "general").toLocaleString('en-IN')}
                        </div>
                      </TableCell>
                      <TableCell className="text-base capitalize">
                        {applicant.gender}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{applicant.email}</div>
                        <div className="text-sm text-muted-foreground">{applicant.phone}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Applied: {new Date(applicant.applied_at).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedApplicant(applicant);
                            setAssignDialogOpen(true);
                          }}
                        >
                          <UserPlus className="w-4 h-4 mr-2" />
                          Assign
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Add Applicant Dialog */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Applicant</DialogTitle>
              <DialogDescription>Enter student application details</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddApplicant} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Registration Number</Label>
                  <Input
                    value={newApplicant.reg_no}
                    onChange={(e) => setNewApplicant({ ...newApplicant, reg_no: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={newApplicant.full_name}
                    onChange={(e) => setNewApplicant({ ...newApplicant, full_name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={newApplicant.email}
                    onChange={(e) => setNewApplicant({ ...newApplicant, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={newApplicant.phone}
                    onChange={(e) => setNewApplicant({ ...newApplicant, phone: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Department</Label>
                  <Select
                    value={newApplicant.department}
                    onValueChange={(value) => setNewApplicant({ ...newApplicant, department: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent>
                      {DEPARTMENTS.map((dept) => (
                        <SelectItem key={dept} value={dept}>
                          {dept}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Stream</Label>
                  <Select
                    value={newApplicant.stream}
                    onValueChange={(value) => setNewApplicant({ ...newApplicant, stream: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STREAM_OPTIONS.map((stream) => (
                        <SelectItem key={stream} value={stream}>
                          {stream}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Year</Label>
                  <Select
                    value={newApplicant.year}
                    onValueChange={(value) => setNewApplicant({ ...newApplicant, year: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1st Year</SelectItem>
                      <SelectItem value="2">2nd Year</SelectItem>
                      <SelectItem value="3">3rd Year</SelectItem>
                      <SelectItem value="4">4th Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Gender</Label>
                  <Select
                    value={newApplicant.gender}
                    onValueChange={(value) => setNewApplicant({ ...newApplicant, gender: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label>Hostel Category</Label>
                  <Select
                    value={newApplicant.hostel_category}
                    onValueChange={(value) => setNewApplicant({ ...newApplicant, hostel_category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HOSTEL_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-sm text-amber-800 font-medium">
                      💰 Fee Amount: ₹{getFeeAmount(newApplicant.hostel_category).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Add Applicant</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Assign Hostel Dialog */}
        <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Student to Hostel</DialogTitle>
              <DialogDescription>
                Assign {selectedApplicant?.full_name} to a hostel and room
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="font-semibold">{selectedApplicant?.full_name}</p>
                <p className="text-sm text-muted-foreground">{selectedApplicant?.reg_no}</p>
                <p className="text-sm text-muted-foreground">
                  {selectedApplicant?.department} - Year {selectedApplicant?.year} - {selectedApplicant?.stream || "Aided"}
                </p>
              </div>
              <div className="space-y-2">
                <Label>Select Hostel <span className="text-xs text-muted-foreground ml-1">(Showing {selectedApplicant?.hostel_category || 'general'} hostels)</span></Label>
                <Select
                  value={selectedHostelId}
                  onValueChange={(value) => {
                    setSelectedHostelId(value);
                    setSelectedRoomId("");
                    fetchRoomsForHostel(value);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a hostel" />
                  </SelectTrigger>
                  <SelectContent>
                    {/* Show matching category hostels first */}
                    {hostels
                      .filter(h => {
                        const applicantCat = (selectedApplicant?.hostel_category || 'general').toLowerCase();
                        const normalizedApplicantCat = applicantCat === 'delux' ? 'deluxe' : applicantCat;
                        return h.category === normalizedApplicantCat;
                      })
                      .map((hostel) => (
                        <SelectItem key={hostel.id} value={hostel.id}>
                          ✓ {hostel.name} ({hostel.category})
                        </SelectItem>
                      ))}
                    {/* Add separator if there are non-matching hostels */}
                    {hostels.some(h => {
                      const applicantCat = (selectedApplicant?.hostel_category || 'general').toLowerCase();
                      const normalizedApplicantCat = applicantCat === 'delux' ? 'deluxe' : applicantCat;
                      return h.category !== normalizedApplicantCat;
                    }) && (
                        <SelectItem value="__separator__" disabled className="text-xs text-muted-foreground">
                          ── Other hostels (category mismatch) ──
                        </SelectItem>
                      )}
                    {/* Show other hostels */}
                    {hostels
                      .filter(h => {
                        const applicantCat = (selectedApplicant?.hostel_category || 'general').toLowerCase();
                        const normalizedApplicantCat = applicantCat === 'delux' ? 'deluxe' : applicantCat;
                        return h.category !== normalizedApplicantCat;
                      })
                      .map((hostel) => (
                        <SelectItem key={hostel.id} value={hostel.id} className="text-muted-foreground">
                          {hostel.name} ({hostel.category})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedHostelId && (
                <div className="space-y-2">
                  <Label>Select Room</Label>
                  <Select value={selectedRoomId} onValueChange={setSelectedRoomId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a room" />
                    </SelectTrigger>
                    <SelectContent>
                      {rooms.map((room) => (
                        <SelectItem
                          key={room.id}
                          value={room.id}
                          disabled={room.occupied_count >= room.capacity}
                        >
                          Room {room.room_number} - Floor {room.floor} ({room.occupied_count}/
                          {room.capacity})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-800 flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  An email with login credentials will be sent to the student
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAssignHostel} disabled={!selectedHostelId || !selectedRoomId || assigning}>
                  {assigning ? (
                    <>
                      <span className="animate-spin mr-2">⏳</span>
                      Assigning...
                    </>
                  ) : (
                    <>
                      <Home className="w-4 h-4 mr-2" />
                      Assign to Hostel
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Bulk Assign Dialog */}
        <Dialog open={bulkAssignDialogOpen} onOpenChange={setBulkAssignDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Bulk Assign Students</DialogTitle>
              <DialogDescription>
                Assign {selectedIds.size} selected students to a hostel. Rooms will be auto-filled.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="font-semibold">{selectedIds.size} students selected</p>
                <p className="text-sm text-muted-foreground">
                  Students will be assigned to available rooms automatically
                </p>
              </div>
              <div className="space-y-2">
                <Label>Select Hostel</Label>
                <Select
                  value={selectedHostelId}
                  onValueChange={(value) => {
                    setSelectedHostelId(value);
                    fetchRoomsForHostel(value);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a hostel" />
                  </SelectTrigger>
                  <SelectContent>
                    {hostels.map((hostel) => (
                      <SelectItem key={hostel.id} value={hostel.id}>
                        {hostel.name} (Capacity: {hostel.capacity})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedHostelId && rooms.length > 0 && (
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm text-green-800">
                    ✓ {rooms.filter((r) => r.occupied_count < r.capacity).length} rooms available with{" "}
                    {rooms.filter((r) => r.occupied_count < r.capacity).reduce((sum, r) => sum + (r.capacity - r.occupied_count), 0)} total beds
                  </p>
                </div>
              )}
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-800 flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Emails with login credentials will be sent to all assigned students
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setBulkAssignDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleBulkAssign}
                  disabled={!selectedHostelId || bulkAssigning}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {bulkAssigning ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Assigning...
                    </>
                  ) : (
                    <>
                      <CheckSquare className="w-4 h-4 mr-2" />
                      Assign All ({selectedIds.size})
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
};

export default StudentApplicants;
