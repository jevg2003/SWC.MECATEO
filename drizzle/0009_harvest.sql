CREATE TABLE "harvest_season" (
	"version" integer NOT NULL,
	"calendar" text NOT NULL,
	"season" text NOT NULL,
	"month_start" integer NOT NULL,
	"month_end" integer NOT NULL,
	"regions" text NOT NULL,
	"source" text NOT NULL,
	"source_url" text NOT NULL,
	"to_validate" boolean DEFAULT true NOT NULL,
	CONSTRAINT "harvest_season_version_calendar_season_pk" PRIMARY KEY("version","calendar","season")
);
--> statement-breakpoint
-- Seed: 11 DEC-10, every row "a validar" (sources read 2026-11-30).
INSERT INTO "harvest_season" ("version", "calendar", "season", "month_start", "month_end", "regions", "source", "source_url") VALUES
(1, 'CO_A', 'principal', 9, 12, 'Antioquia, Caldas, Risaralda, Valle del Cauca, sur del Huila, parte de Santander, mitad del Quindío', 'Agronegocios, 25-mar-2021', 'https://www.agronegocios.co/agricultura/cosecha-de-cafe-estaria-en-alrededor-de-seis-millones-de-sacos-en-el-primer-semestre-3144408'),
(1, 'CO_A', 'mitaca', 3, 6, 'Antioquia, Caldas, Risaralda, Valle del Cauca, sur del Huila, parte de Santander, mitad del Quindío', 'Agronegocios, 25-mar-2021', 'https://www.agronegocios.co/agricultura/cosecha-de-cafe-estaria-en-alrededor-de-seis-millones-de-sacos-en-el-primer-semestre-3144408'),
(1, 'CO_B', 'principal', 3, 6, 'Boyacá, Cundinamarca, norte del Huila, Cauca, Nariño, centro y sur del Tolima, otra mitad del Quindío', 'Agronegocios, 25-mar-2021', 'https://www.agronegocios.co/agricultura/cosecha-de-cafe-estaria-en-alrededor-de-seis-millones-de-sacos-en-el-primer-semestre-3144408'),
(1, 'CO_B', 'mitaca', 9, 12, 'Boyacá, Cundinamarca, norte del Huila, Cauca, Nariño, centro y sur del Tolima, otra mitad del Quindío', 'Agronegocios, 25-mar-2021', 'https://www.agronegocios.co/agricultura/cosecha-de-cafe-estaria-en-alrededor-de-seis-millones-de-sacos-en-el-primer-semestre-3144408'),
(1, 'BR', 'principal', 5, 9, 'Brasil (arábica)', 'StoneX, 28-abr-2026', 'https://www.stonex.com/en-gb/insights/brazil-s-coffee-harvest-begins-why-weather-during-the-harvest-window-matters-so-much/'),
(1, 'BR', 'helada', 6, 7, 'Brasil (arábica)', 'StoneX, 28-abr-2026', 'https://www.stonex.com/en-gb/insights/brazil-s-coffee-harvest-begins-why-weather-during-the-harvest-window-matters-so-much/');
