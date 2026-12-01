namespace YieldTrack.Core.Services;

public enum WeightUnit
{
    Kilograms = 0,
    Pounds = 1
}

public static class WeightUnits
{
    public const decimal PoundsPerKilogram = 2.2046226218487758m;
    private static readonly string[] Symbols = ["kg", "lb"];

    public static string Symbol(WeightUnit unit) => Symbols[(int)unit];

    public static string Name(WeightUnit unit) => unit == WeightUnit.Pounds ? "Pounds (lb)" : "Kilograms (kg)";

    public static decimal FromKg(decimal kilograms, WeightUnit unit) =>
        unit == WeightUnit.Pounds ? kilograms * PoundsPerKilogram : kilograms;

    public static decimal ToKg(decimal value, WeightUnit unit) =>
        unit == WeightUnit.Pounds ? value / PoundsPerKilogram : value;

    public static string Format(decimal kilograms, WeightUnit unit, int decimals = 1)
    {
        var value = Math.Round(FromKg(kilograms, unit), decimals, MidpointRounding.AwayFromZero);
        return $"{value.ToString($"N{decimals}")} {Symbol(unit)}";
    }

    public static string FormatNumber(decimal kilograms, WeightUnit unit, int decimals = 1)
    {
        var value = Math.Round(FromKg(kilograms, unit), decimals, MidpointRounding.AwayFromZero);
        return value.ToString($"N{decimals}");
    }
}
