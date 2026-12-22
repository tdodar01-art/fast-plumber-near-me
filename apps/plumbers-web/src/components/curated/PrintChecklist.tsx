"use client";
export default function PrintChecklist() {
  return (
    <button className="print-checklist" onClick={() => window.print()}>
      Print or save checklist
    </button>
  );
}
