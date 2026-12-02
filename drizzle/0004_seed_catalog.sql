-- Initial catalog (DEC-03). Editable later by the Administrator.
INSERT INTO "coffee_type" ("code", "name") VALUES
  ('pergamino_seco', 'Café pergamino seco'),
  ('excelso', 'Excelso (verde exportable)'),
  ('pasilla', 'Pasilla (subproducto)'),
  ('especial', 'Café especial')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- 1 kg = 2.20462 lb.
INSERT INTO "unit" ("code", "name", "kg_per_unit", "only_coffee_type") VALUES
  ('kg', 'Kilogramo', 1, NULL),
  ('lb', 'Libra', 0.45359290943563970, NULL),
  ('carga_125', 'Carga de 125 kg', 125, NULL),
  ('arroba_12_5', 'Arroba de 12,5 kg', 12.5, NULL),
  ('saco_70_exc', 'Saco de 70 kg (excelso)', 70, 'excelso')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- FR table, version 1: only the rows verified on the FNC sheet of 30-nov-2026 (06 §2).
INSERT INTO "yield_table_row" ("version", "fr", "kg_excelso", "kg_pasilla") VALUES
  (1, 88, 99.43, 2.13),
  (1, 94, 93.09, 8.16),
  (1, 100, 87.50, 12.81)
ON CONFLICT DO NOTHING;
