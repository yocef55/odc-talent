import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const prompt = body.prompt || '';

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // Détection élargie du bilinguisme (gère "bilingue", "billingue", "anglais", etc.)
    const promptLower = prompt.toLowerCase();
    const mustBeBilingual = promptLower.includes('bilingue') || promptLower.includes('billingue');
    
    // Si l'utilisateur tape une longue phrase, on extrait un mot-clé pertinent (ex: "react")
    // Ou on laisse vide pour afficher tous les talents si la phrase est trop générique.
    let keyword = '';
    if (promptLower.includes('react')) keyword = 'React';
    else if (promptLower.includes('node')) keyword = 'Node';
    else if (promptLower.includes('python')) keyword = 'Python';
    else if (promptLower.includes('flutter')) keyword = 'Flutter';
    else {
      // Sinon on prend le dernier mot ou on enlève les mots courants
      const words = prompt.trim().split(' ');
      keyword = words[words.length - 1]; // ex: "billingue" -> on peut l'ignorer s'il est géré par le filtre bilingue
      if (keyword.toLowerCase().includes('bilingue') || keyword.toLowerCase().includes('billingue')) {
        keyword = '';
      }
    }

    let queryBuilder = supabase
      .from('talents')
      .select(`
        *,
        talent_scores (*),
        talent_tags (*)
      `);

    if (mustBeBilingual) {
      queryBuilder = queryBuilder.eq('is_bilingual', true);
    }

    if (keyword && keyword.length > 2) {
      queryBuilder = queryBuilder.or(`full_name.ilike.%${keyword}%,bio.ilike.%${keyword}%,promo.ilike.%${keyword}%`);
    }

    const { data: talents, error } = await queryBuilder;

    if (error) {
      throw new Error(error.message);
    }

    const results = talents || [];

    return NextResponse.json({
      success: true,
      count: results.length,
      extracted_filters: {
        keyword: keyword || null,
        must_be_bilingual: mustBeBilingual,
      },
      results,
    });

  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}