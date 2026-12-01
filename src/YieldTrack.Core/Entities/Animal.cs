namespace YieldTrack.Core.Entities;

public class Animal
{
    public int Id { get; set; }
    public int BatchId { get; set; }
    public Batch Batch { get; set; } = null!;
    public int Sequence { get; set; }
    public string? TagNumber { get; set; }
    public decimal LiveWeightKg { get; set; }
    public decimal? HotCarcassKg { get; set; }
    public DateTime? SlaughterDate { get; set; }
    public AnimalInspectionStatus InspectionStatus { get; set; } = AnimalInspectionStatus.Pending;
    public string? InspectionNotes { get; set; }
    public string? Notes { get; set; }

    public ICollection<YieldLine> YieldLines { get; set; } = new List<YieldLine>();
}
