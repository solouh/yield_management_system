using YieldTrack.Core.Entities;

namespace YieldTrack.Core.Services;

public sealed record YieldSummary(
    int AnimalCount,
    decimal LiveWeightKg,
    decimal CarcassWeightKg,
    decimal CutWeightKg,
    int Packages)
{
    public decimal CarcassYieldPct => YieldCalculator.Percent(CarcassWeightKg, LiveWeightKg);
    public decimal CutYieldPct => YieldCalculator.Percent(CutWeightKg, CarcassWeightKg);
    public decimal WasteWeightKg => Math.Max(0m, CarcassWeightKg - CutWeightKg);
    public decimal WastePct => YieldCalculator.Percent(WasteWeightKg, CarcassWeightKg);
}

public static class YieldCalculator
{
    public const int DefaultDecimals = 2;

    public static decimal Percent(decimal part, decimal whole)
    {
        if (whole <= 0m)
        {
            return 0m;
        }

        return Math.Round(part / whole * 100m, DefaultDecimals, MidpointRounding.AwayFromZero);
    }

    public static decimal Round(decimal value, int decimals = DefaultDecimals) =>
        Math.Round(value, decimals, MidpointRounding.AwayFromZero);

    public static decimal CutWeight(Animal animal) =>
        animal.YieldLines.Sum(line => line.WeightKg);

    public static decimal? CarcassYield(Animal animal) =>
        animal.HotCarcassKg is > 0m ? Percent(animal.HotCarcassKg.Value, animal.LiveWeightKg) : null;

    public static decimal? CutYield(Animal animal) =>
        animal.HotCarcassKg is > 0m ? Percent(CutWeight(animal), animal.HotCarcassKg.Value) : null;

    public static YieldSummary Summarize(IEnumerable<Animal> animals)
    {
        var list = animals.ToList();
        var live = list.Sum(a => a.LiveWeightKg);
        var carcass = list.Sum(a => a.HotCarcassKg ?? 0m);
        var cuts = list.Sum(CutWeight);
        var packages = list.Sum(a => a.YieldLines.Sum(l => l.Packages));

        return new YieldSummary(list.Count, live, carcass, cuts, packages);
    }
}
