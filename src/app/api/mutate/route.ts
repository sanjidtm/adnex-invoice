import { NextRequest, NextResponse } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import {
  dbAddCreditNote,
  dbAddCustomer,
  dbAddExpense,
  dbAddExpenseCategory,
  dbAddInvoice,
  dbAddItem,
  dbAddMoneyAccount,
  dbAddOtherIncome,
  dbAddPayment,
  dbAddQuote,
  dbAddRecurringExpense,
  dbAddRecurringTemplate,
  dbAddTransfer,
  dbConvertQuoteToInvoice,
  dbDeleteExpense,
  dbDeleteExpenseCategory,
  dbDeleteMoneyAccount,
  dbDeleteOtherIncome,
  dbDeletePayment,
  dbDeleteRecurringExpense,
  dbDeleteTransfer,
  dbGenerateInvoiceFromTemplate,
  dbIssueCreditNote,
  dbLogActivity,
  dbMarkInvoiceAsSent,
  dbRecordRecurringExpense,
  dbSkipRecurringExpenseCycle,
  dbUpdateBusinessProfile,
  dbUpdateCreditNote,
  dbUpdateExpense,
  dbUpdateExpenseCategory,
  dbUpdateInvoice,
  dbUpdateMoneyAccount,
  dbUpdateOtherIncome,
  dbUpdatePaymentAccount,
  dbUpdateQuote,
  dbUpdateRecurringExpense,
  dbUpdateRecurringTemplate,
  dbUpdateTransfer,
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
  addExpenseCategory: ["Owner", "Admin"],
  updateExpenseCategory: ["Owner", "Admin"],
  deleteExpenseCategory: ["Owner", "Admin"],
  addExpense: ["Owner", "Admin"],
  updateExpense: ["Owner", "Admin"],
  deleteExpense: ["Owner", "Admin"],
  addOtherIncome: ["Owner", "Admin"],
  updateOtherIncome: ["Owner", "Admin"],
  deleteOtherIncome: ["Owner", "Admin"],
  addMoneyAccount: ["Owner", "Admin"],
  updateMoneyAccount: ["Owner", "Admin"],
  deleteMoneyAccount: ["Owner", "Admin"],
  updatePaymentAccount: ["Owner", "Admin"],
  addTransfer: ["Owner", "Admin"],
  updateTransfer: ["Owner", "Admin"],
  deleteTransfer: ["Owner", "Admin"],
  addRecurringExpense: ["Owner", "Admin"],
  updateRecurringExpense: ["Owner", "Admin"],
  deleteRecurringExpense: ["Owner", "Admin"],
  recordRecurringExpense: ["Owner", "Admin"],
  skipRecurringExpenseCycle: ["Owner", "Admin"],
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
      case "addExpenseCategory": {
        const cat = dbAddExpenseCategory(String(payload.name ?? ""));
        data = cat;
        dbLogActivity(
          user,
          "expense_category_created",
          `Added expense category "${cat.name}"`
        );
        break;
      }
      case "updateExpenseCategory": {
        const cat = dbUpdateExpenseCategory(String(payload.id), {
          name: payload.name !== undefined ? String(payload.name) : undefined,
          isActive:
            payload.isActive !== undefined
              ? Boolean(payload.isActive)
              : undefined,
        });
        data = cat;
        dbLogActivity(
          user,
          "expense_category_updated",
          `Updated expense category "${cat.name}" (${cat.isActive ? "Active" : "Inactive"})`
        );
        break;
      }
      case "deleteExpenseCategory": {
        const deleted = dbDeleteExpenseCategory(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "expense_category_deleted",
          `Deleted expense category "${deleted.name}"`
        );
        break;
      }
      case "addExpense": {
        const exp = dbAddExpense(payload as never);
        data = exp;
        dbLogActivity(
          user,
          "expense_created",
          `Added expense ₹${exp.amountInr} on ${exp.expenseDate}${exp.vendorName ? ` (${exp.vendorName})` : ""}`
        );
        break;
      }
      case "updateExpense": {
        const exp = dbUpdateExpense(String(payload.id), payload.expense as never);
        data = exp;
        dbLogActivity(
          user,
          "expense_updated",
          `Updated expense ₹${exp.amountInr} on ${exp.expenseDate}${exp.vendorName ? ` (${exp.vendorName})` : ""}`
        );
        break;
      }
      case "deleteExpense": {
        const deleted = dbDeleteExpense(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "expense_deleted",
          `Deleted expense ₹${deleted.amountInr} on ${deleted.expenseDate}${deleted.vendorName ? ` (${deleted.vendorName})` : ""}`
        );
        break;
      }
      case "addOtherIncome": {
        const inc = dbAddOtherIncome(payload as never);
        data = inc;
        dbLogActivity(
          user,
          "other_income_created",
          `Added other income ₹${inc.amountInr} (${inc.category}) on ${inc.incomeDate}`
        );
        break;
      }
      case "updateOtherIncome": {
        const inc = dbUpdateOtherIncome(String(payload.id), payload.income as never);
        data = inc;
        dbLogActivity(
          user,
          "other_income_updated",
          `Updated other income ₹${inc.amountInr} (${inc.category}) on ${inc.incomeDate}`
        );
        break;
      }
      case "deleteOtherIncome": {
        const deleted = dbDeleteOtherIncome(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "other_income_deleted",
          `Deleted other income ₹${deleted.amountInr} (${deleted.category}) on ${deleted.incomeDate}`
        );
        break;
      }
      case "addMoneyAccount": {
        const acc = dbAddMoneyAccount(payload as never);
        data = acc;
        dbLogActivity(
          user,
          "account_created",
          `Added account "${acc.name}" (${acc.type}, opening ₹${acc.openingBalanceInr})`
        );
        break;
      }
      case "updateMoneyAccount": {
        const acc = dbUpdateMoneyAccount(
          String(payload.id),
          (payload.updates ?? payload) as never
        );
        data = acc;
        dbLogActivity(
          user,
          "account_updated",
          `Updated account "${acc.name}" (${acc.isActive ? "Active" : "Inactive"})`
        );
        break;
      }
      case "deleteMoneyAccount": {
        const deleted = dbDeleteMoneyAccount(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "account_deleted",
          `Deleted account "${deleted.name}"`
        );
        break;
      }
      case "updatePaymentAccount": {
        dbUpdatePaymentAccount(
          String(payload.paymentId),
          String(payload.accountId)
        );
        dbLogActivity(
          user,
          "payment_account_updated",
          `Moved payment ${String(payload.paymentId)} to account ${String(
            payload.accountId
          )}`
        );
        break;
      }
      case "addTransfer": {
        const tr = dbAddTransfer(payload as never);
        data = tr;
        dbLogActivity(
          user,
          "transfer_created",
          `Transferred ₹${tr.amountInr} on ${tr.transferDate} (${tr.fromAccountId} → ${tr.toAccountId})`
        );
        break;
      }
      case "updateTransfer": {
        const tr = dbUpdateTransfer(
          String(payload.id),
          payload.transfer as never
        );
        data = tr;
        dbLogActivity(
          user,
          "transfer_updated",
          `Updated transfer ₹${tr.amountInr} on ${tr.transferDate}`
        );
        break;
      }
      case "deleteTransfer": {
        const deleted = dbDeleteTransfer(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "transfer_deleted",
          `Deleted transfer ₹${deleted.amountInr} on ${deleted.transferDate}`
        );
        break;
      }
      case "addRecurringExpense": {
        const tpl = dbAddRecurringExpense(payload as never);
        data = tpl;
        dbLogActivity(
          user,
          "recurring_expense_created",
          `Created recurring expense "${tpl.name}" (₹${tpl.amountInr}, ${tpl.frequency})`
        );
        break;
      }
      case "updateRecurringExpense": {
        const tpl = dbUpdateRecurringExpense(
          String(payload.id),
          payload.template as never
        );
        data = tpl;
        dbLogActivity(
          user,
          "recurring_expense_updated",
          `Updated recurring expense "${tpl.name}" (${tpl.status})`
        );
        break;
      }
      case "deleteRecurringExpense": {
        const deleted = dbDeleteRecurringExpense(String(payload.id));
        data = deleted;
        dbLogActivity(
          user,
          "recurring_expense_deleted",
          `Deleted recurring expense "${deleted.name}"`
        );
        break;
      }
      case "recordRecurringExpense": {
        const res = dbRecordRecurringExpense(
          String(payload.templateId),
          payload.overrides as never
        );
        data = res;
        dbLogActivity(
          user,
          "recurring_expense_recorded",
          `Recorded recurring expense ₹${res.expense.amountInr} on ${res.expense.expenseDate} (next due: ${res.nextDueDate})`
        );
        break;
      }
      case "skipRecurringExpenseCycle": {
        const res = dbSkipRecurringExpenseCycle(
          String(payload.templateId),
          payload.expectedDueDate
            ? String(payload.expectedDueDate)
            : undefined
        );
        data = res;
        dbLogActivity(
          user,
          "recurring_expense_skipped",
          `Skipped recurring expense "${res.name}" cycle (next due: ${res.nextDueDate})`
        );
        break;
      }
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
