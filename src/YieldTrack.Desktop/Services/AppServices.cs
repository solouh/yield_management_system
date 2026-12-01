using YieldTrack.Core.Entities;
using YieldTrack.Data;

namespace YieldTrack.Desktop.Services;

public static class AppServices
{
    public static AppDbContextFactory DbFactory { get; private set; } = null!;
    public static AppSettingsService Settings { get; private set; } = null!;
    public static NavigationService Navigation { get; private set; } = null!;
    public static ReportService Reports { get; private set; } = null!;
    public static ThemeService Theme { get; private set; } = null!;
    public static BatchWorkflowService Workflow { get; private set; } = null!;

    public static void Initialize()
    {
        Data.DatabasePaths.EnsureFolder();
        DbFactory = new AppDbContextFactory();
        Settings = new AppSettingsService(DbFactory);
        Navigation = new NavigationService();
        Reports = new ReportService(Settings);
        Theme = new ThemeService();
        Workflow = new BatchWorkflowService(DbFactory);
    }
}
