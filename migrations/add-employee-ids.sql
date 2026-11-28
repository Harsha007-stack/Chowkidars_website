-- Add employee_id column to guards table
ALTER TABLE guards ADD COLUMN IF NOT EXISTS employee_id varchar(10) UNIQUE;

-- Generate sequential employee IDs for existing guards
WITH numbered_guards AS (
  SELECT 
    id,
    full_name,
    ROW_NUMBER() OVER (ORDER BY created_at ASC) as row_num
  FROM guards
  WHERE employee_id IS NULL
)
UPDATE guards
SET employee_id = LPAD(ng.row_num::text, 4, '0')
FROM numbered_guards ng
WHERE guards.id = ng.id;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_guards_employee_id ON guards(employee_id);
