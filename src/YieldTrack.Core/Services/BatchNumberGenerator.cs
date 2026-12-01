namespace YieldTrack.Core.Services;

public static class BatchNumberGenerator
{
    public static string Next(int year, IEnumerable<string> existingNumbers)
    {
        var prefix = $"B-{year}-";
        var highest = existingNumbers
            .Where(number => number.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            .Select(number => int.TryParse(number[prefix.Length..], out var value) ? value : 0)
            .DefaultIfEmpty(0)
            .Max();

        return $"{prefix}{highest + 1:D4}";
    }
}
