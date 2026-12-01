namespace YieldTrack.Core.Entities;

public class AnimalKind
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<CutTemplate> CutTemplates { get; set; } = new List<CutTemplate>();
    public ICollection<Batch> Batches { get; set; } = new List<Batch>();
}
