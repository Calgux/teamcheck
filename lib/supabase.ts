import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  'https://uytojfaqvvyjiqugcruk.supabase.co';

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV5dG9qZmFxdnZ5amlxdWdjcnVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNjU4ODMsImV4cCI6MjExMTc0MTg4M30.TraUWiCi-aC_I8MjsXIMCEiE4OOVv6kWizlAnIUMeDE';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
