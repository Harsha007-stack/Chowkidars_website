-- Create salary_slips table to store monthly salary breakdown for each guard
CREATE TABLE IF NOT EXISTS salary_slips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guard_id UUID NOT NULL REFERENCES guards(id) ON DELETE CASCADE,
  month VARCHAR(7) NOT NULL, -- Format: YYYY-MM
  
  -- Earnings
  basic_pay DECIMAL(10, 2) DEFAULT 0,
  hra DECIMAL(10, 2) DEFAULT 0,
  vda DECIMAL(10, 2) DEFAULT 0,
  da DECIMAL(10, 2) DEFAULT 0,
  lta DECIMAL(10, 2) DEFAULT 0,
  special_allowance DECIMAL(10, 2) DEFAULT 0,
  other_allowance DECIMAL(10, 2) DEFAULT 0,
  ot_amount DECIMAL(10, 2) DEFAULT 0,
  weekly_off_amount DECIMAL(10, 2) DEFAULT 0,
  earned_salary DECIMAL(10, 2) NOT NULL,
  
  -- Deductions
  epf DECIMAL(10, 2) DEFAULT 0,
  esi DECIMAL(10, 2) DEFAULT 0,
  professional_tax DECIMAL(10, 2) DEFAULT 0,
  edli DECIMAL(10, 2) DEFAULT 0,
  other_deductions DECIMAL(10, 2) DEFAULT 0,
  total_deductions DECIMAL(10, 2) DEFAULT 0,
  
  -- Net Salary
  net_salary_payable DECIMAL(10, 2) NOT NULL,
  
  -- Employer Contributions
  employer_epf DECIMAL(10, 2) DEFAULT 0,
  employer_eps DECIMAL(10, 2) DEFAULT 0,
  employer_esi DECIMAL(10, 2) DEFAULT 0,
  
  -- Attendance
  days_present INT DEFAULT 0,
  days_absent INT DEFAULT 0,
  ncp_days INT DEFAULT 0,
  
  -- Metadata
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(guard_id, month)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_salary_slips_month ON salary_slips(month);
CREATE INDEX IF NOT EXISTS idx_salary_slips_guard_month ON salary_slips(guard_id, month);
