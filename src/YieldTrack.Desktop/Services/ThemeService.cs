using System.Windows;
using System.Windows.Media;
using System.Windows.Threading;
using SkiaSharp;

namespace YieldTrack.Desktop.Services;

/// <summary>
/// Applies the light or dark palette, follows the 19:30 / 07:00 schedule and
/// handles the header toggle's temporary override.
/// </summary>
public sealed class ThemeService
{
    private const string LightPaletteSource = "Theme.Light.xaml";
    private const string DarkPaletteSource = "Theme.Dark.xaml";

    private static readonly Uri LightPaletteUri =
        new("pack://application:,,,/YieldTrack.Desktop;component/Resources/Theme.Light.xaml");

    private static readonly Uri DarkPaletteUri =
        new("pack://application:,,,/YieldTrack.Desktop;component/Resources/Theme.Dark.xaml");

    private readonly DispatcherTimer _timer;
    private ResourceDictionary? _lightPalette;
    private ResourceDictionary? _darkPalette;
    private DateTime? _overrideUntil;
    private bool _manualDark;

    public ThemeService()
    {
        _timer = new DispatcherTimer(DispatcherPriority.Background)
        {
            Interval = TimeSpan.FromSeconds(30)
        };
        _timer.Tick += (_, _) => EvaluateSchedule();
    }

    public bool AutoEnabled { get; private set; } = true;

    public bool IsDark { get; private set; }

    /// <summary>Raised after the palette (or the schedule state) changes.</summary>
    public event EventHandler<EventArgs>? Changed;

    public string Tooltip
    {
        get
        {
            if (!AutoEnabled)
            {
                return IsDark
                    ? "Dark mode · automatic schedule off"
                    : "Light mode · automatic schedule off";
            }

            if (_overrideUntil is DateTime until)
            {
                return IsDark
                    ? $"Dark mode · manual switch until {until:HH:mm}"
                    : $"Light mode · manual switch until {until:HH:mm}";
            }

            return IsDark
                ? "Dark mode · automatic, light again at 07:00"
                : "Light mode · automatic, dark at 19:30";
        }
    }

    public void Initialize(bool autoEnabled, bool manualDark)
    {
        AutoEnabled = autoEnabled;
        _manualDark = manualDark;

        var dark = AutoEnabled ? ThemeSchedule.IsDarkAt(DateTime.Now) : manualDark;
        Apply(dark, force: true);

        if (AutoEnabled)
        {
            _timer.Start();
        }
    }

    /// <summary>Header toggle: switches now and, in automatic mode, until the next boundary.</summary>
    public void Toggle()
    {
        var now = DateTime.Now;
        _manualDark = !IsDark;

        if (AutoEnabled)
        {
            _overrideUntil = ThemeSchedule.NextBoundary(now);
        }

        Apply(_manualDark, force: true);
        _ = AppServices.Settings.SaveDarkThemeAsync(_manualDark);
    }

    public void SetAuto(bool enabled)
    {
        AutoEnabled = enabled;

        if (enabled)
        {
            _overrideUntil = null;
            _timer.Start();
            Apply(ThemeSchedule.IsDarkAt(DateTime.Now), force: true);
        }
        else
        {
            _timer.Stop();
            _manualDark = IsDark;
            _ = AppServices.Settings.SaveDarkThemeAsync(_manualDark);
            Apply(IsDark, force: true);
        }

        _ = AppServices.Settings.SaveAutoDarkModeAsync(enabled);
    }

    private void EvaluateSchedule()
    {
        if (!AutoEnabled)
        {
            return;
        }

        var overrideEnded = false;
        if (_overrideUntil is DateTime until && DateTime.Now >= until)
        {
            _overrideUntil = null;
            overrideEnded = true;
        }

        var dark = _overrideUntil is not null
            ? _manualDark
            : ThemeSchedule.IsDarkAt(DateTime.Now);

        Apply(dark, force: false);

        if (overrideEnded)
        {
            // The palette may be unchanged, but the header tooltip is now different.
            Changed?.Invoke(this, EventArgs.Empty);
        }
    }

    private void Apply(bool dark, bool force)
    {
        if (!force && dark == IsDark)
        {
            return;
        }

        IsDark = dark;
        SwapPalette(dark);
        Changed?.Invoke(this, EventArgs.Empty);
    }

    private void SwapPalette(bool dark)
    {
        var application = Application.Current;
        if (application is null)
        {
            return;
        }

        var palette = dark
            ? _darkPalette ??= LoadPalette(DarkPaletteUri)
            : _lightPalette ??= LoadPalette(LightPaletteUri);

        var merged = application.Resources.MergedDictionaries;
        for (var index = 0; index < merged.Count; index++)
        {
            var source = merged[index].Source?.OriginalString ?? string.Empty;
            if (source.Contains(LightPaletteSource, StringComparison.OrdinalIgnoreCase) ||
                source.Contains(DarkPaletteSource, StringComparison.OrdinalIgnoreCase))
            {
                merged[index] = palette;
                return;
            }
        }

        merged.Insert(0, palette);
    }

    private static ResourceDictionary LoadPalette(Uri source) =>
        new() { Source = source };

    // Chart paints are drawn in code, so they need the palette values directly.
    public SKColor ChartMuted => PaletteColor("MutedBrush", 0x9A, 0xAF, 0xA1);

    public SKColor ChartGrid => PaletteColor("BorderSoftBrush", 0x22, 0x2D, 0x26);

    public SKColor ChartAccent => PaletteColor("AccentBrush", 0x4C, 0xAF, 0x73);

    public SKColor ChartSuccess => PaletteColor("SuccessBrush", 0x6F, 0xD3, 0x94);

    public SKColor ChartCard => PaletteColor("CardBrush", 0x19, 0x21, 0x1C);

    private static SKColor PaletteColor(string key, byte fallbackR, byte fallbackG, byte fallbackB)
    {
        if (Application.Current?.TryFindResource(key) is SolidColorBrush brush)
        {
            var color = brush.Color;
            return new SKColor(color.R, color.G, color.B, color.A);
        }

        return new SKColor(fallbackR, fallbackG, fallbackB);
    }
}
