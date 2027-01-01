import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  dbAddCreditNote,
  dbAddCustomer,
  dbAddInvoice,
  dbAddItem,
  dbAddPayment,
  dbAddQuote,
  dbAddRecurringTemplate,
  dbConvertQuoteToInvoice,
  dbDeletePayment,
  dbGenerateInvoiceFromTemplate,
  dbIssueCreditNote,
  dbLogActivity,
  dbMarkInvoiceAsSent,
  dbUpdateBusinessProfile,
  dbUpdateCreditNote,
  dbUpdateInvoice,
  dbUpdateQuote,
  dbUpdateRecurringTemplate,
  getFullState,
} from "@/lib/db";
import { UserRole } from "@/types/invoice";

export const dynamic = "force-dynamic";

const ACTION_ROLES: Record<string, UserRole[]> = {
  updateBusinessProfile: ["Owner", "Admin"],
  addCustomer: ["Owner", "Admin", "Cashier"],
  addItem: ["Owner", "Admin", "Cashier"],
  addInvoice: ["Owner", "Admin", "Cashier"],
  updateInvoice: ["Owner", "Admin", "Cashier"],
  markInvoiceAsSent: ["Owner", "Admin", "Cashier"],
  addQuote: ["Owner", "Admin", "Cashier"],
  updateQuote: ["Owner", "Admin", "Cashier"],
  convertQuoteToInvoice: ["Owner", "Admin", "Cashier"],
  addCreditNote: ["Owner", "Admin"],
  updateCreditNote: ["Owner", "Admin"],
  issueCreditNote: ["Owner", "Admin"],
  addRecurringTemplate: ["Owner", "Admin"],
  updateRecurringTemplate: ["Owner", "Admin"],
  generateInvoiceFromTemplate: ["Owner", "Admin"],
  addPayment: ["Owner", "Admin", "Cashier"],
  deletePayment: ["Owner", "Admin"],
};

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  try {
    const body = await req.json();
    const { action, payload } = body as {
      action: string;
      payload: Record<string, unknown>;
    };

    const allowedRoles = ACTION_ROLES[action];
    if (!allowedRoles) {
      return NextResponse.json(
        { ok: false, error: `Unknown action: ${action}` },
        { status: 400 }
      );
    }
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Forbidden: ${user.role} cannot perform "${action}".`,
        },
        { status: 403 }
      );
    }

    let data: unknown = null;

    switch (action) {
      case "updateBusinessProfile":
        dbUpdateBusinessProfile(payload as never);
        break;
      case "addCustomer":
        data = dbAddCustomer(payload as never);
        break;
      case "addItem":
        data = dbAddItem(payload as never);
        break;
      case "addInvoice": {
        const inv = dbAddInvoice(payload as never);
        data = inv;
        dbLogActivity(
          user,
          "invoice_created",
          `Created invoice ${inv.invoiceNumber} (${inv.status})`
        );
        break;
      }
      case "updateInvoice":
        dbUpdateInvoice(String(payload.id), payload.invoice as never);
        break;
      case "markInvoiceAsSent":
        dbMarkInvoiceAsSent(String(payload.id));
        break;
      case "addQuote":
        data = dbAddQuote(payload as never);
        break;
      case "updateQuote":
        dbUpdateQuote(String(payload.id), payload.quote as never);
        break;
      case "convertQuoteToInvoice": {
        const inv = dbConvertQuoteToInvoice(String(payload.quoteId));
        data = inv;
        dbLogActivity(
          user,
          "invoice_created",
          `Converted quote to invoice ${inv.invoiceNumber}`
        );
        break;
      }
      case "addCreditNote": {
        const cn = dbAddCreditNote(payload as never);
        data = cn;
        if (cn.status === "Issued") {
          dbLogActivity(
            user,
            "credit_note_issued",
            `Issued credit note ${cn.creditNoteNumber}`
          );
        }
        break;
      }
      case "updateCreditNote": {
        dbUpdateCreditNote(String(payload.id), payload.cn as never);
        const cnPayload = payload.cn as {
          creditNoteNumber?: string;
          status?: string;
        };
        if (cnPayload?.status === "Issued") {
          dbLogActivity(
            user,
            "credit_note_issued",
            `Issued credit note ${cnPayload.creditNoteNumber ?? payload.id}`
          );
        }
        break;
      }
      case "issueCreditNote":
        dbIssueCreditNote(String(payload.id));
        dbLogActivity(
          user,
          "credit_note_issued",
          `Issued credit note ${String(payload.id)}`
        );
        break;
      case "addRecurringTemplate":
        data = dbAddRecurringTemplate(payload as never);
        break;
      case "updateRecurringTemplate":
        dbUpdateRecurringTemplate(String(payload.id), payload.tpl as never);
        break;
      case "generateInvoiceFromTemplate": {
        const inv = dbGenerateInvoiceFromTemplate(String(payload.templateId));
        data = inv;
        dbLogActivity(
          user,
          "invoice_created",
          `Generated recurring invoice ${inv.invoiceNumber}`
        );
        break;
      }
      case "addPayment": {
        const pay = dbAddPayment(payload as never);
        data = pay;
        dbLogActivity(
          user,
          "payment_recorded",
          `Recorded ₹${pay.amountInr} (${pay.mode}) for invoice ${pay.invoiceId}`
        );
        break;
      }
      case "deletePayment":
        dbDeletePayment(String(payload.paymentId));
        break;
    }

    const state = getFullState();
    return NextResponse.json(
      { ok: true, data, state },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database operation failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
