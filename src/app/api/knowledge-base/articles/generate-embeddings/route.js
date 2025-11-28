import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { kbEmbeddings } from '@/services/kb-embeddings.service.js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const KB_TABLE = 'knowledge_base_articles';

/**
 * POST /api/knowledge-base/articles/generate-embeddings
 * Generate embeddings for articles that don't have them
 * Can generate for a specific article (article_id in body) or all articles without embeddings
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { article_id } = body;

    if (article_id) {
      // Generate embedding for a specific article
      return await generateEmbeddingForArticle(article_id);
    } else {
      // Generate embeddings for all articles without embeddings
      return await generateEmbeddingsForAll();
    }
  } catch (error) {
    console.error('Generate embeddings error:', error);
    return NextResponse.json(
      { error: 'Failed to generate embeddings', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Generate embedding for a specific article
 */
async function generateEmbeddingForArticle(articleId) {
  try {
    // Fetch the article
    const { data: article, error: fetchError } = await supabase
      .from(KB_TABLE)
      .select('id, title, summary, content')
      .eq('id', articleId)
      .single();

    if (fetchError || !article) {
      return NextResponse.json(
        { error: 'Article not found' },
        { status: 404 }
      );
    }

    // Combine title, summary, and content for embedding
    const embeddingText = [
      article.title || '',
      article.summary || '',
      article.content || '',
    ]
      .filter(text => text && text.trim().length > 0)
      .join('\n\n');

    if (embeddingText.length === 0) {
      return NextResponse.json(
        { error: 'Article has no content to generate embedding from' },
        { status: 400 }
      );
    }

    console.log(`🔮 Generating embedding for article ${articleId}...`);
    const embedding = await kbEmbeddings.generateEmbedding(embeddingText);

    // Store the embedding
    const { error: updateError } = await supabase
      .from(KB_TABLE)
      .update({ embedding })
      .eq('id', articleId);

    if (updateError) {
      throw updateError;
    }

    console.log(`✅ Successfully generated and stored embedding for article ${articleId}`);

    return NextResponse.json({
      success: true,
      message: `Embedding generated successfully for article ${articleId}`,
      article_id: articleId,
    });
  } catch (error) {
    console.error(`❌ Error generating embedding for article ${articleId}:`, error);
    throw error;
  }
}

/**
 * Generate embeddings for all articles without embeddings
 */
async function generateEmbeddingsForAll() {
  try {
    // Fetch all published articles without embeddings
    const { data: articles, error: fetchError } = await supabase
      .from(KB_TABLE)
      .select('id, title, summary, content')
      .eq('status', 'published')
      .is('embedding', null);

    if (fetchError) {
      throw fetchError;
    }

    if (!articles || articles.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'All articles already have embeddings',
        processed: 0,
      });
    }

    console.log(`🔮 Found ${articles.length} articles without embeddings. Generating...`);

    const results = {
      success: 0,
      failed: 0,
      errors: [],
    };

    // Process articles in batches to avoid rate limits
    for (const article of articles) {
      try {
        const embeddingText = [
          article.title || '',
          article.summary || '',
          article.content || '',
        ]
          .filter(text => text && text.trim().length > 0)
          .join('\n\n');

        if (embeddingText.length === 0) {
          console.warn(`⚠️ Skipping article ${article.id}: no content`);
          results.failed++;
          continue;
        }

        console.log(`🔮 Generating embedding for article ${article.id}...`);
        const embedding = await kbEmbeddings.generateEmbedding(embeddingText);

        const { error: updateError } = await supabase
          .from(KB_TABLE)
          .update({ embedding })
          .eq('id', article.id);

        if (updateError) {
          throw updateError;
        }

        results.success++;
        console.log(`✅ Generated embedding for article ${article.id}`);

        // Small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`❌ Failed to generate embedding for article ${article.id}:`, error);
        results.failed++;
        results.errors.push({
          article_id: article.id,
          error: error.message,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${articles.length} articles`,
      processed: articles.length,
      ...results,
    });
  } catch (error) {
    console.error('❌ Error generating embeddings for all articles:', error);
    throw error;
  }
}

