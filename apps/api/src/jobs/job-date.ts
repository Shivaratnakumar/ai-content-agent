export function getISTDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const getPart = (type: string) =>
    parts.find(part => part.type === type)?.value;

  return [
    getPart("year"),
    getPart("month"),
    getPart("day")
  ].join("-");
}