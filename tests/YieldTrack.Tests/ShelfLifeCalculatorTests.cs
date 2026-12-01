using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;

namespace YieldTrack.Tests;

public class ShelfLifeCalculatorTests
{
    private static readonly List<ShelfLifeRule> Rules =
    [
        new() { StorageType = StorageType.Fresh, Days = 7 },
        new() { CutName = "Offal", StorageType = StorageType.Fresh, Days = 3 },
        new() { AnimalKindId = 1, StorageType = StorageType.Fresh, Days = 10 },
        new() { AnimalKindId = 1, CutName = "Ham", StorageType = StorageType.Fresh, Days = 20 },
        new() { StorageType = StorageType.Frozen, Days = 180 }
    ];

    [Theory]
    [InlineData(1, "Ham", StorageType.Fresh, 20)]
    [InlineData(1, "ham", StorageType.Fresh, 20)]
    [InlineData(1, "Loin", StorageType.Fresh, 10)]
    [InlineData(2, "Offal", StorageType.Fresh, 3)]
    [InlineData(2, "Loin", StorageType.Fresh, 7)]
    [InlineData(2, "Ham", StorageType.Frozen, 180)]
    [InlineData(1, "Offal", StorageType.Frozen, 180)]
    public void ResolveDays_PrefersMostSpecificRule(int kindId, string cut, StorageType storage, int expected)
    {
        Assert.Equal(expected, ShelfLifeCalculator.ResolveDays(storage, kindId, cut, Rules));
    }

    [Fact]
    public void ResolveDays_FallsBackToDefaults()
    {
        Assert.Equal(7, ShelfLifeCalculator.ResolveDays(StorageType.Fresh, 99, "Unknown", []));
        Assert.Equal(180, ShelfLifeCalculator.ResolveDays(StorageType.Frozen, 99, "Unknown", []));
        Assert.Equal(30, ShelfLifeCalculator.ResolveDays(StorageType.Cured, 99, "Unknown", []));
    }

    [Fact]
    public void ResolveDays_IgnoresInactiveRules()
    {
        var inactive = new List<ShelfLifeRule>
        {
            new() { StorageType = StorageType.Fresh, Days = 1, IsActive = false }
        };

        Assert.Equal(7, ShelfLifeCalculator.ResolveDays(StorageType.Fresh, 1, "Ham", inactive));
    }

    [Fact]
    public void CalculateExpiry_AddsDaysToPackDate()
    {
        var expiry = ShelfLifeCalculator.CalculateExpiry(
            new DateTime(2026, 11, 1, 15, 30, 0),
            StorageType.Fresh,
            1,
            "Ham",
            Rules);

        Assert.Equal(new DateTime(2026, 11, 21), expiry);
    }
}
