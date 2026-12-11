CREATE TABLE "partner_api_usage" (
	"partner" varchar(64) NOT NULL,
	"day" date NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"lastUsedAt" timestamp with time zone NOT NULL,
	CONSTRAINT "partner_api_usage_partner_day_pk" PRIMARY KEY("partner","day")
);
