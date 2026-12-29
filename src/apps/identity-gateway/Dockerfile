# Identity gateway (.NET 10 / Duende). Build context: this folder.
# Run locally with the other apps:  docker compose up --build   (repo root, guide 9)

# --- Build stage: restore packages, then publish a self-contained folder.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, with only the project file: this layer is reused until packages change.
COPY IdentityGateway.csproj ./
# On a corporate network, HTTPS is intercepted and NuGet's certificate will not
# be trusted yet. If docker-ca/ca-cert.crt holds your company's CA (guide 9),
# Compose mounts it here and it is installed first. Empty file = skip.
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then cp /tmp/ca-cert.crt /usr/local/share/ca-certificates/ca-cert.crt && update-ca-certificates >/dev/null; fi; dotnet restore'

COPY . .
RUN dotnet publish -c Release --no-restore -o /app/publish

# --- Runtime stage: only the ASP.NET runtime and the published app.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish .
# Same optional CA, so calls to Entra ID work on a corporate network too.
RUN --mount=type=bind,from=ca-cert,source=ca-cert.crt,target=/tmp/ca-cert.crt \
    sh -c 'if [ -s /tmp/ca-cert.crt ]; then cp /tmp/ca-cert.crt /usr/local/share/ca-certificates/ca-cert.crt && update-ca-certificates >/dev/null; fi'

EXPOSE 5001
# Overridden by docker-compose.yml; kept here so `docker run` alone also works.
ENV ASPNETCORE_URLS=http://+:5001
ENTRYPOINT ["dotnet", "IdentityGateway.dll"]
