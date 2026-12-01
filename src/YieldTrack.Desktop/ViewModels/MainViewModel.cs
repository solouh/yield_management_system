using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using YieldTrack.Desktop.Services;

namespace YieldTrack.Desktop.ViewModels;

public partial class MainViewModel : ObservableObject
{
    [ObservableProperty]
    private object? currentViewModel;

    [ObservableProperty]
    private bool isNavCollapsed;

    private int _navigationVersion;

    public MainViewModel()
    {
        NavItems =
        [
            new NavItem(AppPage.Dashboard.ToString(), "Dashboard", "\uE80F"),
            new NavItem(AppPage.Batches.ToString(), "Batches", "\uE8A5"),
            new NavItem(AppPage.Owners.ToString(), "Owners", "\uE716"),
            new NavItem(AppPage.Expiration.ToString(), "Expiry", "\uE823"),
            new NavItem(AppPage.Analytics.ToString(), "Analytics", "\uE9D2"),
            new NavItem(AppPage.Settings.ToString(), "Settings", "\uE713")
        ];

        NavigateCommand = new RelayCommand<string>(key =>
        {
            if (Enum.TryParse<AppPage>(key, out var page))
            {
                _ = NavigateAsync(new NavigationRequest(page));
            }
        });

        ToggleThemeCommand = new RelayCommand(() => AppServices.Theme.Toggle());
        ToggleNavCommand = new RelayCommand(() => IsNavCollapsed = !IsNavCollapsed);

        AppServices.Navigation.Requested += request => _ = NavigateAsync(request);
        AppServices.Theme.Changed += OnThemeChanged;
        SetActive(AppPage.Dashboard);
    }

    public ObservableCollection<NavItem> NavItems { get; }
    public IRelayCommand<string> NavigateCommand { get; }
    public IRelayCommand ToggleThemeCommand { get; }
    public IRelayCommand ToggleNavCommand { get; }
    public AppSettingsService Settings => AppServices.Settings;

    public bool IsDarkTheme => AppServices.Theme.IsDark;
    public string ThemeGlyph => IsDarkTheme ? "\uE708" : "\uE706";
    public string ThemeModeLabel => IsDarkTheme ? "Dark mode" : "Light mode";
    public string ThemeTooltip => AppServices.Theme.Tooltip;
    public string NavToggleGlyph => IsNavCollapsed ? "\uE76C" : "\uE76B";
    public string NavToggleTooltip => IsNavCollapsed
        ? "Expand navigation (Ctrl+B)"
        : "Collapse navigation (Ctrl+B)";

    partial void OnIsNavCollapsedChanged(bool value)
    {
        OnPropertyChanged(nameof(NavToggleGlyph));
        OnPropertyChanged(nameof(NavToggleTooltip));
    }

    private void OnThemeChanged(object? sender, EventArgs e)
    {
        OnPropertyChanged(nameof(IsDarkTheme));
        OnPropertyChanged(nameof(ThemeGlyph));
        OnPropertyChanged(nameof(ThemeModeLabel));
        OnPropertyChanged(nameof(ThemeTooltip));
    }

    public async Task InitializeAsync()
    {
        await NavigateAsync(new NavigationRequest(AppPage.Dashboard));
    }

    private async Task NavigateAsync(NavigationRequest request)
    {
        var version = ++_navigationVersion;

        try
        {
            ILoadable? viewModel = request.Page switch
            {
                AppPage.Dashboard => new DashboardViewModel(),
                AppPage.Batches => new BatchesViewModel(),
                AppPage.BatchDetail when request.EntityId is int batchId => new BatchDetailViewModel(batchId),
                AppPage.Owners => new OwnersViewModel(),
                AppPage.Expiration => new ExpiryViewModel(),
                AppPage.Analytics => new AnalyticsViewModel(),
                AppPage.Settings => new SettingsViewModel(),
                _ => null
            };

            if (viewModel is null)
            {
                return;
            }

            await viewModel.LoadAsync();

            if (version != _navigationVersion)
            {
                return;
            }

            CurrentViewModel = viewModel;
            SetActive(request.Page == AppPage.BatchDetail ? AppPage.Batches : request.Page);
        }
        catch (Exception ex)
        {
            Dialogs.Error(ex.Message, "Could not open page");
        }
    }

    private void SetActive(AppPage page)
    {
        foreach (var item in NavItems)
        {
            item.IsActive = string.Equals(item.Key, page.ToString(), StringComparison.OrdinalIgnoreCase);
        }
    }
}
