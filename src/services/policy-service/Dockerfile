# Policy service (.NET 10). Build context: this folder.
# Run locally with the other apps:  docker compose up --build   (repo root, guide 9)

# --- Build stage: restore packages, then publish a self-contained folder.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, with only the project file: this layer is reused until packages change.
COPY PolicyService.csproj ./
# Optional corporate CA file, as in the gateway's Dockerfile (guide 9).
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then cp /tmp/ca-cert.crt /usr/local/share/ca-certificates/ca-cert.crt && update-ca-certificates >/dev/null; fi; dotnet restore'

COPY . .
RUN dotnet publish -c Release --no-restore -o /app/publish

# --- Runtime stage: only the ASP.NET runtime and the published app.
# Data/members.json is copied by `dotnet publish`, so it is in the image.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish .
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then cp /tmp/ca-cert.crt /usr/local/share/ca-certificates/ca-cert.crt && update-ca-certificates >/dev/null; fi'

EXPOSE 5002
# Overridden by docker-compose.yml; kept here so `docker run` alone also works.
ENV ASPNETCORE_URLS=http://+:5002
ENTRYPOINT ["dotnet", "PolicyService.dll"]
