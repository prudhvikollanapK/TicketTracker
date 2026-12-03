FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY SupportTicketTracker.Api.csproj ./
RUN dotnet restore SupportTicketTracker.Api.csproj

COPY . ./
RUN dotnet publish SupportTicketTracker.Api.csproj -c Release --no-restore -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /publish/ ./
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "SupportTicketTracker.Api.dll"]
