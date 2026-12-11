CREATE TABLE "distributors" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"websiteUrl" varchar(500),
	"logoUrl" varchar(500),
	"isPartner" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "distributors_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "movie_releases" (
	"id" serial PRIMARY KEY NOT NULL,
	"movieId" integer NOT NULL,
	"distributorId" integer NOT NULL,
	"url" varchar(500),
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "screenings" ADD COLUMN "releaseId" integer;--> statement-breakpoint
ALTER TABLE "movie_releases" ADD CONSTRAINT "movie_releases_movieId_movies_id_fk" FOREIGN KEY ("movieId") REFERENCES "public"."movies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movie_releases" ADD CONSTRAINT "movie_releases_distributorId_distributors_id_fk" FOREIGN KEY ("distributorId") REFERENCES "public"."distributors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movie_releases_movie_id_idx" ON "movie_releases" USING btree ("movieId");--> statement-breakpoint
ALTER TABLE "screenings" ADD CONSTRAINT "screenings_releaseId_movie_releases_id_fk" FOREIGN KEY ("releaseId") REFERENCES "public"."movie_releases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "screenings_release_id_idx" ON "screenings" USING btree ("releaseId");