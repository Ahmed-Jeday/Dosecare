export function medicineIdFromQrValue(value) {
  const match = String(value ?? "")
    .trim()
    .match(/^(?:dosecare:\/\/med\/)?(MED-[A-Z0-9-]+)$/i);
  return match ? match[1].toUpperCase() : "";
}
