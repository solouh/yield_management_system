using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using YieldTrack.Core.Entities;

namespace YieldTrack.Data;

public class AppDbContext : DbContext
{
    private static readonly ValueConverter<decimal, double> DecimalToDouble =
        new(value => (double)value, value => (decimal)value);

    private static readonly ValueConverter<decimal?, double?> NullableDecimalToDouble =
        new(value => value.HasValue ? (double)value.Value : null,
            value => value.HasValue ? (decimal)value.Value : null);

    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Owner> Owners => Set<Owner>();
    public DbSet<AnimalKind> AnimalKinds => Set<AnimalKind>();
    public DbSet<CutTemplate> CutTemplates => Set<CutTemplate>();
    public DbSet<Batch> Batches => Set<Batch>();
    public DbSet<Animal> Animals => Set<Animal>();
    public DbSet<YieldLine> YieldLines => Set<YieldLine>();
    public DbSet<BatchStageRecord> BatchStageRecords => Set<BatchStageRecord>();
    public DbSet<ShelfLifeRule> ShelfLifeRules => Set<ShelfLifeRule>();
    public DbSet<AppSetting> AppSettings => Set<AppSetting>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Owner>(entity =>
        {
            entity.Property(owner => owner.Name).HasMaxLength(120).IsRequired();
            entity.Property(owner => owner.Phone).HasMaxLength(40);
            entity.Property(owner => owner.Address).HasMaxLength(240);
            entity.Property(owner => owner.Notes).HasMaxLength(1000);
            entity.HasIndex(owner => owner.Name);
        });

        modelBuilder.Entity<AnimalKind>(entity =>
        {
            entity.Property(kind => kind.Name).HasMaxLength(60).IsRequired();
            entity.HasIndex(kind => kind.Name).IsUnique();
        });

        modelBuilder.Entity<CutTemplate>(entity =>
        {
            entity.Property(cut => cut.Name).HasMaxLength(80).IsRequired();
            entity.Property(cut => cut.ExpectedYieldPct).HasConversion(DecimalToDouble);
            entity.HasIndex(cut => new { cut.AnimalKindId, cut.Name }).IsUnique();
            entity.HasOne(cut => cut.AnimalKind)
                .WithMany(kind => kind.CutTemplates)
                .HasForeignKey(cut => cut.AnimalKindId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Batch>(entity =>
        {
            entity.Property(batch => batch.BatchNumber).HasMaxLength(30).IsRequired();
            entity.HasIndex(batch => batch.BatchNumber).IsUnique();
            entity.HasIndex(batch => batch.ReceivedDate);
            entity.HasOne(batch => batch.Owner)
                .WithMany(owner => owner.Batches)
                .HasForeignKey(batch => batch.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(batch => batch.AnimalKind)
                .WithMany(kind => kind.Batches)
                .HasForeignKey(batch => batch.AnimalKindId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasMany(batch => batch.StageRecords)
                .WithOne(record => record.Batch)
                .HasForeignKey(record => record.BatchId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<BatchStageRecord>(entity =>
        {
            entity.Property(record => record.Notes).HasMaxLength(1000);
            entity.HasIndex(record => new { record.BatchId, record.Stage }).IsUnique();
        });

        modelBuilder.Entity<Animal>(entity =>
        {
            entity.Property(animal => animal.LiveWeightKg).HasConversion(DecimalToDouble);
            entity.Property(animal => animal.HotCarcassKg).HasConversion(NullableDecimalToDouble);
            entity.Property(animal => animal.TagNumber).HasMaxLength(40);
            entity.Property(animal => animal.InspectionNotes).HasMaxLength(500);
            entity.HasIndex(animal => new { animal.BatchId, animal.Sequence });
            entity.HasOne(animal => animal.Batch)
                .WithMany(batch => batch.Animals)
                .HasForeignKey(animal => animal.BatchId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<YieldLine>(entity =>
        {
            entity.Property(line => line.CutName).HasMaxLength(80).IsRequired();
            entity.Property(line => line.WeightKg).HasConversion(DecimalToDouble);
            entity.HasIndex(line => line.ExpiryDate);
            entity.HasIndex(line => line.AnimalId);
            entity.HasOne(line => line.Batch)
                .WithMany(batch => batch.YieldLines)
                .HasForeignKey(line => line.BatchId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(line => line.Animal)
                .WithMany(animal => animal.YieldLines)
                .HasForeignKey(line => line.AnimalId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ShelfLifeRule>(entity =>
        {
            entity.Property(rule => rule.CutName).HasMaxLength(80);
            entity.HasOne(rule => rule.AnimalKind)
                .WithMany()
                .HasForeignKey(rule => rule.AnimalKindId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<AppSetting>(entity =>
        {
            entity.HasKey(setting => setting.Key);
            entity.Property(setting => setting.Key).HasMaxLength(80);
            entity.Property(setting => setting.Value).HasMaxLength(2000);
        });
    }
}
