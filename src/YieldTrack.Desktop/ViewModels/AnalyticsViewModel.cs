using System.Collections.ObjectModel;
using System.Globalization;
using System.IO;
using System.Text;
using System.Windows;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using LiveChartsCore;
using LiveChartsCore.SkiaSharpView;
using LiveChartsCore.SkiaSharpView.Painting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Win32;
using SkiaSharp;
using YieldTrack.Core.Entities;
using YieldTrack.Core.Services;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class AnalyticsViewModel : ObservableObject, ILoadable
{
    private bool _suppressReload;

    public AnalyticsViewModel()
    {
        WeakEventManager<ThemeService, EventArgs>.AddHandler(
            AppServices.Theme, nameof(ThemeService.Changed), OnThemeChanged);
    }

    [ObservableProperty] private PeriodOption? selectedPeriod;
    [ObservableProperty] private KindFilterOption? selectedKind;
    [ObservableProperty] private string summaryText = string.Empty;
    [ObservableProperty] private string headProcessedText = "0";
    [ObservableProperty] private string avgCarcassYieldText = "—";
    [ObservableProperty] private string avgCutYieldText = "—";
    [ObservableProperty] private string wasteText = "—";
    [ObservableProperty] private string wasteHint = "of carcass weight";
    [ObservableProperty] private bool isBusy;
    [ObservableProperty] private ISeries[] ownerSeries = [];
    [ObservableProperty] private Axis[] ownerXAxes = [];
    [ObservableProperty] private Axis[] ownerYAxes = [];
    [ObservableProperty] private ISeries[] trendSeries = [];
    [ObservableProperty] private Axis[] trendXAxes = [];
    [ObservableProperty] private Axis[] trendYAxes = [];

    public ObservableCollection<PeriodOption> Periods { get; } =
    [
        new("Last 30 days", 30),
        new("Last 90 days", 90),
        new("This year", null, true),
        new("All time", null)
    ];
    public ObservableCollection<KindFilterOption> Kinds { get; } = [new(null, "All kinds")];
    public ObservableCollection<OwnerStatRow> OwnerStats { get; } = [];

    public bool HasOwnerStats => OwnerStats.Count > 0;

    public async Task LoadAsync()
    {
        IsBusy = true;
        try
        {
            await using var db = await AppServices.DbFactory.CreateDbContextAsync();

            if (Kinds.Count == 1)
            {
                var kinds = await db.AnimalKinds.AsNoTracking()
                    .Where(kind => kind.IsActive)
                    .OrderBy(kind => kind.SortOrder)
                    .ToListAsync();

                foreach (var kind in kinds)
                {
                    Kinds.Add(new KindFilterOption(kind.Id, kind.Name));
                }
            }

            _suppressReload = true;
            SelectedPeriod ??= Periods[0];
            SelectedKind ??= Kinds[0];
            _suppressReload = false;

            var today = DateTime.Today;
            DateTime? from = SelectedPeriod switch
            {
                { ThisYear: true } => new DateTime(today.Year, 1, 1),
                { Days: int days } => today.AddDays(-days),
                _ => null
            };

            var query = db.Batches
                .AsNoTracking()
                .Include(batch => batch.Owner)
                .Include(batch => batch.AnimalKind)
                .Include(batch => batch.Animals).ThenInclude(animal => animal.YieldLines)
                .Where(batch => batch.Status != BatchStatus.Cancelled);

            if (from is not null)
            {
                query = query.Where(batch => batch.ReceivedDate >= from.Value);
            }

            if (SelectedKind?.Id is int kindId)
            {
                query = query.Where(batch => batch.AnimalKindId == kindId);
            }

            var batches = await query
                .OrderBy(batch => batch.ReceivedDate)
                .ToListAsync();

            Build(batches, from, today);
        }
        finally
        {
            IsBusy = false;
        }
    }

    private void Build(List<Batch> batches, DateTime? from, DateTime today)
    {
        var ownerGroups = batches
            .GroupBy(batch => batch.Owner.Name)
            .Select(group =>
            {
                var allAnimals = group.SelectMany(batch => batch.Animals).ToList();
                var measurable = allAnimals
                    .Where(animal => animal.LiveWeightKg > 0 && animal.HotCarcassKg is > 0)
                    .ToList();
                var live = measurable.Sum(animal => animal.LiveWeightKg);
                var carcass = measurable.Sum(animal => animal.HotCarcassKg ?? 0m);
                var cuts = measurable.Sum(animal => animal.YieldLines.Sum(line => line.WeightKg));
                var head = group.Sum(batch => batch.HeadCount);
                var waste = Math.Max(0m, carcass - cuts);

                return new OwnerStatRow
                {
                    OwnerName = group.Key,
                    BatchCount = group.Count(),
                    Head = head,
                    HeadText = head.ToString("N0"),
                    AvgLiveText = measurable.Count > 0 ? AppServices.Settings.Weight(live / measurable.Count, 1) : "—",
                    AvgCarcassText = measurable.Count > 0 ? AppServices.Settings.Weight(carcass / measurable.Count, 1) : "—",
                    CarcassYieldText = live > 0 && carcass > 0 ? $"{YieldCalculator.Percent(carcass, live):0.0}%" : "—",
                    CutYieldText = carcass > 0 && cuts > 0 ? $"{YieldCalculator.Percent(cuts, carcass):0.0}%" : "—",
                    WasteText = carcass > 0 ? $"{YieldCalculator.Percent(waste, carcass):0.0}%" : "—",
                    CarcassYield = live > 0 && carcass > 0 ? (double)YieldCalculator.Percent(carcass, live) : 0,
                    HeadValue = head
                };
            })
            .OrderByDescending(row => row.HeadValue)
            .ThenBy(row => row.OwnerName)
            .ToList();

        OwnerStats.Clear();
        foreach (var row in ownerGroups)
        {
            OwnerStats.Add(row);
        }

        var totalHead = batches.Sum(batch => batch.HeadCount);
        var allMeasurable = batches
            .SelectMany(batch => batch.Animals)
            .Where(animal => animal.LiveWeightKg > 0 && animal.HotCarcassKg is > 0)
            .ToList();
        var totalLive = allMeasurable.Sum(animal => animal.LiveWeightKg);
        var totalCarcass = allMeasurable.Sum(animal => animal.HotCarcassKg ?? 0m);
        var totalCuts = allMeasurable.Sum(animal => animal.YieldLines.Sum(line => line.WeightKg));
        var totalWaste = Math.Max(0m, totalCarcass - totalCuts);

        HeadProcessedText = totalHead.ToString("N0");
        AvgCarcassYieldText = totalLive > 0 && totalCarcass > 0
            ? $"{YieldCalculator.Percent(totalCarcass, totalLive):0.0}%"
            : "—";
        AvgCutYieldText = totalCarcass > 0 && totalCuts > 0
            ? $"{YieldCalculator.Percent(totalCuts, totalCarcass):0.0}%"
            : "—";
        WasteText = totalCarcass > 0 ? $"{YieldCalculator.Percent(totalWaste, totalCarcass):0.0}%" : "—";
        WasteHint = totalCarcass > 0
            ? $"{AppServices.Settings.Weight(totalWaste, 1)} of carcass weight"
            : "of carcass weight";

        var periodLabel = SelectedPeriod?.Label ?? "All time";
        SummaryText = $"{batches.Count} batches · {periodLabel.ToLowerInvariant()}" +
                      (SelectedKind?.Id is null ? " · all animal kinds" : $" · {SelectedKind.Name}");

        var chartRows = ownerGroups.Take(8).ToList();
        BuildOwnerChart(chartRows);
        BuildTrendChart(batches);

        OnPropertyChanged(nameof(HasOwnerStats));
    }

    private void BuildOwnerChart(List<OwnerStatRow> rows)
    {
        OwnerXAxes =
        [
            new Axis
            {
                Labels = rows.Select(row => ShortName(row.OwnerName)).ToArray(),
                LabelsPaint = LabelPaint(),
                TextSize = 11,
                SeparatorsPaint = null
            }
        ];

        OwnerYAxes =
        [
            new Axis
            {
                MinLimit = 0,
                MaxLimit = 100,
                LabelsPaint = LabelPaint(),
                TextSize = 11,
                Labeler = value => $"{value:0}%",
                SeparatorsPaint = GridPaint()
            }
        ];

        OwnerSeries = rows.Count == 0
            ? []
            :
            [
                new ColumnSeries<double>
                {
                    Values = rows.Select(row => row.CarcassYield).ToArray(),
                    Fill = AccentPaint(),
                    Stroke = null,
                    MaxBarWidth = 42
                }
            ];
    }

    private void BuildTrendChart(List<Batch> batches)
    {
        var measured = batches
            .Select(batch => new
            {
                batch.BatchNumber,
                batch.ReceivedDate,
                Animals = batch.Animals
                    .Where(animal => animal.LiveWeightKg > 0 && animal.HotCarcassKg is > 0)
                    .ToList()
            })
            .Where(item => item.Animals.Count > 0)
            .OrderBy(item => item.ReceivedDate)
            .TakeLast(8)
            .ToList();

        if (measured.Count == 0)
        {
            TrendSeries = [];
            TrendXAxes = [];
            TrendYAxes = [];
            return;
        }

        var labels = new List<string>();
        var values = new List<double>();
        foreach (var batch in measured)
        {
            var live = batch.Animals.Sum(animal => animal.LiveWeightKg);
            var carcass = batch.Animals.Sum(animal => animal.HotCarcassKg ?? 0m);
            labels.Add(batch.ReceivedDate.ToString("d MMM", CultureInfo.InvariantCulture));
            values.Add(live > 0 && carcass > 0 ? (double)YieldCalculator.Percent(carcass, live) : 0);
        }

        TrendXAxes =
        [
            new Axis
            {
                Labels = labels.ToArray(),
                LabelsPaint = LabelPaint(),
                TextSize = 11,
                SeparatorsPaint = null
            }
        ];

        TrendYAxes =
        [
            new Axis
            {
                MinLimit = 0,
                MaxLimit = 100,
                LabelsPaint = LabelPaint(),
                TextSize = 11,
                Labeler = value => $"{value:0}%",
                SeparatorsPaint = GridPaint()
            }
        ];

        TrendSeries =
        [
            new LineSeries<double>
            {
                Values = values.ToArray(),
                Stroke = SuccessStrokePaint(),
                Fill = AccentFillPaint(),
                GeometrySize = 7,
                GeometryFill = CardPaint(),
                GeometryStroke = SuccessGeometryPaint(),
                LineSmoothness = 0.25
            }
        ];
    }

    private void OnThemeChanged(object? sender, EventArgs e)
    {
        foreach (var axis in OwnerXAxes.Concat(OwnerYAxes).Concat(TrendXAxes).Concat(TrendYAxes))
        {
            axis.LabelsPaint = LabelPaint();
            if (axis.SeparatorsPaint is not null)
            {
                axis.SeparatorsPaint = GridPaint();
            }
        }

        if (OwnerSeries.FirstOrDefault() is ColumnSeries<double> columns)
        {
            columns.Fill = AccentPaint();
        }

        if (TrendSeries.FirstOrDefault() is LineSeries<double> line)
        {
            line.Stroke = SuccessStrokePaint();
            line.Fill = AccentFillPaint();
            line.GeometryFill = CardPaint();
            line.GeometryStroke = SuccessGeometryPaint();
        }
    }

    private static SolidColorPaint LabelPaint() => new(AppServices.Theme.ChartMuted);

    private static SolidColorPaint GridPaint() =>
        new(AppServices.Theme.ChartGrid) { StrokeThickness = 1 };

    private static SolidColorPaint AccentPaint() => new(AppServices.Theme.ChartAccent);

    private static SolidColorPaint SuccessStrokePaint() =>
        new(AppServices.Theme.ChartAccent) { StrokeThickness = 3 };

    private static SolidColorPaint SuccessGeometryPaint() =>
        new(AppServices.Theme.ChartAccent) { StrokeThickness = 2 };

    private static SolidColorPaint AccentFillPaint() =>
        new(AppServices.Theme.ChartAccent.WithAlpha(28));

    private static SolidColorPaint CardPaint() => new(AppServices.Theme.ChartCard);

    private static string ShortName(string name) =>
        name.Length <= 14 ? name : name[..12] + "…";

    partial void OnSelectedPeriodChanged(PeriodOption? value)
    {
        if (!_suppressReload)
        {
            _ = LoadAsync();
        }
    }

    partial void OnSelectedKindChanged(KindFilterOption? value)
    {
        if (!_suppressReload)
        {
            _ = LoadAsync();
        }
    }

    [RelayCommand]
    private async Task RefreshAsync() => await LoadAsync();

    [RelayCommand]
    private void ExportCsv()
    {
        if (OwnerStats.Count == 0)
        {
            Dialogs.Info("There is no analytics data to export yet.", "Nothing to export");
            return;
        }

        var dialog = new SaveFileDialog
        {
            Title = "Export owner analytics",
            Filter = "CSV file (*.csv)|*.csv",
            FileName = $"yield-analytics-{DateTime.Today:yyyy-MM-dd}.csv",
            AddExtension = true,
            DefaultExt = ".csv"
        };

        if (dialog.ShowDialog() != true)
        {
            return;
        }

        try
        {
            var builder = new StringBuilder();
            builder.AppendLine("Owner,Batches,Head,Avg live,Avg carcass,Carcass yield,Cut yield,Waste");
            foreach (var row in OwnerStats)
            {
                builder.AppendLine(string.Join(",",
                    Quote(row.OwnerName),
                    row.BatchCount.ToString(CultureInfo.InvariantCulture),
                    row.Head.ToString(CultureInfo.InvariantCulture),
                    Quote(row.AvgLiveText),
                    Quote(row.AvgCarcassText),
                    Quote(row.CarcassYieldText),
                    Quote(row.CutYieldText),
                    Quote(row.WasteText)));
            }

            File.WriteAllText(dialog.FileName, builder.ToString(), new UTF8Encoding(true));
            Dialogs.Info($"Analytics exported to:\n{dialog.FileName}", "Export complete");
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not export analytics");
        }
    }

    private static string Quote(string value) => $"\"{value.Replace("\"", "\"\"")}\"";
}

public sealed record PeriodOption(string Label, int? Days, bool ThisYear = false);

public sealed record KindFilterOption(int? Id, string Name);

public sealed class OwnerStatRow
{
    public string OwnerName { get; init; } = string.Empty;
    public int BatchCount { get; init; }
    public int Head { get; init; }
    public string HeadText { get; init; } = string.Empty;
    public string AvgLiveText { get; init; } = string.Empty;
    public string AvgCarcassText { get; init; } = string.Empty;
    public string CarcassYieldText { get; init; } = string.Empty;
    public string CutYieldText { get; init; } = string.Empty;
    public string WasteText { get; init; } = string.Empty;
    public double CarcassYield { get; init; }
    public int HeadValue { get; init; }
}
