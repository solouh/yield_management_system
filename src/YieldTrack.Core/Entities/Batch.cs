namespace YieldTrack.Core.Entities;

public enum BatchStatus
{
    /// <summary>Registered and waiting in the first-come, first-served queue.</summary>
    Queued = 0,
    InProgress = 1,
    Completed = 2,
    Cancelled = 3
}

public class Batch
{
    public int Id { get; set; }
    public string BatchNumber { get; set; } = string.Empty;
    public int OwnerId { get; set; }
    public Owner Owner { get; set; } = null!;
    public int AnimalKindId { get; set; }
    public AnimalKind AnimalKind { get; set; } = null!;
    public DateTime ReceivedDate { get; set; } = DateTime.Today;
    public int HeadCount { get; set; }
    public BatchStatus Status { get; set; } = BatchStatus.Queued;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;
    public DateTime? CompletedAt { get; set; }

    public ICollection<Animal> Animals { get; set; } = new List<Animal>();
    public ICollection<YieldLine> YieldLines { get; set; } = new List<YieldLine>();
    public ICollection<BatchStageRecord> StageRecords { get; set; } = new List<BatchStageRecord>();
}
