// School licence prices. A school buys reader seats for the whole school, not
// per classroom: the seats are shared by every grade, group and teacher, and
// teachers never use one. Amounts are integer céntimos of final prices (IGV
// included). Pure functions shared by /planes, /colegios, the payment preview,
// the billing laboratory and the tests; the catalogue is offers.json.

export const schoolMonthlyId = "school-reader-month";
export const schoolAnnualId = "school-reader-year";

/** The monthly and the school-year offers of the catalogue. */
export function schoolOffers(offers) {
  const monthly = offers.find((offer) => offer.id === schoolMonthlyId);
  const annual = offers.find((offer) => offer.id === schoolAnnualId);
  if (!monthly || !annual) throw new Error("school_offers_missing");
  return { monthly, annual };
}

/** A whole number of readers the offer can quote (the minimum applies later). */
export function validReaders(offer, readers) {
  return (
    Number.isSafeInteger(readers) &&
    readers >= 1 &&
    readers <= offer.maximumSeats
  );
}

/** Seats billed for `readers` readers: never fewer than the contract minimum. */
export function billedSeats(offer, readers) {
  return Math.max(offer.minimumSeats ?? 1, readers);
}

/**
 * Price of one period: a month for the monthly offer, the school year
 * (March to December) for the annual one. Annual tiers are graduated: readers
 * 1–100 pay the first tier, 101–300 the second and the rest the third, so one
 * more reader never lowers the total.
 */
export function schoolPriceMinor(offer, readers) {
  const seats = billedSeats(offer, readers);
  if (!offer.tiers) return seats * offer.unitPriceMinor;
  return tierTotal(offer.tiers, seats);
}

function tierTotal(tiers, seats, cap = Infinity) {
  let total = 0;
  let from = 0;
  for (const tier of tiers) {
    const to = tier.upTo ?? Infinity;
    if (seats > from)
      total +=
        (Math.min(seats, to) - from) * Math.min(tier.unitPriceMinor, cap);
    from = to;
  }
  return total;
}

/**
 * The annual tiers with their first and last reader (`to` is null at the end).
 * @param {{ tiers: { upTo: number | null; unitPriceMinor: number }[] }} annual
 */
export function annualTiers(annual) {
  let from = 1;
  return annual.tiers.map((tier) => {
    const row = { from, to: tier.upTo, unitPriceMinor: tier.unitPriceMinor };
    from = (tier.upTo ?? 0) + 1;
    return row;
  });
}

/** One quote: billed seats, total and average price per billed reader. */
export function schoolQuote(offer, readers) {
  const seats = billedSeats(offer, readers);
  const totalMinor = schoolPriceMinor(offer, seats);
  return {
    readers,
    seats,
    minimumApplied: seats > readers,
    totalMinor,
    perReaderMinor: Math.round(totalMinor / seats),
  };
}

/** What the school year costs paying the monthly offer every month of it. */
export function schoolYearOnMonthlyMinor(offers, readers) {
  const { monthly, annual } = schoolOffers(offers);
  return schoolPriceMinor(monthly, readers) * annual.schoolYear.months;
}

const limaCalendar = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "numeric",
});

function limaYearMonth(at) {
  const parts = limaCalendar.formatToParts(at);
  return {
    month: Number(parts.find(({ type }) => type === "month")?.value),
    year: Number(parts.find(({ type }) => type === "year")?.value),
  };
}

/** Start and exclusive end of a school-year term at Peru's local midnight. */
export function schoolYearTerm(annual, at) {
  const { firstMonth, lastMonth } = annual.schoolYear;
  const { month, year } = limaYearMonth(at);
  const schoolYear = month > lastMonth ? year + 1 : year;
  const opens = Date.UTC(schoolYear, firstMonth - 1, 1, 5);
  return {
    startsAt: Math.max(opens, at),
    endsAt: Date.UTC(schoolYear, lastMonth, 1, 5),
  };
}

/**
 * Months of the school year still to run from calendar month `month` (1–12),
 * counting that one. Before the year starts, all of its months.
 */
export function schoolMonthsFrom(annual, month) {
  const { firstMonth, lastMonth } = annual.schoolYear;
  if (month < firstMonth) return lastMonth - firstMonth + 1;
  return Math.max(0, lastMonth - month + 1);
}

/** Months of the school year still to run on the instant `at`, in Lima. */
export function remainingSchoolMonths(annual, at) {
  return schoolMonthsFrom(annual, limaYearMonth(at).month);
}

/**
 * Readers added in calendar month `month` after buying the school year: the
 * monthly price for each remaining month, capped at the annual tier of each
 * additional reader. Existing seats were already paid for.
 */
export function seatFromMonthPriceMinor(
  offers,
  month,
  readers = 1,
  currentSeats = 0,
) {
  const { annual, monthly } = schoolOffers(offers);
  const cap = schoolMonthsFrom(annual, month) * monthly.unitPriceMinor;
  return (
    tierTotal(annual.tiers, currentSeats + readers, cap) -
    tierTotal(annual.tiers, currentSeats, cap)
  );
}

/** The same price for readers added on the instant `at` (Lima). */
export function midYearSeatPriceMinor(offers, at, readers = 1) {
  return seatFromMonthPriceMinor(offers, limaYearMonth(at).month, readers);
}
