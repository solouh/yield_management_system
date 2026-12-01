namespace YieldTrack.Desktop.Services;

public enum AppPage
{
    Dashboard,
    Batches,
    BatchDetail,
    Owners,
    Expiration,
    Analytics,
    Settings
}

public sealed record NavigationRequest(AppPage Page, int? EntityId = null);

public sealed class NavigationService
{
    public event Action<NavigationRequest>? Requested;

    public void Go(AppPage page) => Requested?.Invoke(new NavigationRequest(page));

    public void OpenBatch(int batchId) => Requested?.Invoke(new NavigationRequest(AppPage.BatchDetail, batchId));
}
