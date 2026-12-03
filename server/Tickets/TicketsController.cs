using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SupportTicketTracker.Api.Data;

namespace SupportTicketTracker.Api.Tickets;

[ApiController]
[Route("api/tickets")]
public sealed class TicketsController(TicketDbContext db) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<TicketPageResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TicketPageResponse>> List(
        CancellationToken cancellationToken,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery, Range(1, int.MaxValue)] int page = 1,
        [FromQuery, Range(1, 100)] int pageSize = 20)
    {
        var query = db.Tickets.AsNoTracking();

        if (status is not null)
        {
            if (!TicketEnumJsonConverter<TicketStatus>.TryParse(status.Trim(), out var selectedStatus))
            {
                ModelState.AddModelError(nameof(status), "Use open, in_progress, or closed.");
                return ValidationProblem(ModelState);
            }

            query = query.Where(ticket => ticket.Status == selectedStatus);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(ticket => ticket.Title.Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var offset = ((long)page - 1) * pageSize;
        if (offset >= totalCount)
        {
            return new TicketPageResponse([], page, pageSize, totalCount);
        }

        var tickets = await query.OrderByDescending(ticket => ticket.CreatedAt)
            .ThenByDescending(ticket => ticket.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new TicketPageResponse(
            tickets.Select(TicketResponse.FromTicket).ToArray(), page, pageSize, totalCount);
    }

    [HttpGet("summary")]
    [ProducesResponseType<TicketSummaryResponse>(StatusCodes.Status200OK)]
    public async Task<TicketSummaryResponse> Summary(CancellationToken cancellationToken)
    {
        var summary = await db.Tickets
            .GroupBy(_ => 1)
            .Select(tickets => new TicketSummaryResponse(
                new TicketStatusCounts(
                    tickets.Count(ticket => ticket.Status == TicketStatus.Open),
                    tickets.Count(ticket => ticket.Status == TicketStatus.InProgress),
                    tickets.Count(ticket => ticket.Status == TicketStatus.Closed)),
                new TicketPriorityCounts(
                    tickets.Count(ticket => ticket.Priority == TicketPriority.Low),
                    tickets.Count(ticket => ticket.Priority == TicketPriority.Medium),
                    tickets.Count(ticket => ticket.Priority == TicketPriority.High))))
            .SingleOrDefaultAsync(cancellationToken);

        return summary ?? new TicketSummaryResponse(new(0, 0, 0), new(0, 0, 0));
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType<TicketResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TicketResponse>> Get(int id, CancellationToken cancellationToken)
    {
        var ticket = await db.Tickets.AsNoTracking()
            .SingleOrDefaultAsync(ticket => ticket.Id == id, cancellationToken);

        if (ticket is null)
        {
            return TicketNotFound(id);
        }

        return TicketResponse.FromTicket(ticket);
    }

    [HttpPost]
    [ProducesResponseType<TicketResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TicketResponse>> Create(
        CreateTicketRequest request, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var ticket = new Ticket
        {
            Title = request.Title.Trim(),
            Description = request.Description ?? string.Empty,
            Status = request.Status,
            Priority = request.Priority,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Tickets.Add(ticket);
        await db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = ticket.Id }, TicketResponse.FromTicket(ticket));
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id, UpdateTicketRequest request, CancellationToken cancellationToken)
    {
        var title = request.Title.Trim();
        var description = request.Description ?? string.Empty;
        var status = request.Status.GetValueOrDefault();
        var priority = request.Priority.GetValueOrDefault();
        var now = DateTime.UtcNow;

        var updated = await db.Tickets.Where(ticket => ticket.Id == id)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(ticket => ticket.Title, title)
                .SetProperty(ticket => ticket.Description, description)
                .SetProperty(ticket => ticket.Status, status)
                .SetProperty(ticket => ticket.Priority, priority)
                .SetProperty(ticket => ticket.UpdatedAt, now), cancellationToken);

        return updated == 0 ? TicketNotFound(id) : NoContent();
    }

    [HttpPatch("{id:int}/status")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ChangeStatus(
        int id, ChangeTicketStatusRequest request, CancellationToken cancellationToken)
    {
        var status = request.Status.GetValueOrDefault();
        var now = DateTime.UtcNow;

        var updated = await db.Tickets.Where(ticket => ticket.Id == id)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(ticket => ticket.Status, status)
                .SetProperty(ticket => ticket.UpdatedAt, now), cancellationToken);

        return updated == 0 ? TicketNotFound(id) : NoContent();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var deleted = await db.Tickets.Where(ticket => ticket.Id == id)
            .ExecuteDeleteAsync(cancellationToken);

        return deleted == 0 ? TicketNotFound(id) : NoContent();
    }

    private ObjectResult TicketNotFound(int id) => Problem(
        statusCode: StatusCodes.Status404NotFound,
        title: "Ticket not found",
        detail: $"No ticket with ID {id} exists.");
}
