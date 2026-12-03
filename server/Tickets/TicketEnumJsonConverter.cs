using System.Text.Json;
using System.Text.Json.Serialization;

namespace SupportTicketTracker.Api.Tickets;

internal sealed class TicketEnumJsonConverter<TEnum> : JsonConverter<TEnum> where TEnum : struct, Enum
{
    private static readonly Dictionary<string, TEnum> ValuesByName = Enum.GetValues<TEnum>()
        .ToDictionary(ToWireName, StringComparer.OrdinalIgnoreCase);

    public static bool TryParse(string name, out TEnum value) => ValuesByName.TryGetValue(name, out value);

    public override TEnum Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String && TryParse(reader.GetString()!, out var value))
        {
            return value;
        }

        throw new JsonException($"Use one of these values: {string.Join(", ", ValuesByName.Keys)}.");
    }

    public override void Write(Utf8JsonWriter writer, TEnum value, JsonSerializerOptions options) =>
        writer.WriteStringValue(ToWireName(value));

    private static string ToWireName(TEnum value) => JsonNamingPolicy.SnakeCaseLower.ConvertName(value.ToString());
}
