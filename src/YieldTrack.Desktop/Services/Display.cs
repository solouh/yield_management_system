using YieldTrack.Core.Entities;

namespace YieldTrack.Desktop.Services;

public static class Display
{
    public static string BatchStatusText(BatchStatus status) => status switch
    {
        BatchStatus.Queued => "Queued",
        BatchStatus.InProgress => "In progress",
        BatchStatus.Completed => "Completed",
        BatchStatus.Cancelled => "Cancelled",
        _ => status.ToString()
    };

    public static string Storage(StorageType storage) => storage switch
    {
        StorageType.Fresh => "Fresh",
        StorageType.Frozen => "Frozen",
        StorageType.Cured => "Cured",
        _ => storage.ToString()
    };

    public static string Stage(BatchStage stage) => stage switch
    {
        BatchStage.Pickup => "Pickup",
        BatchStage.Arrival => "Arrival",
        BatchStage.Monitor => "Monitor",
        BatchStage.Slaughter => "Slaughter",
        BatchStage.YieldHarvest => "Organ harvest",
        BatchStage.Hanging => "Hanging",
        BatchStage.CuttingPacking => "Cutting & packing",
        BatchStage.Frozen => "Frozen",
        BatchStage.Returned => "Returned",
        _ => stage.ToString()
    };

    public static string Inspection(AnimalInspectionStatus status) => status switch
    {
        AnimalInspectionStatus.Pending => "Pending",
        AnimalInspectionStatus.Passed => "Passed",
        AnimalInspectionStatus.Segregated => "Segregated",
        AnimalInspectionStatus.DeadOnArrival => "Dead on arrival",
        _ => status.ToString()
    };

    public static string ExpiryStatus(DateTime expiryDate, bool isDisposed, DateTime today, out int daysLeft)
    {
        daysLeft = (expiryDate.Date - today).Days;
        if (isDisposed)
        {
            return "Disposed";
        }

        return daysLeft < 0 ? "Expired" : daysLeft <= 7 ? "Due soon" : "OK";
    }

    public static string DaysLeftText(int daysLeft) =>
        daysLeft < 0 ? $"{Math.Abs(daysLeft)}d overdue" : daysLeft == 0 ? "Today" : $"in {daysLeft}d";

    public static string Initials(string name)
    {
        var parts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length switch
        {
            0 => "?",
            1 => parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant(),
            _ => $"{char.ToUpperInvariant(parts[0][0])}{char.ToUpperInvariant(parts[^1][0])}"
        };
    }
}
