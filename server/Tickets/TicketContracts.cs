using System.ComponentModel.DataAnnotations;

namespace SupportTicketTracker.Api.Tickets;

public sealed class CreateTicketRequest
{
    [Required]
    [StringLength(Ticket.MaxTitleLength)]
    public string Title { get; init; } = string.Empty;

    public string? Description { get; init; }
    public TicketStatus Status { get; init; } = TicketStatus.Open;
    public TicketPriority Priority { get; init; } = TicketPriority.Medium;
}

public sealed class UpdateTicketRequest
{
    [Required]
    [StringLength(Ticket.MaxTitleLength)]
    public string Title { get; init; } = string.Empty;

    public string? Description { get; init; }

    [Required]
    public TicketStatus? Status { get; init; }

    [Required]
    public TicketPriority? Priority { get; init; }
}

public sealed class ChangeTicketStatusRequest
{
    [Required]
    public TicketStatus? Status { get; init; }
}

public sealed record TicketResponse(
    int Id,
    string Title,
    TicketStatus Status,
    string Description,
    TicketPriority Priority,
    DateTime CreatedAt,
    DateTime UpdatedAt)
{
    public static TicketResponse FromTicket(Ticket ticket) => new(
        ticket.Id, ticket.Title, ticket.Status, ticket.Description,
        ticket.Priority, ticket.CreatedAt, ticket.UpdatedAt);
}

public sealed record TicketPageResponse(
    IReadOnlyList<TicketResponse> Items, int Page, int PageSize, int TotalCount);

public sealed record TicketSummaryResponse(TicketStatusCounts ByStatus, TicketPriorityCounts ByPriority);

public sealed record TicketStatusCounts(int Open, int InProgress, int Closed);

public sealed record TicketPriorityCounts(int Low, int Medium, int High);
