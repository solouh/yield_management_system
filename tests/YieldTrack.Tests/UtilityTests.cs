using YieldTrack.Core.Services;

namespace YieldTrack.Tests;

public class UtilityTests
{
    [Fact]
    public void BatchNumber_StartsAtOne()
    {
        Assert.Equal("B-2026-0001", BatchNumberGenerator.Next(2026, []));
    }

    [Theory]
    [InlineData(new[] { "B-2026-0001" }, "B-2026-0002")]
    [InlineData(new[] { "B-2026-0001", "B-2026-0012" }, "B-2026-0013")]
    [InlineData(new[] { "B-2025-0099", "B-2026-0004", "B-2026-0004" }, "B-2026-0005")]
    [InlineData(new[] { "B-2025-0100" }, "B-2026-0001")]
    public void BatchNumber_IncrementsHighestForYear(string[] existing, string expected)
    {
        Assert.Equal(expected, BatchNumberGenerator.Next(2026, existing));
    }

    [Fact]
    public void WeightUnits_ConvertRoundTrip()
    {
        var pounds = WeightUnits.FromKg(100m, WeightUnit.Pounds);
        var backToKg = WeightUnits.ToKg(pounds, WeightUnit.Pounds);

        Assert.Equal(220.46226218487758m, pounds);
        Assert.Equal(100m, Math.Round(backToKg, 6));
    }

    [Fact]
    public void WeightUnits_FormatWithSymbol()
    {
        Assert.EndsWith("kg", WeightUnits.Format(12.34m, WeightUnit.Kilograms));
        Assert.EndsWith("lb", WeightUnits.Format(12.34m, WeightUnit.Pounds));
        Assert.Equal(27.2m, Math.Round(WeightUnits.FromKg(12.34m, WeightUnit.Pounds), 1));
    }
}
