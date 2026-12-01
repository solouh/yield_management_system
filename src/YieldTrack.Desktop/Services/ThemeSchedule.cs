namespace YieldTrack.Desktop.Services;

/// <summary>
/// Night-shift schedule: dark from 19:30 until 07:00, based on the PC's local clock.
/// Pure logic so it can be unit tested without WPF.
/// </summary>
public static class ThemeSchedule
{
    public static readonly TimeSpan DarkStart = new(19, 30, 0);
    public static readonly TimeSpan LightStart = new(7, 0, 0);

    public static bool IsDarkAt(DateTime now)
    {
        var time = now.TimeOfDay;
        return time >= DarkStart || time < LightStart;
    }

    /// <summary>The next moment the automatic theme changes: 07:00 or 19:30.</summary>
    public static DateTime NextBoundary(DateTime now)
    {
        var time = now.TimeOfDay;
        if (time < LightStart)
        {
            return now.Date + LightStart;
        }

        if (time < DarkStart)
        {
            return now.Date + DarkStart;
        }

        return now.Date.AddDays(1) + LightStart;
    }
}
