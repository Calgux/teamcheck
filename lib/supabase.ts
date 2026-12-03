import { createClient } from '@supabase/supabase-js';

const DEFAULT_URL = 'https://uytojfaqvvyjiqugcruk.supabase.co';
const DEFAULT_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV5dG9qZmFxdnZ5amlxdWdjcnVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNjU4ODMsImV4cCI6MjExMTc0MTg4M30.TraUWiCi-aC_I8MjsXIMCEiE4OOVv6kWizlAnIUMeDE';

const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

const supabaseUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(envUrl)
  ? envUrl
  : DEFAULT_URL;

const supabaseAnonKey = envKey.startsWith('eyJ') && !envKey.includes(' ')
  ? envKey
  : DEFAULT_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
