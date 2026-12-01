namespace YieldTrack.Core.Entities;

/// <summary>
/// The stages a batch moves through, in order. Values are stored as integers,
/// so keep existing numbers stable for future sync/owner portals.
/// </summary>
public enum BatchStage
{
    Pickup = 0,
    Arrival = 1,
    Monitor = 2,
    Slaughter = 3,
    YieldHarvest = 4,
    Hanging = 5,
    CuttingPacking = 6,
    Frozen = 7,
    Returned = 8
}

public class BatchStageRecord
{
    public int Id { get; set; }
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = null!;
    public BatchStage Stage { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.Now;
    public DateTime? CompletedAt { get; set; }
    public string? Notes { get; set; }
}
