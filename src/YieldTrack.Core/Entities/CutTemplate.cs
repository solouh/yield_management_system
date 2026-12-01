namespace YieldTrack.Core.Entities;

public class CutTemplate
{
    public int Id { get; set; }
    public int AnimalKindId { get; set; }
    public AnimalKind AnimalKind { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public decimal ExpectedYieldPct { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
