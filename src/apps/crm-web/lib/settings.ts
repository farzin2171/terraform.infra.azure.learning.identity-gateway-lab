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
  // Swaps a NEP for a one-time contextID.
  get policyServiceUrl() {
    return required("POLICY_SERVICE_URL");
  },
  // Where a click on a NEP goes.
  get portalUrl() {
    return required("PORTAL_URL");
  },
  // The CRM's own identity at our gateway. Not used to sign users in.
  get clientId() {
    return required("OIDC_CLIENT_ID");
  },
  get clientSecret() {
    return required("OIDC_CLIENT_SECRET");
  },
  // Where users sign in (docs/08). Undefined until all three are set; the sign-in
  // page then says so.
  get entra() {
    const authority = process.env.ENTRA_AUTHORITY;
    const clientId = process.env.ENTRA_CLIENT_ID;
    const clientSecret = process.env.ENTRA_CLIENT_SECRET;
    return authority && clientId && clientSecret
      ? { authority, clientId, clientSecret }
      : undefined;
  },
  get sessionPassword() {
    return required("SESSION_PASSWORD");
  },
};
