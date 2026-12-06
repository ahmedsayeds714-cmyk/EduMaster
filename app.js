const SUPABASE_URL = 'https://jqdqhlbanqofjkpzevwq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_0w2Lc-3nkL0hjEMJR9DxLA_Q_EnXGzr';

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

console.log('EduMaster connected to Supabase');
