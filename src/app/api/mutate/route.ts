import { NextRequest, NextResponse } from "next/server";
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
  dbMarkInvoiceAsSent,
  dbUpdateBusinessProfile,
  dbUpdateCreditNote,
  dbUpdateInvoice,
  dbUpdateQuote,
  dbUpdateRecurringTemplate,
  getFullState,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body as {
      action: string;
      payload: Record<string, unknown>;
    };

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
      case "addInvoice":
        data = dbAddInvoice(payload as never);
        break;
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
      case "convertQuoteToInvoice":
        data = dbConvertQuoteToInvoice(String(payload.quoteId));
        break;
      case "addCreditNote":
        data = dbAddCreditNote(payload as never);
        break;
      case "updateCreditNote":
        dbUpdateCreditNote(String(payload.id), payload.cn as never);
        break;
      case "issueCreditNote":
        dbIssueCreditNote(String(payload.id));
        break;
      case "addRecurringTemplate":
        data = dbAddRecurringTemplate(payload as never);
        break;
      case "updateRecurringTemplate":
        dbUpdateRecurringTemplate(String(payload.id), payload.tpl as never);
        break;
      case "generateInvoiceFromTemplate":
        data = dbGenerateInvoiceFromTemplate(String(payload.templateId));
        break;
      case "addPayment":
        data = dbAddPayment(payload as never);
        break;
      case "deletePayment":
        dbDeletePayment(String(payload.paymentId));
        break;
      default:
        return NextResponse.json(
          { ok: false, error: `Unknown action: ${action}` },
          { status: 400 }
        );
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
