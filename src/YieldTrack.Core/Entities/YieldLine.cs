namespace YieldTrack.Core.Entities;

public enum StorageType
{
    Fresh = 0,
    Frozen = 1,
    Cured = 2
}

public class YieldLine
{
    public int Id { get; set; }
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = null!;
    public int AnimalId { get; set; }
    public Animal Animal { get; set; } = null!;
    public string CutName { get; set; } = string.Empty;
    public decimal WeightKg { get; set; }
    public int Packages { get; set; }
    public DateTime PackDate { get; set; } = DateTime.Today;
    public StorageType StorageType { get; set; } = StorageType.Fresh;
    public DateTime ExpiryDate { get; set; }
    public bool IsDisposed { get; set; }
    public string? Notes { get; set; }
}
