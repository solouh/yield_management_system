namespace YieldTrack.Core.Entities;

public class ShelfLifeRule
{
    public int Id { get; set; }
    public int? AnimalKindId { get; set; }
    public AnimalKind? AnimalKind { get; set; }
    public string? CutName { get; set; }
    public StorageType StorageType { get; set; }
    public int Days { get; set; }
    public bool IsActive { get; set; } = true;
}
