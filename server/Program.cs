using System.Text.Json;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using SupportTicketTracker.Api.Data;
using SupportTicketTracker.Api.Tickets;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Tickets")
    ?? throw new InvalidOperationException("Configure the ConnectionStrings:Tickets setting.");

builder.Services.AddDbContext<TicketDbContext>(options => options.UseSqlServer(connectionString));
builder.Services.AddProblemDetails();
builder.Services.AddControllers(options => options.ModelMetadataDetailsProviders.Add(
    new SystemTextJsonValidationMetadataProvider(JsonNamingPolicy.SnakeCaseLower)))
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower;
        options.JsonSerializerOptions.Converters.Add(new TicketEnumJsonConverter<TicketStatus>());
        options.JsonSerializerOptions.Converters.Add(new TicketEnumJsonConverter<TicketPriority>());
    });

builder.Services.AddSwaggerGen(options => options.SwaggerDoc("v1", new OpenApiInfo
{
    Title = "Support Ticket Tracker API",
    Version = "v1"
}));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.MapControllers();
app.Run();

public partial class Program { }
