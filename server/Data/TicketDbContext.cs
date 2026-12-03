using Microsoft.EntityFrameworkCore;
using SupportTicketTracker.Api.Tickets;

namespace SupportTicketTracker.Api.Data;

public sealed class TicketDbContext(DbContextOptions<TicketDbContext> options) : DbContext(options)
{
    public DbSet<Ticket> Tickets => Set<Ticket>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var ticket = modelBuilder.Entity<Ticket>();

        ticket.Property(t => t.Title).HasMaxLength(Ticket.MaxTitleLength).IsRequired();
        ticket.Property(t => t.Description).IsRequired();
        ticket.Property(t => t.Status).HasConversion<string>().HasMaxLength(16);
        ticket.Property(t => t.Priority).HasConversion<string>().HasMaxLength(16);

        // SQL Server stores datetime2 without a time zone. Restore the UTC kind on read.
        ticket.Property(t => t.CreatedAt).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        ticket.Property(t => t.UpdatedAt).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));

        ticket.HasIndex(t => new { t.CreatedAt, t.Id }).IsDescending();
        ticket.HasIndex(t => new { t.Status, t.CreatedAt, t.Id }).IsDescending(false, true, true);
    }
}
