import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .refine((v) => !v || /^\+?[\d\s-]{10,15}$/.test(v), 'Enter a valid 10-digit mobile number');

export const itemSchema = z.object({
  name: z.string().trim().min(2, 'Item name is required'),
  sku: z.string().trim().optional(),
  category_id: z.string().min(1, 'Select a category'),
  unit: z.string().min(1, 'Select a unit'),
  purchase_price: z.coerce.number().min(0),
  selling_price: z.coerce.number().min(0),
  opening_stock: z.coerce.number().min(0),
  min_stock_alert: z.coerce.number().min(0),
  hsn_code: z.string().trim().optional(),
  gst_percent: z.coerce.number().min(0).max(28),
  show_in_catalogue: z.boolean().default(true)
});

export const partySchema = z.object({
  name: z.string().trim().min(2, 'Party name is required'),
  party_type: z.enum(['customer', 'supplier', 'both']),
  company_name: z.string().trim().optional(),
  mobile_1: z.string().trim().min(10, 'Mobile number 1 is required'),
  mobile_2: phoneSchema.optional(),
  mobile_3: phoneSchema.optional(),
  witness_name: z.string().trim().optional(),
  witness_mobile: phoneSchema.optional(),
  gst_number: z.string().trim().optional(),
  address: z.string().trim().optional()
});

export const ledgerEntrySchema = z.object({
  party_name: z.string().trim().min(2, 'Party name is required'),
  company_name: z.string().trim().optional(),
  mobile_1: z.string().trim().min(10, 'Mobile 1 is required'),
  mobile_2: phoneSchema.optional(),
  mobile_3: phoneSchema.optional(),
  witness_name: z.string().trim().optional(),
  witness_mobile: phoneSchema.optional(),
  entry_type: z.enum(['credit', 'debit']),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  date: z.string().min(10),
  due_date: z.string().optional(),
  notes: z.string().optional()
});

export const shopProfileSchema = z.object({
  shop_name_primary: z.string().trim().min(2),
  shop_name_secondary: z.string().trim().min(2),
  gst_number: z.string().trim(),
  address: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().email('Enter a valid email'),
  upi_id: z.string().trim(),
  owner_name: z.string().trim().min(2),
  owner_mobile: z.string().trim().min(10),
  bill_terms: z.string(),
  extra_instructions: z.string()
});
