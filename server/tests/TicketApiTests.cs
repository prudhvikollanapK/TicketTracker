using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SupportTicketTracker.Api.Data;
using Xunit;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace SupportTicketTracker.Tests;

public sealed class TicketApiTests : IDisposable
{
    private const string TicketsUrl = "/api/tickets";
    private readonly SqliteConnection connection = new("Data Source=:memory:");
    private readonly WebApplicationFactory<Program> factory = new();
    private readonly HttpClient client;

    // public TicketApiTests()
    // {
    //     connection.Open();
    //     var testApp = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
    //     {
    //         services.RemoveAll<DbContextOptions<TicketDbContext>>();
    //         services.AddDbContext<TicketDbContext>(options => options.UseSqlite(connection));
    //     }));

    //     using var scope = testApp.Services.CreateScope();
    //     scope.ServiceProvider.GetRequiredService<TicketDbContext>().Database.EnsureCreated();
    //     client = testApp.CreateClient();
    // }

    public TicketApiTests()
    {
        connection.Open();

        var testApp = factory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                // Remove existing SQL Server registrations
                services.RemoveAll<TicketDbContext>();
                services.RemoveAll<DbContextOptions<TicketDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<TicketDbContext>>();

                // Register SQLite for integration tests
                services.AddDbContext<TicketDbContext>(options =>
                    options.UseSqlite(connection));
            }));

        using var scope = testApp.Services.CreateScope();

        var dbContext = scope.ServiceProvider
            .GetRequiredService<TicketDbContext>();

        dbContext.Database.EnsureCreated();

        client = testApp.CreateClient();
    }

    [Fact]
    public async Task CreateReturns201AndPersistsTheTicketAtItsLocation()
    {
        using var response = await client.PostAsJsonAsync(TicketsUrl, new { title = "  Reset password  " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var ticket = await response.Content.ReadFromJsonAsync<JsonElement>();
        var id = ticket.GetProperty("id").GetInt32();
        Assert.True(id > 0);
        Assert.Equal("Reset password", ticket.GetProperty("title").GetString());
        Assert.Equal("open", ticket.GetProperty("status").GetString());
        Assert.Equal("medium", ticket.GetProperty("priority").GetString());
        var createdAt = ticket.GetProperty("created_at").GetDateTime();
        Assert.Equal(DateTimeKind.Utc, createdAt.Kind);
        Assert.Equal(createdAt, ticket.GetProperty("updated_at").GetDateTime());

        var location = Assert.IsType<Uri>(response.Headers.Location);
        Assert.Equal($"{TicketsUrl}/{id}", location.AbsolutePath);
        var stored = await client.GetFromJsonAsync<JsonElement>(location);
        Assert.Equal(id, stored.GetProperty("id").GetInt32());
        Assert.Equal("Reset password", stored.GetProperty("title").GetString());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(121)]
    public async Task CreateRejectsTitlesOutsideTheAllowedLength(int length)
    {
        using var response = await client.PostAsJsonAsync(TicketsUrl, new { title = new string('a', length) });

        await AssertValidationErrorAsync(response, "title");
    }

    [Theory]
    [InlineData("{\"title\":\"   \"}", "title")]
    [InlineData("{\"title\":\"Broken printer\",\"status\":\"1\"}", "$.status")]
    [InlineData("{\"title\":\"Broken printer\",\"priority\":\"urgent\"}", "$.priority")]
    public async Task CreateReturnsProblemDetailsForInvalidFields(string json, string field)
    {
        using var content = new StringContent(json, Encoding.UTF8, "application/json");
        using var response = await client.PostAsync(TicketsUrl, content);

        await AssertValidationErrorAsync(response, field);
    }

    [Fact]
    public async Task ListFiltersByStatusAndTitleBeforePaginating()
    {
        var olderMatch = await CreateTicketAsync("Printer jam", "in_progress", "high");
        var newerMatch = await CreateTicketAsync("Printer setup", "in_progress", "medium");
        await CreateTicketAsync("Printer ink", "open", "medium");
        await CreateTicketAsync("Network outage", "in_progress", "medium");

        var pageOne = await client.GetFromJsonAsync<JsonElement>(
            $"{TicketsUrl}?status=in_progress&search=Printer&page=1&pageSize=1");
        var pageTwo = await client.GetFromJsonAsync<JsonElement>(
            $"{TicketsUrl}?status=in_progress&search=Printer&page=2&pageSize=1");

        Assert.Equal(2, pageOne.GetProperty("total_count").GetInt32());
        Assert.Equal(2, pageTwo.GetProperty("total_count").GetInt32());
        Assert.Equal(2, pageTwo.GetProperty("page").GetInt32());
        Assert.Equal(1, pageTwo.GetProperty("page_size").GetInt32());
        Assert.Equal(newerMatch, Assert.Single(pageOne.GetProperty("items").EnumerateArray()).GetProperty("id").GetInt32());
        Assert.Equal(olderMatch, Assert.Single(pageTwo.GetProperty("items").EnumerateArray()).GetProperty("id").GetInt32());
    }

    [Fact]
    public async Task SummaryReturnsCountsForEveryStatusAndPriority()
    {
        await CreateTicketAsync("Printer jam", "open", "high");
        await CreateTicketAsync("Printer setup", "in_progress", "high");
        await CreateTicketAsync("Printer ink", "open", "low");

        var summary = await client.GetFromJsonAsync<JsonElement>($"{TicketsUrl}/summary");

        AssertSummary(summary, open: 2, inProgress: 1, closed: 0, low: 1, medium: 0, high: 2);
    }

    [Fact]
    public async Task SummaryReturnsZerosForAnEmptyDatabase()
    {
        var summary = await client.GetFromJsonAsync<JsonElement>($"{TicketsUrl}/summary");

        AssertSummary(summary, open: 0, inProgress: 0, closed: 0, low: 0, medium: 0, high: 0);
    }

    public void Dispose()
    {
        client.Dispose();
        factory.Dispose();
        connection.Dispose();
    }

    private async Task<int> CreateTicketAsync(string title, string status, string priority)
    {
        using var response = await client.PostAsJsonAsync(TicketsUrl, new { title, status, priority });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var ticket = await response.Content.ReadFromJsonAsync<JsonElement>();
        return ticket.GetProperty("id").GetInt32();
    }

    private static async Task AssertValidationErrorAsync(HttpResponseMessage response, string field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(400, problem.GetProperty("status").GetInt32());
        Assert.NotEmpty(problem.GetProperty("errors").GetProperty(field).EnumerateArray());
    }

    private static void AssertSummary(JsonElement summary, int open, int inProgress, int closed, int low, int medium, int high)
    {
        var statuses = summary.GetProperty("by_status");
        Assert.Equal(open, statuses.GetProperty("open").GetInt32());
        Assert.Equal(inProgress, statuses.GetProperty("in_progress").GetInt32());
        Assert.Equal(closed, statuses.GetProperty("closed").GetInt32());

        var priorities = summary.GetProperty("by_priority");
        Assert.Equal(low, priorities.GetProperty("low").GetInt32());
        Assert.Equal(medium, priorities.GetProperty("medium").GetInt32());
        Assert.Equal(high, priorities.GetProperty("high").GetInt32());
    }
}
