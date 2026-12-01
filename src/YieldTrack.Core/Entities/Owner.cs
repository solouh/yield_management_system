namespace YieldTrack.Core.Entities;

public class Owner
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.Now;

    public ICollection<Batch> Batches { get; set; } = new List<Batch>();
}
