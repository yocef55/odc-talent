import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: talent, error } = await supabase
      .from('talents')
      .select(`
        *,
        talent_scores (*),
        talent_tags (*)
      `)
      .eq('id', id)
      .single();

    if (error || !talent) {
      return NextResponse.json(
        { success: false, error: 'Talent non trouvé dans la base de données' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, talent });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}