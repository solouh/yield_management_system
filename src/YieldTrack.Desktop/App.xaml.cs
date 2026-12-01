using System.IO;
using System.Windows;
using Microsoft.EntityFrameworkCore;
using YieldTrack.Data;
using YieldTrack.Desktop.Services;
using YieldTrack.Desktop.ViewModels;

namespace YieldTrack.Desktop;

public partial class App : Application
{
    private static readonly string LogPath = Path.Combine(Path.GetTempPath(), "yieldtrack-startup.log");

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        Log("OnStartup");
        ShutdownMode = ShutdownMode.OnMainWindowClose;

        DispatcherUnhandledException += (_, args) =>
        {
            Log("Dispatcher: " + args.Exception);
            Dialogs.Error(args.Exception.Message);
            args.Handled = true;
        };

        try
        {
            AppServices.Initialize();
            Log("Services initialized");
            await DbSeeder.InitializeAsync(AppServices.DbFactory);
            Log("Database seeded");

            if (e.Args.Any(arg => string.Equals(arg, "--seed-demo", StringComparison.OrdinalIgnoreCase)))
            {
                await using var demoDb = await AppServices.DbFactory.CreateDbContextAsync();
                var loaded = await SampleDataSeeder.LoadAsync(demoDb);
                Log(loaded ? "Sample data loaded" : "Sample data already present");
                Shutdown(loaded ? 0 : 2);
                return;
            }

            if (e.Args.Any(arg => string.Equals(arg, "--report-test", StringComparison.OrdinalIgnoreCase)))
            {
                await using var reportDb = await AppServices.DbFactory.CreateDbContextAsync();
                var batch = await reportDb.Batches
                    .AsNoTracking()
                    .Include(entity => entity.Owner)
                    .Include(entity => entity.AnimalKind)
                    .Include(entity => entity.Animals).ThenInclude(animal => animal.YieldLines)
                    .Include(entity => entity.YieldLines)
                    .Include(entity => entity.StageRecords)
                    .FirstAsync();

                var path = Path.Combine(Path.GetTempPath(), "yieldtrack-report-test.pdf");
                AppServices.Reports.GenerateBatchReport(batch, path);
                Log("Report generated: " + path);
                Shutdown(0);
                return;
            }

            if (e.Args.Any(arg => string.Equals(arg, "--report-preview", StringComparison.OrdinalIgnoreCase)))
            {
                await using var reportDb = await AppServices.DbFactory.CreateDbContextAsync();
                var batch = await reportDb.Batches
                    .AsNoTracking()
                    .Include(entity => entity.Owner)
                    .Include(entity => entity.AnimalKind)
                    .Include(entity => entity.Animals).ThenInclude(animal => animal.YieldLines)
                    .Include(entity => entity.StageRecords)
                    .FirstAsync();

                var prefix = Path.Combine(Path.GetTempPath(), "yieldtrack-preview");
                AppServices.Reports.GenerateBatchPreview(batch, prefix);
                Log("Report preview generated: " + prefix);
                Shutdown(0);
                return;
            }

            await AppServices.Settings.LoadAsync();
            Log("Settings loaded");

            AppServices.Theme.Initialize(AppServices.Settings.AutoDarkMode, AppServices.Settings.DarkTheme);
            Log("Theme applied");

            var viewModel = new MainViewModel();
            Log("MainViewModel created");
            var window = new MainWindow { DataContext = viewModel };
            Log("MainWindow created");
            MainWindow = window;
            window.Show();
            Log("MainWindow shown");

            await viewModel.InitializeAsync();
            Log("Dashboard loaded");

            var pageArg = e.Args.FirstOrDefault(arg =>
                arg.StartsWith("--page=", StringComparison.OrdinalIgnoreCase));
            if (pageArg is not null &&
                Enum.TryParse<AppPage>(pageArg["--page=".Length..], true, out var page))
            {
                AppServices.Navigation.Go(page);
            }

            var batchArg = e.Args.FirstOrDefault(arg =>
                arg.StartsWith("--batch=", StringComparison.OrdinalIgnoreCase));
            if (batchArg is not null &&
                int.TryParse(batchArg["--batch=".Length..], out var batchId))
            {
                AppServices.Navigation.OpenBatch(batchId);
            }
        }
        catch (Exception ex)
        {
            Log("Startup failed: " + ex);
            MessageBox.Show(
                $"YieldTrack could not start.\n\n{ex.Message}",
                "Startup error",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            Shutdown(1);
        }
    }

    private static void Log(string message)
    {
        try
        {
            File.AppendAllText(LogPath, $"{DateTime.Now:HH:mm:ss.fff} {message}{Environment.NewLine}");
        }
        catch
        {
            // Logging must never block startup.
        }
    }
}
