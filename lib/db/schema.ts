import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/*
 * Good Mile data model (spec section 9).
 * Field names in this file are the source of truth for the database.
 * Internal-only fields are marked. Never return a whole row to the public or to shippers:
 * build an explicit object with the allowed fields (see lib/tracking.ts).
 */

const id = () => text("id").primaryKey().default(sql`gen_random_uuid()::text`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// Controlled lists (spec 7.5 and 8.1)
export const SHIPMENT_STATUSES = [
  "Pickup Scheduled",
  "En Route to Pickup",
  "At Pickup",
  "Loaded",
  "In Transit",
  "Delayed / Exception",
  "At Delivery",
  "Delivered",
  "Cancelled",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const STAFF_ROLES = ["super_admin", "dispatch", "accounting", "read_only"] as const;
export const SHIPPER_ROLES = ["shipper_admin", "shipper_user"] as const;
export type Role = (typeof STAFF_ROLES)[number] | (typeof SHIPPER_ROLES)[number];

export const EQUIPMENT = ["Refrigerated", "Dry Van", "Flatbed", "Power Only", "Other"] as const;
export const DOCUMENT_TYPES = ["BOL", "POD", "Invoice", "Rate confirmation", "Accessorial receipt", "Customer paperwork", "Other"] as const;

/* ---------------- Shipper companies ---------------- */

export const companies = pgTable("companies", {
  id: id(),
  name: text("name").notNull(),
  status: text("status").notNull().default("active"), // active | inactive
  billingEmail: text("billing_email"),
  phone: text("phone"),
  city: text("city"),
  state: text("state"),
  internalNotes: text("internal_notes"), // internal only
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ---------------- Auth (Better Auth core tables) ----------------
 * Staff users have company_id = null. Shipper users belong to one company.
 */

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: text("role").notNull().default("shipper_user"),
    companyId: text("company_id").references(() => companies.id),
    status: text("status").notNull().default("active"), // active | disabled
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    notifyPrefs: jsonb("notify_prefs").$type<string[]>(), // shipper email notifications chosen by the user; null = none
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("user_company_idx").on(t.companyId)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Used by Better Auth's database rate limiter (works across serverless instances)
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: numeric("last_request", { mode: "number" }).notNull(),
});

/* ---------------- Shipments ---------------- */

export const shipments = pgTable(
  "shipments",
  {
    id: id(),
    loadNumber: text("load_number").notNull().unique(), // internal load ID, e.g. GM-1001. Never shown publicly.
    trackingToken: text("tracking_token").notNull().unique(), // public, random, non-sequential
    companyId: text("company_id").references(() => companies.id),
    customerReference: text("customer_reference"),
    status: text("status").notNull().default("Pickup Scheduled"),

    // Origin
    originFacility: text("origin_facility"),
    originAddress1: text("origin_address1"),
    originAddress2: text("origin_address2"),
    originCity: text("origin_city").notNull(),
    originState: text("origin_state").notNull(),
    originZip: text("origin_zip"),
    originContact: text("origin_contact"), // internal only
    originPhone: text("origin_phone"), // internal only
    pickupStart: timestamp("pickup_start", { withTimezone: true }),
    pickupEnd: timestamp("pickup_end", { withTimezone: true }),
    pickupReference: text("pickup_reference"),

    // Destination
    destFacility: text("dest_facility"),
    destAddress1: text("dest_address1"),
    destAddress2: text("dest_address2"),
    destCity: text("dest_city").notNull(),
    destState: text("dest_state").notNull(),
    destZip: text("dest_zip").notNull(), // second factor for public lookup
    destContact: text("dest_contact"), // internal only
    destPhone: text("dest_phone"), // internal only
    deliveryStart: timestamp("delivery_start", { withTimezone: true }),
    deliveryEnd: timestamp("delivery_end", { withTimezone: true }),
    deliveryReference: text("delivery_reference"),

    // Freight
    equipment: text("equipment"),
    commodity: text("commodity"),
    weightLbs: integer("weight_lbs"),
    pallets: integer("pallets"),
    pieces: integer("pieces"),
    temperature: numeric("temperature", { mode: "number" }),
    temperatureUnit: text("temperature_unit"), // F | C
    handlingNotes: text("handling_notes"),

    // Carrier and money: internal only
    carrierName: text("carrier_name"),
    carrierMc: text("carrier_mc"),
    carrierDot: text("carrier_dot"),
    carrierDispatcher: text("carrier_dispatcher"),
    driverName: text("driver_name"),
    driverPhone: text("driver_phone"),
    carrierRate: numeric("carrier_rate", { precision: 12, scale: 2, mode: "number" }),
    customerRate: numeric("customer_rate", { precision: 12, scale: 2, mode: "number" }),
    trackingProviderRef: text("tracking_provider_ref"), // future integration

    // Current tracking state (copied from the latest event)
    lastCity: text("last_city"),
    lastState: text("last_state"),
    lastLat: doublePrecision("last_lat"),
    lastLng: doublePrecision("last_lng"),
    lastLocationAt: timestamp("last_location_at", { withTimezone: true }),
    eta: timestamp("eta", { withTimezone: true }),
    customerNote: text("customer_note"), // customer-visible exception note
    internalNotes: text("internal_notes"), // internal only

    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => user.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("shipments_company_idx").on(t.companyId),
    index("shipments_status_idx").on(t.status),
    index("shipments_updated_idx").on(t.updatedAt),
  ],
);

export const shipmentEvents = pgTable(
  "shipment_events",
  {
    id: id(),
    shipmentId: text("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    city: text("city"),
    state: text("state"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    eta: timestamp("eta", { withTimezone: true }),
    customerNote: text("customer_note"),
    internalNote: text("internal_note"), // internal only
    visibility: text("visibility").notNull().default("customer"), // customer | internal
    source: text("source").notNull().default("manual"), // manual | integration name later
    createdBy: text("created_by").references(() => user.id),
    createdAt: createdAt(),
  },
  (t) => [index("events_shipment_idx").on(t.shipmentId, t.occurredAt)],
);

/* ---------------- Documents (storage comes in the next milestone) ---------------- */

export const documents = pgTable(
  "documents",
  {
    id: id(),
    shipmentId: text("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    originalFilename: text("original_filename").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    contentType: text("content_type"),
    sizeBytes: integer("size_bytes"),
    visibility: text("visibility").notNull().default("internal"), // internal | shipper. Internal by default.
    scanStatus: text("scan_status").notNull().default("pending"), // pending | clean | infected
    reference: text("reference"),
    uploadedBy: text("uploaded_by").references(() => user.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("documents_shipment_idx").on(t.shipmentId)],
);

/* ---------------- Quotes and carrier inquiries (forms move here next) ---------------- */

// Delivery of the staff notification email. A failed email never loses the record.
const notifyFields = () => ({
  recaptchaScore: numeric("recaptcha_score", { mode: "number" }),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  notifyError: text("notify_error"),
});

export const QUOTE_STATUSES = ["New", "Reviewing", "Quoted", "Won", "Lost", "Closed"] as const;
export const CARRIER_INQUIRY_STATUSES = ["New", "Reviewing", "Approved", "Declined", "Closed"] as const;
export const MESSAGE_STATUSES = ["New", "Replied", "Closed"] as const;

export const quoteRequests = pgTable(
  "quote_requests",
  {
    id: id(),
    status: text("status").notNull().default("New"),
    companyName: text("company_name").notNull(),
    contactName: text("contact_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    details: jsonb("details").notNull(), // lane, dates, freight and reefer fields as submitted
    internalNotes: text("internal_notes"),
    quotedAmount: numeric("quoted_amount", { precision: 12, scale: 2, mode: "number" }),
    assignedTo: text("assigned_to").references(() => user.id),
    shipmentId: text("shipment_id").references(() => shipments.id),
    ...notifyFields(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("quotes_status_idx").on(t.status, t.createdAt)],
);

export const carrierInquiries = pgTable(
  "carrier_inquiries",
  {
    id: id(),
    status: text("status").notNull().default("New"),
    legalName: text("legal_name").notNull(),
    dba: text("dba"),
    mc: text("mc"),
    usdot: text("usdot"),
    contactName: text("contact_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    equipment: text("equipment"),
    serviceAreas: text("service_areas"),
    notes: text("notes"),
    internalNotes: text("internal_notes"),
    ...notifyFields(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("carrier_inq_status_idx").on(t.status, t.createdAt)],
);

export const contactMessages = pgTable(
  "contact_messages",
  {
    id: id(),
    status: text("status").notNull().default("New"),
    name: text("name").notNull(),
    company: text("company"),
    email: text("email").notNull(),
    phone: text("phone"),
    department: text("department").notNull(),
    message: text("message").notNull(),
    internalNotes: text("internal_notes"),
    ...notifyFields(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("messages_status_idx").on(t.status, t.createdAt)],
);

/* ---------------- Audit log (append only) ---------------- */

export const auditEvents = pgTable(
  "audit_events",
  {
    id: id(),
    actorUserId: text("actor_user_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(), // e.g. shipment.create, shipment.event, company.update, auth.login
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ipAddress: text("ip_address"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_entity_idx").on(t.entityType, t.entityId), index("audit_created_idx").on(t.createdAt)],
);

/* ---------------- App settings (e.g. the login signing secret when none is set in the environment) ---------------- */

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  createdAt: createdAt(),
});

/* ---------------- Public lookup rate limiting ---------------- */

export const lookupLimits = pgTable(
  "lookup_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("lookup_limits_key_window").on(t.key, t.windowStart)],
);

/* ---------------- One-time links: invite (set first password) and password reset ----------------
 * Only a SHA-256 hash of the token is stored. A link works once and expires.
 */
export const accessTokens = pgTable(
  "access_tokens",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(), // invite | reset
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [index("access_tokens_user_idx").on(t.userId)],
);

/* ---------------- Two-step login (authenticator app) for staff ----------------
 * The secret is encrypted with a key kept in app_settings (mfa_key), separate from the login signing secret.
 * enabled_at is null while the person is still setting it up. Backup codes are stored only as SHA-256 hashes.
 */
export const staffMfa = pgTable("staff_mfa", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  secretEnc: text("secret_enc").notNull(),
  enabledAt: timestamp("enabled_at", { withTimezone: true }),
  backupCodes: jsonb("backup_codes").$type<string[]>().notNull().default([]),
  lastStep: integer("last_step"), // last accepted 30-second step, so a code works only once
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** A session whose second step was passed. Deleted with the session. */
export const sessionMfa = pgTable("session_mfa", {
  sessionId: text("session_id")
    .primaryKey()
    .references(() => session.id, { onDelete: "cascade" }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  failedCount: integer("failed_count").notNull().default(0),
  createdAt: createdAt(),
});

/* ---------------- Customer email notifications (spec 11) ----------------
 * An outbox: one row per email we tried to send. dedupe_key stops the same notice going twice.
 * A failed email is recorded here and never undoes the shipment update that caused it.
 */
export const NOTIFY_KINDS = ["tracking_available", "pickup_completed", "in_transit", "exception", "delivered", "pod_available"] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    shipmentId: text("shipment_id")
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    email: text("email").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    status: text("status").notNull().default("pending"), // pending | sent | failed
    error: text("error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_shipment_idx").on(t.shipmentId, t.createdAt)],
);

export const schema = {
  companies,
  user,
  session,
  account,
  verification,
  rateLimit,
  shipments,
  shipmentEvents,
  documents,
  quoteRequests,
  carrierInquiries,
  contactMessages,
  auditEvents,
  lookupLimits,
  appSettings,
  accessTokens,
  staffMfa,
  sessionMfa,
  notifications,
};
