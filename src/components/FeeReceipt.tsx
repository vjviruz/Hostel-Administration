import { forwardRef } from "react";
import { format } from "date-fns";

interface FeeReceiptProps {
    feeData: {
        id: string;
        amount: number;
        description: string;
        paid_at: string | null;
        student: {
            name: string;
            reg_no: string;
            hostel?: string;
            room?: string;
        };
    };
}

export const FeeReceipt = forwardRef<HTMLDivElement, FeeReceiptProps>(({ feeData }, ref) => {
    return (
        <div ref={ref} className="p-8 bg-white text-black max-w-[800px] mx-auto print:mx-0 print:max-w-full">
            {/* Header */}
            <div className="border-b-2 border-gray-800 pb-6 mb-8 text-center">
                <h1 className="text-3xl font-bold uppercase tracking-wide mb-2">
                    {feeData.student.hostel ? `${feeData.student.hostel} Hostel` : "UniHaven Hostel"}
                </h1>
                <p className="text-gray-600">Official Fee Receipt</p>
            </div>

            {/* Receipt Details */}
            <div className="flex justify-between items-start mb-8">
                <div>
                    <p className="text-sm text-gray-500 mb-1">Receipt Number</p>
                    <p className="font-mono font-bold text-lg">{feeData.id.slice(0, 8).toUpperCase()}</p>
                </div>
                <div className="text-right">
                    <p className="text-sm text-gray-500 mb-1">Date</p>
                    <p className="font-bold">
                        {feeData.paid_at ? format(new Date(feeData.paid_at), "MMMM dd, yyyy") : "N/A"}
                    </p>
                </div>
            </div>

            {/* Student Details */}
            <div className="bg-gray-50 p-6 rounded-lg mb-8 border border-gray-200">
                <h3 className="text-lg font-bold border-b border-gray-300 pb-2 mb-4 text-gray-800">Student Details</h3>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <p className="text-sm text-gray-500">Name</p>
                        <p className="font-semibold">{feeData.student.name}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-500">Registration Number</p>
                        <p className="font-semibold">{feeData.student.reg_no}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-500">Hostel</p>
                        <p className="font-semibold">{feeData.student.hostel || "Not Assigned"}</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-500">Room</p>
                        <p className="font-semibold">{feeData.student.room || "N/A"}</p>
                    </div>
                </div>
            </div>

            {/* Payment Details Table */}
            <div className="mb-8">
                <h3 className="text-lg font-bold mb-4 text-gray-800">Payment Summary</h3>
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b-2 border-gray-300">
                            <th className="py-3 font-bold text-gray-700">Description</th>
                            <th className="py-3 font-bold text-gray-700 text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr className="border-b border-gray-200">
                            <td className="py-4 text-gray-800">{feeData.description}</td>
                            <td className="py-4 text-right font-mono text-gray-800">₹{feeData.amount.toFixed(2)}</td>
                        </tr>
                        <tr className="bg-gray-50 font-bold">
                            <td className="py-4 px-2 text-gray-900">Total</td>
                            <td className="py-4 px-2 text-right text-lg text-gray-900">₹{feeData.amount.toFixed(2)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Footer / Status */}
            <div className="mt-12 pt-8 border-t-2 border-gray-200 flex justify-between items-center">
                <div>
                    <p className="text-sm text-gray-500">Payment Status</p>
                    <p className="text-xl font-bold text-green-600 uppercase tracking-widest border-2 border-green-600 px-4 py-1 inline-block mt-1 transform -rotate-2 rounded">
                        PAID
                    </p>
                </div>
                <div className="text-right">
                    <div className="h-16 mb-2">
                        {/* Signature Placeholder */}
                        <div className="w-32 ml-auto border-b border-gray-400 h-12"></div>
                    </div>
                    <p className="text-sm font-semibold text-gray-600">Authorized Signature</p>
                    <p className="text-xs text-gray-400">UniHaven Management</p>
                </div>
            </div>

            <div className="mt-8 text-center text-xs text-gray-400">
                <p>This is a computer-generated receipt.</p>
                <p>Generated on {format(new Date(), "PPpp")}</p>
            </div>
        </div>
    );
});

FeeReceipt.displayName = "FeeReceipt";
