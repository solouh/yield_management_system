using YieldTrack.Desktop.Services;

namespace YieldTrack.Tests;

public class ThemeScheduleTests
{
    [Theory]
    [InlineData(6, 59, true)]
    [InlineData(7, 0, false)]
    [InlineData(12, 0, false)]
    [InlineData(19, 29, false)]
    [InlineData(19, 30, true)]
    [InlineData(23, 59, true)]
    [InlineData(0, 0, true)]
    public void IsDarkAt_FollowsNightShiftWindow(int hour, int minute, bool expected)
    {
        var time = new DateTime(2026, 11, 29, hour, minute, 0);
        Assert.Equal(expected, ThemeSchedule.IsDarkAt(time));
    }

    [Fact]
    public void NextBoundary_FromNight_IsSevenAm()
    {
        var now = new DateTime(2026, 11, 29, 22, 15, 0);
        Assert.Equal(new DateTime(2026, 11, 30, 7, 0, 0), ThemeSchedule.NextBoundary(now));
    }

    [Fact]
    public void NextBoundary_FromEarlyMorning_IsSameDaySevenAm()
    {
        var now = new DateTime(2026, 11, 29, 3, 0, 0);
        Assert.Equal(new DateTime(2026, 11, 29, 7, 0, 0), ThemeSchedule.NextBoundary(now));
    }

    [Fact]
    public void NextBoundary_FromDay_IsSevenThirtyPm()
    {
        var now = new DateTime(2026, 11, 29, 9, 0, 0);
        Assert.Equal(new DateTime(2026, 11, 29, 19, 30, 0), ThemeSchedule.NextBoundary(now));
    }

    [Fact]
    public void NextBoundary_JustBeforeDarkStart_IsSameDay()
    {
        var now = new DateTime(2026, 11, 29, 19, 29, 59);
        Assert.Equal(new DateTime(2026, 11, 29, 19, 30, 0), ThemeSchedule.NextBoundary(now));
    }
}
