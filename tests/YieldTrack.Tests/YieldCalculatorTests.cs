using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;

namespace YieldTrack.Tests;

public class YieldCalculatorTests
{
    private static Animal Animal(decimal live, decimal? carcass, params (decimal weight, int packages)[] cuts)
    {
        var animal = new Animal { LiveWeightKg = live, HotCarcassKg = carcass };
        foreach (var (weight, packages) in cuts)
        {
            animal.YieldLines.Add(new YieldLine { WeightKg = weight, Packages = packages });
        }

        return animal;
    }

    [Theory]
    [InlineData(50, 200, 25)]
    [InlineData(1, 3, 33.33)]
    [InlineData(5, 0, 0)]
    [InlineData(5, -2, 0)]
    public void Percent_ComputesRoundedShare(decimal part, decimal whole, decimal expected)
    {
        Assert.Equal(expected, YieldCalculator.Percent(part, whole));
    }

    [Fact]
    public void Summarize_ComputesBatchTotals()
    {
        var animals = new[]
        {
            Animal(120m, 90m, (30m, 4), (20m, 3)),
            Animal(100m, 80m, (25m, 2))
        };

        var summary = YieldCalculator.Summarize(animals);

        Assert.Equal(2, summary.AnimalCount);
        Assert.Equal(220m, summary.LiveWeightKg);
        Assert.Equal(170m, summary.CarcassWeightKg);
        Assert.Equal(75m, summary.CutWeightKg);
        Assert.Equal(9, summary.Packages);
        Assert.Equal(77.27m, summary.CarcassYieldPct);
        Assert.Equal(44.12m, summary.CutYieldPct);
        Assert.Equal(95m, summary.WasteWeightKg);
        Assert.Equal(55.88m, summary.WastePct);
    }

    [Fact]
    public void AnimalYields_ReturnNullWithoutCarcassWeight()
    {
        var animal = Animal(100m, null, (10m, 1));

        Assert.Null(YieldCalculator.CarcassYield(animal));
        Assert.Null(YieldCalculator.CutYield(animal));
        Assert.Equal(10m, YieldCalculator.CutWeight(animal));
    }

    [Fact]
    public void AnimalYields_ComputeFromLiveAndCarcass()
    {
        var animal = Animal(100m, 60m, (30m, 2));

        Assert.Equal(60m, YieldCalculator.CarcassYield(animal));
        Assert.Equal(50m, YieldCalculator.CutYield(animal));
    }
}
