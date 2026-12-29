// Reads settings when they are used, not at build time, so one build works in
// every environment.
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Setting '${name}' is missing.`);
  }
  return value;
}

export const settings = {
  // The public address of this app. Behind Azure's proxy the address on the
  // incoming request is an internal one, so we never build URLs from it.
  get appBaseUrl() {
    return required("APP_BASE_URL");
  },
  get identityGatewayUrl() {
    return required("IDENTITY_GATEWAY_URL");
  },
  // Where the BROWSER reaches the gateway. Usually the same as above; in Docker
  // the server uses the service name (identity-gateway), which only containers resolve.
  get gatewayPublicUrl() {
    return process.env.GATEWAY_PUBLIC_URL ?? this.identityGatewayUrl;
  },
  get policyServiceUrl() {
    return required("POLICY_SERVICE_URL");
  },
  get clientId() {
    return required("OIDC_CLIENT_ID");
  },
  get clientSecret() {
    return required("OIDC_CLIENT_SECRET");
  },
  get sessionPassword() {
    return required("SESSION_PASSWORD");
  },
};
