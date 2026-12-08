// Date and coordinate text used by more than one panel.

const format = (value: Date | string, options: Intl.DateTimeFormatOptions) => new Date(value).toLocaleString("en-US", options);

/** "Mar 4" */
export const shortDate = (value: Date | string) => format(value, { month: "short", day: "numeric" });

/** "Mar 4, 2026" */
export const fullDate = (value: Date | string) => format(value, { month: "short", day: "numeric", year: "numeric" });

/** "02:15 PM", in the device's time zone. */
export const clockTime = (value: Date | string) => format(value, { hour: "2-digit", minute: "2-digit" });

/** "March 4, 2026 at 02:15 PM" */
export const longDateTime = (value: Date | string) =>
  format(value, { month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** "33.9 degS, 16.9 degE" */
export const coordinates = (latitude: number, longitude: number) =>
  `${Math.abs(latitude).toFixed(1)}°${latitude < 0 ? "S" : "N"}, ${Math.abs(longitude).toFixed(1)}°${longitude < 0 ? "W" : "E"}`;
