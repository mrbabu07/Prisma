const json = (schema: object, required = true) => ({
  required,
  content: { "application/json": { schema } },
});

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const bearer = [{ bearerAuth: [] }];
const response = (description: string) => ({ description });
const securedResponses = {
  "400": { $ref: "#/components/responses/ValidationError" },
  "401": { $ref: "#/components/responses/Unauthorized" },
  "403": { $ref: "#/components/responses/Forbidden" },
};
const idParameter = (name = "id") => ({ name, in: "path", required: true, schema: { type: "string" } });

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "RentNest API",
    version: "1.0.0",
    description: "REST API for tenants, landlords, administrators, rental applications, leases, reviews, and Stripe rent payments.",
  },
  servers: [
    { url: "/api/v1", description: "Current server" },
    { url: "http://localhost:5000/api/v1", description: "Local development" },
  ],
  tags: [
    { name: "Auth" }, { name: "Properties" }, { name: "Applications" },
    { name: "Leases" }, { name: "Payments" }, { name: "Reviews" }, { name: "Admin" },
  ],
  paths: {
    "/auth/register": {
      post: { tags: ["Auth"], summary: "Register as tenant or landlord", requestBody: json(ref("RegisterInput")), responses: { "201": response("Account registered"), "400": { $ref: "#/components/responses/ValidationError" }, "409": response("Email already exists") } },
    },
    "/auth/login": {
      post: { tags: ["Auth"], summary: "Login and receive a JWT", requestBody: json(ref("LoginInput")), responses: { "200": response("Logged in"), "400": { $ref: "#/components/responses/ValidationError" }, "401": response("Invalid credentials") } },
    },
    "/auth/me": {
      get: { tags: ["Auth"], summary: "Get authenticated profile", security: bearer, responses: { "200": response("Profile returned"), ...securedResponses } },
    },
    "/properties": {
      get: {
        tags: ["Properties"], summary: "Discover and filter properties",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 10 } },
          { name: "city", in: "query", schema: { type: "string" } },
          { name: "minRent", in: "query", schema: { type: "number", minimum: 0 } },
          { name: "maxRent", in: "query", schema: { type: "number" } },
          { name: "bedrooms", in: "query", schema: { type: "integer", minimum: 0 } },
          { name: "status", in: "query", schema: { $ref: "#/components/schemas/PropertyStatus" } },
          { name: "search", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": response("Paginated properties returned"), "400": { $ref: "#/components/responses/ValidationError" } },
      },
      post: { tags: ["Properties"], summary: "Create a property (landlord)", security: bearer, requestBody: json(ref("PropertyInput")), responses: { "201": response("Property created"), ...securedResponses } },
    },
    "/properties/{id}": {
      get: { tags: ["Properties"], summary: "Get property details and reviews", parameters: [idParameter()], responses: { "200": response("Property returned"), "400": { $ref: "#/components/responses/ValidationError" }, "404": response("Property not found") } },
      patch: { tags: ["Properties"], summary: "Update owned property (landlord/admin)", security: bearer, parameters: [idParameter()], requestBody: json(ref("PropertyUpdateInput")), responses: { "200": response("Property updated"), "404": response("Property not found"), ...securedResponses } },
      delete: { tags: ["Properties"], summary: "Delete property without lease history (landlord/admin)", security: bearer, parameters: [idParameter()], responses: { "200": response("Property deleted"), "404": response("Property not found"), "409": response("Property has lease history"), ...securedResponses } },
    },
    "/applications": {
      post: { tags: ["Applications"], summary: "Apply for an available property (tenant)", security: bearer, requestBody: json(ref("ApplicationInput")), responses: { "201": response("Application submitted"), "409": response("Property unavailable or duplicate application"), ...securedResponses } },
    },
    "/applications/mine": {
      get: { tags: ["Applications"], summary: "List tenant's applications", security: bearer, responses: { "200": response("Applications returned"), ...securedResponses } },
    },
    "/applications/received": {
      get: { tags: ["Applications"], summary: "List applications received by landlord", security: bearer, responses: { "200": response("Applications returned"), ...securedResponses } },
    },
    "/applications/{id}/status": {
      patch: { tags: ["Applications"], summary: "Approve or reject an application (landlord)", description: "Approval creates a lease, marks the property rented, and rejects its other pending applications in one transaction.", security: bearer, parameters: [idParameter()], requestBody: json(ref("ApplicationDecisionInput")), responses: { "200": response("Decision saved"), "404": response("Application not found"), "409": response("Already decided or unavailable"), ...securedResponses } },
    },
    "/applications/{id}/cancel": {
      patch: { tags: ["Applications"], summary: "Cancel own pending application (tenant)", security: bearer, parameters: [idParameter()], responses: { "200": response("Application cancelled"), "404": response("Application not found"), "409": response("Application is not pending"), ...securedResponses } },
    },
    "/leases": {
      get: { tags: ["Leases"], summary: "List own tenant leases or landlord property leases", security: bearer, responses: { "200": response("Leases returned"), ...securedResponses } },
    },
    "/payments/checkout": {
      post: { tags: ["Payments"], summary: "Create Stripe Checkout session for monthly rent (tenant)", description: "The charge amount is derived from the lease; the client cannot override it.", security: bearer, requestBody: json({ type: "object", required: ["leaseId"], properties: { leaseId: { type: "string" } } }), responses: { "201": response("Checkout URL and pending payment returned"), "404": response("Lease not found"), "503": response("Stripe not configured"), ...securedResponses } },
    },
    "/payments/mine": {
      get: { tags: ["Payments"], summary: "List tenant payment history", security: bearer, responses: { "200": response("Payments returned"), ...securedResponses } },
    },
    "/payments/confirm/{sessionId}": {
      get: { tags: ["Payments"], summary: "Confirm payment directly with Stripe", security: bearer, parameters: [idParameter("sessionId")], responses: { "200": response("Current payment status returned"), "404": response("Payment not found"), ...securedResponses } },
    },
    "/payments/webhook": {
      post: { tags: ["Payments"], summary: "Receive signed Stripe events", description: "Configure this URL in Stripe. Requires the stripe-signature header and raw request body.", parameters: [{ name: "stripe-signature", in: "header", required: true, schema: { type: "string" } }], requestBody: json({ type: "object" }), responses: { "200": response("Webhook processed"), "400": response("Invalid signature") } },
    },
    "/reviews": {
      post: { tags: ["Reviews"], summary: "Create or update a property review (tenant with lease history)", security: bearer, requestBody: json(ref("ReviewInput")), responses: { "201": response("Review saved"), ...securedResponses } },
    },
    "/admin/dashboard": {
      get: { tags: ["Admin"], summary: "Get platform totals and paid revenue", security: bearer, responses: { "200": response("Dashboard returned"), ...securedResponses } },
    },
    "/admin/users": {
      get: { tags: ["Admin"], summary: "List users", security: bearer, parameters: [{ name: "page", in: "query", schema: { type: "integer", default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", default: 20 } }, { name: "role", in: "query", schema: { $ref: "#/components/schemas/Role" } }], responses: { "200": response("Users returned"), ...securedResponses } },
    },
    "/admin/users/{id}/status": {
      patch: { tags: ["Admin"], summary: "Activate or deactivate a user", security: bearer, parameters: [idParameter()], requestBody: json({ type: "object", required: ["isActive"], properties: { isActive: { type: "boolean" } } }), responses: { "200": response("Status updated"), ...securedResponses } },
    },
    "/admin/payments": {
      get: { tags: ["Admin"], summary: "List all platform payments", security: bearer, responses: { "200": response("Payments returned"), ...securedResponses } },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    responses: {
      ValidationError: { description: "Request validation failed", content: { "application/json": { schema: ref("ErrorResponse") } } },
      Unauthorized: { description: "Authentication required or token invalid", content: { "application/json": { schema: ref("ErrorResponse") } } },
      Forbidden: { description: "Role or ownership check failed", content: { "application/json": { schema: ref("ErrorResponse") } } },
    },
    schemas: {
      Role: { type: "string", enum: ["TENANT", "LANDLORD", "ADMIN"] },
      PropertyStatus: { type: "string", enum: ["AVAILABLE", "RENTED", "INACTIVE"], default: "AVAILABLE" },
      ErrorResponse: { type: "object", required: ["success", "message", "errorDetails"], properties: { success: { type: "boolean", example: false }, message: { type: "string", example: "Validation failed" }, errorDetails: { nullable: true, oneOf: [{ type: "array", items: { type: "object" } }, { type: "object" }] } } },
      RegisterInput: { type: "object", required: ["name", "email", "password", "role"], properties: { name: { type: "string", example: "Nadia Rahman" }, email: { type: "string", format: "email", example: "tenant@rentnest.com" }, password: { type: "string", format: "password", example: "Tenant123!" }, phone: { type: "string" }, role: { type: "string", enum: ["TENANT", "LANDLORD"] } } },
      LoginInput: { type: "object", required: ["email", "password"], properties: { email: { type: "string", format: "email" }, password: { type: "string", format: "password" } } },
      PropertyInput: { type: "object", required: ["title", "description", "address", "city", "bedrooms", "bathrooms", "rent"], properties: { title: { type: "string" }, description: { type: "string", minLength: 20 }, address: { type: "string" }, city: { type: "string" }, bedrooms: { type: "integer", minimum: 0 }, bathrooms: { type: "integer", minimum: 1 }, rent: { type: "number", minimum: 0 }, securityFee: { type: "number", minimum: 0 }, images: { type: "array", items: { type: "string", format: "uri" } }, amenities: { type: "array", items: { type: "string" } } } },
      PropertyUpdateInput: { allOf: [ref("PropertyInput"), { type: "object", properties: { status: ref("PropertyStatus") } }] },
      ApplicationInput: { type: "object", required: ["propertyId"], properties: { propertyId: { type: "string" }, message: { type: "string", maxLength: 1000 } } },
      ApplicationDecisionInput: { type: "object", required: ["status"], properties: { status: { type: "string", enum: ["APPROVED", "REJECTED"] }, startDate: { type: "string", format: "date-time" }, endDate: { type: "string", format: "date-time" } } },
      ReviewInput: { type: "object", required: ["propertyId", "rating"], properties: { propertyId: { type: "string" }, rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string", maxLength: 1000 } } },
    },
  },
} as const;
