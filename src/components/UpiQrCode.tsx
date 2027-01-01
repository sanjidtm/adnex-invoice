"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface UpiQrCodeProps {
  upiId: string;
  payeeName: string;
  amountRupees: number;
  invoiceNumber: string;
}

export function UpiQrCode({
  upiId,
  payeeName,
  amountRupees,
  invoiceNumber,
}: UpiQrCodeProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  const cleanUpi = upiId.trim() || "adnexdemo@demoupi";
  const upiUri = `upi://pay?pa=${encodeURIComponent(
    cleanUpi
  )}&pn=${encodeURIComponent(payeeName || "ADNEX Demo Studio")}&am=${amountRupees.toFixed(
    2
  )}&cu=INR&tn=${encodeURIComponent(invoiceNumber)}`;

  useEffect(() => {
    let active = true;
    QRCode.toString(upiUri, {
      type: "svg",
      margin: 1,
      width: 112,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  return (
    <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-center">
      {svgMarkup ? (
        <div
          className="h-24 w-24 overflow-hidden rounded bg-white p-1 border border-slate-200 [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
          aria-label={`Demo UPI QR code for ${invoiceNumber}`}
        />
      ) : (
        <div className="flex h-24 w-24 items-center justify-center rounded border border-slate-200 bg-white text-[10px] text-slate-400">
          Generating QR…
        </div>
      )}
      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
        Scan to Pay (Demo UPI)
      </p>
      <p className="font-mono text-[10px] text-slate-600">{cleanUpi}</p>
      <p className="text-[9px] text-slate-400">Demo UPI ID • No real payment</p>
    </div>
  );
}
