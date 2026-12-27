const catalogKeys = [
  "public-catalog", "public-genres", "movie-suggestions", "schedule-filter-options",
  "quickbook", "quickbook-cinemas", "quickbook-movie", "quickbook-times",
  "cinemas", "booking-cinemas", "booking-movie", "booking-showtime",
  "checkout-combos", "seatmap",
];

export function invalidatePublicCatalog(client) {
  return Promise.all(catalogKeys.map(key => client.invalidateQueries({ queryKey: [key] })));
}
