import {
  BusinessProfile,
  CreditNote,
  Customer,
  GstSlab,
  Invoice,
  ItemService,
  Payment,
  Quote,
  RecurringTemplate,
} from "@/types/invoice";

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

export const SEED_BUSINESS_PROFILE: BusinessProfile = {
  businessName: "ADNEX Demo Studio",
  address: "2nd Floor, Demo Tech Park, Kakkanad, Kochi, Kerala 682030",
  state: "Kerala",
  gstin: "32DEMO00000A1Z5",
  bankName: "Demo Federal Bank",
  accountName: "ADNEX Demo Studio",
  accountNumber: "DEMO000012345678",
  ifscCode: "DEMO0001234",
  branch: "Kakkanad Demo Branch",
  upiId: "adnexdemo@demoupi",
  invoiceTerms:
    "1. Payment due within 15 days of invoice date.\n2. Please quote the invoice number in NEFT/IMPS/UPI remarks.\n3. All disputes subject to Kochi demo jurisdiction.",
};

export const SEED_CUSTOMERS: Customer[] = [
  {
    id: "cust-1",
    name: "Arjun Menon",
    businessName: "Malabar Spice Traders (Demo)",
    state: "Kerala",
    gstin: "32DEMOM1001A1Z1",
    phone: "+91 90000 11001",
    email: "accounts@malabardemo.example",
  },
  {
    id: "cust-2",
    name: "Sneha Nair",
    businessName: "Vembanad Eco Stays (Demo)",
    state: "Kerala",
    gstin: "32DEMOV2002B1Z4",
    phone: "+91 90000 11002",
    email: "billing@vembanaddemo.example",
  },
  {
    id: "cust-3",
    name: "Karthik Rao",
    businessName: "Indiranagar Craft Coffee (Demo)",
    state: "Karnataka",
    gstin: "29DEMOK3003C1Z9",
    phone: "+91 90000 11003",
    email: "finance@craftcoffeedemo.example",
  },
  {
    id: "cust-4",
    name: "Meera Krishnan",
    businessName: "Meera Design Consulting (Demo)",
    state: "Tamil Nadu",
    gstin: "",
    phone: "+91 90000 11004",
    email: "meera@consultingdemo.example",
  },
  {
    id: "cust-5",
    name: "Rohan Deshmukh",
    businessName: "Sahyadri Logistics Hub (Demo)",
    state: "Maharashtra",
    gstin: "27DEMOS5005D1Z2",
    phone: "+91 90000 11005",
    email: "ap@sahyadridemo.example",
  },
  {
    id: "cust-6",
    name: "Fathima Beevi",
    businessName: "Calicut Handloom Collective (Demo)",
    state: "Kerala",
    gstin: "",
    phone: "+91 90000 11006",
  },
];

export const SEED_ITEMS: ItemService[] = [
  {
    id: "item-1",
    name: "Brand Identity & Logo Design",
    hsnSac: "998391",
    unit: "Project",
    rateInr: 25000,
    gstSlab: 18,
  },
  {
    id: "item-2",
    name: "Next.js Web Application Development",
    hsnSac: "998314",
    unit: "Project",
    rateInr: 45000,
    gstSlab: 18,
  },
  {
    id: "item-3",
    name: "Monthly Website & Cloud Maintenance",
    hsnSac: "998316",
    unit: "Months",
    rateInr: 6500,
    gstSlab: 18,
  },
  {
    id: "item-4",
    name: "UI/UX Consulting & Wireframing",
    hsnSac: "998313",
    unit: "Hrs",
    rateInr: 1800,
    gstSlab: 18,
  },
  {
    id: "item-5",
    name: "Print Brochure Layout (A4 Tri-fold)",
    hsnSac: "998912",
    unit: "Nos",
    rateInr: 4500,
    gstSlab: 12,
  },
  {
    id: "item-6",
    name: "Educational Workshop Facilitation",
    hsnSac: "999293",
    unit: "Days",
    rateInr: 12000,
    gstSlab: 0,
  },
];

function relDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function currentMonthPastOrToday(daysBack: number): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const targetDay = Math.max(1, d.getDate() - daysBack);
  return `${y}-${m}-${String(targetDay).padStart(2, "0")}`;
}

export function getSeedInvoices(): Invoice[] {
  return [
    {
      id: "inv-2605",
      invoiceNumber: "INV-2605",
      customerId: "cust-1",
      invoiceDate: currentMonthPastOrToday(0),
      dueDate: relDate(15),
      taxType: "regular",
      lines: [
        {
          id: "line-2605-1",
          itemId: "item-2",
          description: "Next.js Web Application Development",
          hsnSac: "998314",
          quantity: 1,
          unit: "Project",
          rateInr: 45000,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Milestone web portal delivery (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Sent",
      createdAt: new Date(Date.now() - 1 * 3600000).toISOString(),
    },
    {
      id: "inv-2604",
      invoiceNumber: "INV-2604",
      customerId: "cust-3",
      invoiceDate: currentMonthPastOrToday(2),
      dueDate: relDate(10),
      taxType: "regular",
      lines: [
        {
          id: "line-2604-1",
          itemId: "item-1",
          description: "Brand Identity & Logo Design",
          hsnSac: "998391",
          quantity: 1,
          unit: "Project",
          rateInr: 25000,
          discountInr: 1500,
          gstSlab: 18,
        },
      ],
      notes: "Interstate IGST partially paid demo invoice.",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Sent",
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: "inv-2603",
      invoiceNumber: "INV-2603",
      customerId: "cust-4",
      invoiceDate: relDate(-27),
      dueDate: relDate(-12),
      taxType: "no_gst",
      lines: [
        {
          id: "line-2603-1",
          itemId: "item-6",
          description: "Educational Workshop Facilitation",
          hsnSac: "999293",
          quantity: 1,
          unit: "Days",
          rateInr: 12000,
          discountInr: 0,
          gstSlab: 0,
        },
      ],
      notes: "No-GST overdue demo invoice.",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Sent",
      createdAt: new Date(Date.now() - 27 * 86400000).toISOString(),
    },
    {
      id: "inv-2602",
      invoiceNumber: "INV-2602",
      customerId: "cust-2",
      invoiceDate: relDate(-35),
      dueDate: relDate(-20),
      taxType: "regular",
      lines: [
        {
          id: "line-2602-1",
          itemId: "item-4",
          description: "UI/UX Consulting & Wireframing",
          hsnSac: "998313",
          quantity: 5,
          unit: "Hrs",
          rateInr: 2000,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Settled in full (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Sent",
      createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
    },
    {
      id: "inv-2601",
      invoiceNumber: "INV-2601",
      customerId: "cust-6",
      invoiceDate: currentMonthPastOrToday(1),
      dueDate: relDate(14),
      taxType: "regular",
      lines: [
        {
          id: "line-2601-1",
          itemId: "item-5",
          description: "Print Brochure Layout (A4 Tri-fold)",
          hsnSac: "998912",
          quantity: 1,
          unit: "Nos",
          rateInr: 4500,
          discountInr: 0,
          gstSlab: 12,
        },
      ],
      notes: "Draft invoice awaiting review (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Draft",
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
  ];
}

export const SEED_INVOICES: Invoice[] = getSeedInvoices();

export function getSeedQuotes(): Quote[] {
  return [
    {
      id: "qt-2603",
      quoteNumber: "QT-2603",
      customerId: "cust-2",
      quoteDate: currentMonthPastOrToday(1),
      validTill: relDate(26),
      taxType: "regular",
      lines: [
        {
          id: "qline-2603-1",
          itemId: "item-2",
          description: "Next.js Web Application Development",
          hsnSac: "998314",
          quantity: 1,
          unit: "Project",
          rateInr: 45000,
          discountInr: 2000,
          gstSlab: 18,
        },
      ],
      notes: "Booking portal revamp proposal (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Accepted",
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "qt-2602",
      quoteNumber: "QT-2602",
      customerId: "cust-5",
      quoteDate: relDate(-12),
      validTill: relDate(18),
      taxType: "regular",
      lines: [
        {
          id: "qline-2602-1",
          itemId: "item-4",
          description: "UI/UX Consulting & Wireframing",
          hsnSac: "998313",
          quantity: 10,
          unit: "Hrs",
          rateInr: 1800,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Interstate IGST quote (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Sent",
      createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
    },
    {
      id: "qt-2601",
      quoteNumber: "QT-2601",
      customerId: "cust-6",
      quoteDate: relDate(-20),
      validTill: relDate(10),
      taxType: "regular",
      lines: [
        {
          id: "qline-2601-1",
          itemId: "item-5",
          description: "Print Brochure Layout (A4 Tri-fold)",
          hsnSac: "998912",
          quantity: 2,
          unit: "Nos",
          rateInr: 4500,
          discountInr: 0,
          gstSlab: 12,
        },
      ],
      notes: "Catalog design draft quote (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Draft",
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
  ];
}

export const SEED_QUOTES: Quote[] = getSeedQuotes();

export function getSeedCreditNotes(): CreditNote[] {
  return [
    {
      id: "cn-2601",
      creditNoteNumber: "CN-2601",
      invoiceId: "inv-2604",
      creditDate: currentMonthPastOrToday(0),
      reason: "Demo scope adjustment (issued credit note)",
      taxType: "regular",
      lines: [
        {
          id: "cnline-2601-1",
          itemId: "item-1",
          description: "Brand Identity & Logo Design",
          hsnSac: "998391",
          quantity: 1,
          unit: "Project",
          rateInr: 2000,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Issued credit note against INV-2604 (interstate IGST).",
      status: "Issued",
      createdAt: new Date().toISOString(),
    },
  ];
}

export const SEED_CREDIT_NOTES: CreditNote[] = getSeedCreditNotes();

export function getSeedRecurringTemplates(): RecurringTemplate[] {
  return [
    {
      id: "rec-1",
      name: "Malabar Spice — Monthly Cloud Maintenance",
      customerId: "cust-1",
      frequency: "Monthly",
      nextInvoiceDate: relDate(5),
      taxType: "regular",
      lines: [
        {
          id: "recline-1-1",
          itemId: "item-3",
          description: "Monthly Website & Cloud Maintenance",
          hsnSac: "998316",
          quantity: 1,
          unit: "Months",
          rateInr: 6500,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Recurring monthly retainer (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Active",
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    },
    {
      id: "rec-2",
      name: "Vembanad Eco Stays — Quarterly UI Review",
      customerId: "cust-2",
      frequency: "Quarterly",
      nextInvoiceDate: relDate(30),
      taxType: "regular",
      lines: [
        {
          id: "recline-2-1",
          itemId: "item-4",
          description: "UI/UX Consulting & Wireframing",
          hsnSac: "998313",
          quantity: 4,
          unit: "Hrs",
          rateInr: 1800,
          discountInr: 0,
          gstSlab: 18,
        },
      ],
      notes: "Paused quarterly template (demo).",
      terms: SEED_BUSINESS_PROFILE.invoiceTerms,
      status: "Paused",
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    },
  ];
}

export const SEED_RECURRING_TEMPLATES: RecurringTemplate[] =
  getSeedRecurringTemplates();

export function getSeedPayments(): Payment[] {
  return [
    {
      id: "pay-demo-1",
      invoiceId: "inv-2604",
      paymentDate: currentMonthPastOrToday(0),
      amountInr: 10000,
      mode: "UPI",
      note: "Advance UPI receipt (demo)",
      createdAt: new Date().toISOString(),
    },
    {
      id: "pay-demo-2",
      invoiceId: "inv-2602",
      paymentDate: relDate(-22),
      amountInr: 11800,
      mode: "Bank Transfer",
      note: "Full NEFT settlement (demo)",
      createdAt: new Date(Date.now() - 22 * 86400000).toISOString(),
    },
  ];
}

export const SEED_PAYMENTS: Payment[] = getSeedPayments();

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
