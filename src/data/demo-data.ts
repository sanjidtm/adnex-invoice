import { BusinessProfile, GstSlab } from "@/types/invoice";

export const INDIAN_STATES: string[] = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

export const GST_SLABS: GstSlab[] = [0, 5, 12, 18, 28];

export const ITEM_UNITS: string[] = [
  "Project",
  "Hrs",
  "Days",
  "Months",
  "Nos",
  "Set",
  "Sq.ft",
  "Kg",
];

export const DEMO_GSTIN_PLACEHOLDER = "DEMO GSTIN — update in Settings";

export const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  businessName: "ADNEX SOLVIX",
  address:
    "10, KC, Pullara Sunni Masjid Road\nPookkottur, Pullara\nMalappuram, Kerala 673642",
  state: "Kerala",
  gstin: DEMO_GSTIN_PLACEHOLDER,
  phone: "",
  email: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  ifscCode: "",
  branch: "",
  upiId: "",
  invoiceTerms:
    "1. Payment due within 15 days of invoice date.\n2. Please quote the invoice number in payment remarks.",
};

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
