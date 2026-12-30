interface StatGroup {
  filters: Array<{ disabled?: boolean }>;
  disabled?: boolean;
}

/** Returns a copy of a search without its disabled stat filters, so that the site gets no more filters than it needs. */
export function withEnabledStats<T extends { query: { stats: StatGroup[] } }>(
  body: T,
): T {
  const stats = body.query.stats
    .filter((group) => !group.disabled)
    .map((group) => ({
      ...group,
      filters: group.filters.filter((stat) => !stat.disabled),
    }))
    .filter((group, index) => index === 0 || group.filters.length > 0);
  return { ...body, query: { ...body.query, stats } };
}
