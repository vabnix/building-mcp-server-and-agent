// JSON Schemas used both for request/response validation and for the generated OpenAPI (Swagger) docs.

const nullableString = (maxLength: number, extra: Record<string, unknown> = {}) => ({
  type: ["string", "null"],
  maxLength,
  ...extra,
});

const writableProps = {
  firstName: { type: "string", minLength: 1, maxLength: 100, examples: ["Ada"] },
  lastName: { type: "string", minLength: 1, maxLength: 100, examples: ["Lovelace"] },
  email: { type: "string", format: "email", maxLength: 254, examples: ["ada@example.com"] },
  phone: nullableString(32, { examples: ["+1 555 0100"] }),
  jobTitle: nullableString(100, { examples: ["Mathematician"] }),
  location: nullableString(100, { examples: ["London, UK"] }),
  bio: nullableString(2000, { examples: ["Wrote the first published algorithm."] }),
  avatarUrl: nullableString(2048, { format: "uri", examples: ["https://example.com/ada.png"] }),
} as const;

export const profileSchema = {
  $id: "Profile",
  type: "object",
  required: ["id", "firstName", "lastName", "email", "createdAt", "updatedAt"],
  properties: {
    id: { type: "string", format: "uuid" },
    ...writableProps,
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
} as const;

export const createProfileSchema = {
  $id: "CreateProfile",
  type: "object",
  additionalProperties: false,
  required: ["firstName", "lastName", "email"],
  properties: writableProps,
} as const;

export const updateProfileSchema = {
  $id: "UpdateProfile",
  type: "object",
  additionalProperties: false,
  minProperties: 1,
  properties: writableProps,
} as const;

export const errorSchema = {
  $id: "Error",
  type: "object",
  required: ["statusCode", "error", "message"],
  properties: {
    statusCode: { type: "integer" },
    error: { type: "string" },
    message: { type: "string" },
  },
} as const;

export const profileListSchema = {
  $id: "ProfileList",
  type: "object",
  required: ["items", "total", "limit", "offset"],
  properties: {
    items: { type: "array", items: { $ref: "Profile#" } },
    total: { type: "integer" },
    limit: { type: "integer" },
    offset: { type: "integer" },
  },
} as const;

export const idParams = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "string", format: "uuid", description: "Profile ID" } },
} as const;

export const allSchemas = [
  profileSchema,
  createProfileSchema,
  updateProfileSchema,
  errorSchema,
  profileListSchema,
];
