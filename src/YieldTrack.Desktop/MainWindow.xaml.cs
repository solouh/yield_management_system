using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop;

public partial class MainWindow : Window
{
    private const int DwmwaUseImmersiveDarkMode = 20;
    private const int DwmwaUseImmersiveDarkModeBefore20H1 = 19;

    public MainWindow()
    {
        InitializeComponent();

        var workArea = SystemParameters.WorkArea;
        Width = Math.Min(1400, workArea.Width * 0.96);
        Height = Math.Min(880, workArea.Height * 0.96);
        MinWidth = Math.Min(1080, workArea.Width);
        MinHeight = Math.Min(650, workArea.Height);

        Loaded += (_, _) => ApplyTitleBarTheme(AppServices.Theme.IsDark);
        AppServices.Theme.Changed += OnThemeChanged;
        Closed += (_, _) => AppServices.Theme.Changed -= OnThemeChanged;
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    private void OnThemeChanged(object? sender, EventArgs e) => ApplyTitleBarTheme(AppServices.Theme.IsDark);

    private void ApplyTitleBarTheme(bool dark)
    {
        try
        {
            var handle = new WindowInteropHelper(this).Handle;
            if (handle == IntPtr.Zero)
            {
                return;
            }

            var value = dark ? 1 : 0;
            if (DwmSetWindowAttribute(handle, DwmwaUseImmersiveDarkMode, ref value, sizeof(int)) != 0)
            {
                DwmSetWindowAttribute(handle, DwmwaUseImmersiveDarkModeBefore20H1, ref value, sizeof(int));
            }
        }
        catch
        {
            // Older Windows builds simply keep the system title bar.
        }
    }
}
