using YieldTrack.Core.Entities;

namespace YieldTrack.Core.Services;

public static class ShelfLifeCalculator
{
    public static int DefaultDays(StorageType storage) => storage switch
    {
        StorageType.Fresh => 7,
        StorageType.Frozen => 180,
        StorageType.Cured => 30,
        _ => 7
    };

    /// <summary>
    /// Picks the most specific active rule: kind + cut, then kind, then cut, then a global rule.
    /// Falls back to sensible defaults when no rule matches.
    /// </summary>
    public static int ResolveDays(
        StorageType storage,
        int? animalKindId,
        string? cutName,
        IEnumerable<ShelfLifeRule> rules)
    {
        var match = rules
            .Where(rule => rule.IsActive && rule.StorageType == storage)
            .Where(rule => rule.AnimalKindId is null || rule.AnimalKindId == animalKindId)
            .Where(rule => string.IsNullOrWhiteSpace(rule.CutName) ||
                           string.Equals(rule.CutName.Trim(), cutName?.Trim(), StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(rule => (rule.AnimalKindId.HasValue ? 2 : 0) +
                                       (string.IsNullOrWhiteSpace(rule.CutName) ? 0 : 1))
            .ThenBy(rule => rule.Days)
            .FirstOrDefault();

        return match?.Days ?? DefaultDays(storage);
    }

    public static DateTime CalculateExpiry(
        DateTime packDate,
        StorageType storage,
        int? animalKindId,
        string? cutName,
        IEnumerable<ShelfLifeRule> rules)
    {
        var days = ResolveDays(storage, animalKindId, cutName, rules);
        return packDate.Date.AddDays(Math.Max(0, days));
    }
}
