import { createClient } from '@supabase/supabase-js';
import { kbEmbeddings } from './kb-embeddings.service.js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const KB_TABLE = 'knowledge_base_articles';
const KB_INTERACTIONS_TABLE = 'knowledge_base_interactions';

/**
 * Search knowledge base articles using vector similarity search
 * Falls back to text search if vector search is unavailable
 * @param {string} query - Search query
 * @param {object} options - Search options
 * @returns {Promise<Array>} Array of matching articles with relevance scores
 */
export async function searchArticles(query, options = {}) {
  const {
    limit = 5,
    category = null,
    minRelevance = 0.3,
    useVectorSearch = true,
  } = options;

  if (!query || query.trim().length === 0) {
    return { articles: [], total: 0 };
  }

  try {
    // Try vector search first if enabled
    if (useVectorSearch) {
      try {
        console.log('🔮 [VECTOR SEARCH] Attempting vector search for query:', query.substring(0, 50));
        console.log('🔮 [VECTOR SEARCH] Options:', { limit, category, minRelevance, useVectorSearch });
        // Convert minRelevance (0-1) to minSimilarity for vector search
        // Vector search uses similarity scores (0-1), so we can use minRelevance directly
        const vectorResults = await kbEmbeddings.vectorSearch(query, {
          limit,
          category,
          minSimilarity: minRelevance, // Use minRelevance as similarity threshold
        });

        console.log('🔮 Vector search result:', {
          articlesFound: vectorResults.articles?.length || 0,
          searchMethod: vectorResults.search_method,
          error: vectorResults.error,
        });

        if (vectorResults.articles && vectorResults.articles.length > 0) {
          console.log(`✅ Vector search found ${vectorResults.articles.length} articles`);
          return vectorResults;
        } else {
          console.log('⚠️ Vector search returned no results, falling back to text search...');
          if (vectorResults.error) {
            console.warn('⚠️ Vector search error:', vectorResults.error);
          }
        }
      } catch (vectorError) {
        console.error('❌ Vector search exception:', vectorError);
        console.warn('⚠️ Vector search failed, falling back to text search:', vectorError.message);
        // Continue to text search fallback
      }
    }

    // Fallback to text-based search (original implementation)
    console.log('📝 Using text-based search (fallback)...');
    const searchTerms = query.trim().toLowerCase();
    
    // Split query into terms for better matching
    const searchWords = searchTerms.split(/\s+/).filter(w => w.length > 2);
    const tsquery = searchWords.map(word => `${word}:*`).join(' & ');
    
    // Start with base query - only published articles
    let dbQuery = supabase
      .from(KB_TABLE)
      .select('id, title, summary, content, category, tags, created_at')
      .eq('status', 'published')
      .order('created_at', { ascending: false });

    // Apply category filter if provided
    if (category) {
      dbQuery = dbQuery.eq('category', category);
    }

    // Execute query
    const { data, error } = await dbQuery.limit(limit * 2); // Get more for relevance filtering

    if (error) {
      console.error('KB search error:', error);
      return { articles: [], total: 0 };
    }

    if (!data || data.length === 0) {
      return { articles: [], total: 0 };
    }

    // Calculate relevance scores
    const articlesWithScores = data.map(article => {
      let score = 0;
      const queryLower = query.toLowerCase();
      const titleLower = (article.title || '').toLowerCase();
      const contentLower = (article.content || '').toLowerCase();
      const summaryLower = (article.summary || '').toLowerCase();
      const tagsLower = (article.tags || []).map(t => t.toLowerCase()).join(' ');

      // Title match (highest weight)
      if (titleLower.includes(queryLower)) {
        score += 0.5;
      }
      // Exact title match
      if (titleLower === queryLower) {
        score += 0.3;
      }
      // Title word matches
      const titleWords = titleLower.split(/\s+/);
      const queryWords = queryLower.split(/\s+/);
      const titleMatches = titleWords.filter(tw => queryWords.some(qw => tw.includes(qw) || qw.includes(tw)));
      score += (titleMatches.length / Math.max(titleWords.length, queryWords.length)) * 0.3;

      // Tag matches
      if (article.tags && article.tags.length > 0) {
        const tagMatches = article.tags.filter(tag => 
          queryWords.some(qw => tag.toLowerCase().includes(qw))
        );
        score += (tagMatches.length / Math.max(article.tags.length, queryWords.length)) * 0.2;
      }

      // Summary match
      if (summaryLower.includes(queryLower)) {
        score += 0.15;
      }

      // Content match (lower weight)
      if (contentLower.includes(queryLower)) {
        score += 0.1;
      }

      // Word frequency in content
      const contentWords = contentLower.split(/\s+/);
      const matchingWords = contentWords.filter(cw => 
        queryWords.some(qw => cw.includes(qw) || qw.includes(cw))
      );
      score += Math.min(matchingWords.length / (queryWords.length * 10), 0.1);

      // No popularity boost needed

      return {
        ...article,
        relevance_score: Math.min(score, 1.0), // Cap at 1.0
      };
    });

    // Sort by relevance score and filter by minimum relevance
    const filtered = articlesWithScores
      .filter(article => article.relevance_score >= minRelevance)
      .sort((a, b) => b.relevance_score - a.relevance_score)
      .slice(0, limit);

    // Record search interaction (async, don't wait)
    recordSearchInteraction(query, filtered.map(a => a.id)).catch(err => 
      console.error('Failed to record KB search:', err)
    );

    return {
      articles: filtered,
      total: filtered.length,
      query: query,
    };
  } catch (error) {
    console.error('Knowledge base search error:', error);
    return { articles: [], total: 0, error: error.message };
  }
}

/**
 * Get a single article by ID
 * @param {string} id - Article ID
 * @returns {Promise<Object|null>} Article object or null
 */
export async function getArticleById(id) {
  try {
    const { data, error } = await supabase
      .from(KB_TABLE)
      .select('*')
      .eq('id', id)
      .eq('status', 'published')
      .single();

    if (error) {
      console.error('Get KB article error:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Get KB article error:', error);
    return null;
  }
}

/**
 * Get all articles (for admin/managing)
 * @param {object} filters - Filter options
 * @returns {Promise<Array>} Array of articles
 */
export async function getAllArticles(filters = {}) {
  const {
    status = null,
    category = null,
    limit = 100,
    offset = 0,
  } = filters;

  try {
    let query = supabase
      .from(KB_TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('status', status);
    }

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Get all KB articles error:', error);
      return { articles: [], total: 0 };
    }

    return { articles: data || [], total: data?.length || 0 };
  } catch (error) {
    console.error('Get all KB articles error:', error);
    return { articles: [], total: 0 };
  }
}

/**
 * Create a new article
 * @param {object} articleData - Article data
 * @returns {Promise<Object>} Created article
 */
export async function createArticle(articleData) {
  try {
    const { data, error } = await supabase
      .from(KB_TABLE)
      .insert({
        title: articleData.title.trim(),
        content: articleData.content.trim(),
        summary: articleData.summary?.trim() || null,
        category: articleData.category || 'General',
        tags: articleData.tags || [],
        status: articleData.status || 'draft',
        created_by: articleData.created_by || null,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Generate embeddings for the article (async, don't block response)
    // Combine title, summary, and content for embedding generation
    const embeddingText = [
      articleData.title.trim(),
      articleData.summary?.trim() || '',
      articleData.content.trim(),
    ]
      .filter(text => text.length > 0)
      .join('\n\n');

    if (embeddingText.length > 0) {
      console.log(`🔮 Generating embeddings for new KB article: ${data.id}`);
      generateAndStoreEmbedding(data.id, embeddingText).catch(err => {
        console.error(`❌ Failed to generate embeddings for article ${data.id}:`, err);
        // Don't throw - article creation succeeded, embeddings can be generated later
      });
    }

    return data;
  } catch (error) {
    console.error('Create KB article error:', error);
    throw error;
  }
}

/**
 * Generate and store embedding for an article
 * @param {string} articleId - Article ID
 * @param {string} text - Text to generate embedding for
 * @returns {Promise<void>}
 */
async function generateAndStoreEmbedding(articleId, text) {
  try {
    if (!text || text.trim().length === 0) {
      console.warn(`⚠️ Skipping embedding generation for article ${articleId}: empty text`);
      return;
    }

    console.log(`🔮 Generating embedding for article ${articleId} (${text.length} chars)...`);
    const embedding = await kbEmbeddings.generateEmbedding(text);
    
    console.log(`💾 Storing embedding for article ${articleId}...`);
    const { error: updateError } = await supabase
      .from(KB_TABLE)
      .update({ embedding })
      .eq('id', articleId);

    if (updateError) {
      throw updateError;
    }

    console.log(`✅ Successfully generated and stored embedding for article ${articleId}`);
  } catch (error) {
    console.error(`❌ Error generating/storing embedding for article ${articleId}:`, error);
    throw error;
  }
}

/**
 * Update an article
 * @param {string} id - Article ID
 * @param {object} updates - Update data
 * @returns {Promise<Object>} Updated article
 */
export async function updateArticle(id, updates) {
  try {
    const updateData = {
      updated_at: new Date().toISOString(),
    };

    // Track if content-related fields changed (need to regenerate embeddings)
    const contentChanged = 
      updates.title !== undefined ||
      updates.content !== undefined ||
      updates.summary !== undefined;

    if (updates.title !== undefined) updateData.title = updates.title.trim();
    if (updates.content !== undefined) updateData.content = updates.content.trim();
    if (updates.summary !== undefined) updateData.summary = updates.summary?.trim() || null;
    if (updates.category !== undefined) updateData.category = updates.category;
    if (updates.tags !== undefined) updateData.tags = updates.tags;
    if (updates.status !== undefined) updateData.status = updates.status;

    const { data, error } = await supabase
      .from(KB_TABLE)
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Regenerate embeddings if content-related fields changed
    if (contentChanged && data) {
      const embeddingText = [
        data.title || '',
        data.summary || '',
        data.content || '',
      ]
        .filter(text => text.length > 0)
        .join('\n\n');

      if (embeddingText.length > 0) {
        console.log(`🔮 Regenerating embeddings for updated KB article: ${id}`);
        generateAndStoreEmbedding(id, embeddingText).catch(err => {
          console.error(`❌ Failed to regenerate embeddings for article ${id}:`, err);
          // Don't throw - article update succeeded, embeddings can be regenerated later
        });
      }
    }

    return data;
  } catch (error) {
    console.error('Update KB article error:', error);
    throw error;
  }
}

/**
 * Delete an article
 * @param {string} id - Article ID
 * @returns {Promise<boolean>} Success status
 */
export async function deleteArticle(id) {
  try {
    const { error } = await supabase
      .from(KB_TABLE)
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Delete KB article error:', error);
    throw error;
  }
}

/**
 * Record a search/interaction (view)
 * @param {string} query - User query
 * @param {Array<string>} articleIds - Article IDs that were returned
 * @param {object} metadata - Additional metadata
 */
export async function recordSearchInteraction(query, articleIds, metadata = {}) {
  try {
    if (!articleIds || articleIds.length === 0) return;

    const interactions = articleIds.map(articleId => ({
      article_id: articleId,
      user_query: query,
      user_email: metadata.user_email || null,
      session_id: metadata.session_id || null,
      source: metadata.source || 'chat',
    }));

    const { error } = await supabase
      .from(KB_INTERACTIONS_TABLE)
      .insert(interactions);

    if (error) {
      console.error('Record KB interaction error:', error);
    }
  } catch (error) {
    console.error('Record KB interaction error:', error);
  }
}

/**
 * Record user feedback on an article
 * @param {string} articleId - Article ID
 * @param {boolean} wasHelpful - Whether article was helpful
 * @param {object} metadata - Additional metadata
 */
export async function recordFeedback(articleId, wasHelpful, metadata = {}) {
  try {
    // Record feedback interaction only
    const { error: feedbackError } = await supabase
      .from(KB_INTERACTIONS_TABLE)
      .update({
        was_helpful: wasHelpful,
        feedback_at: new Date().toISOString(),
        ticket_id: metadata.ticket_id || null,
        led_to_ticket: metadata.ticket_id ? true : false,
      })
      .eq('article_id', articleId)
      .is('was_helpful', null)
      .order('viewed_at', { ascending: false })
      .limit(1);

    if (feedbackError) {
      console.error('Record KB feedback error:', feedbackError);
    }
  } catch (error) {
    console.error('Record KB feedback error:', error);
  }
}

/**
 * Get article statistics
 * @param {string} articleId - Article ID
 * @returns {Promise<Object>} Statistics object
 */
export async function getArticleStats(articleId) {
  try {
    const { data: interactions } = await supabase
      .from(KB_INTERACTIONS_TABLE)
      .select('was_helpful, led_to_ticket')
      .eq('article_id', articleId);

    const helpfulCount = interactions?.filter(i => i.was_helpful === true).length || 0;
    const notHelpfulCount = interactions?.filter(i => i.was_helpful === false).length || 0;
    const totalFeedback = helpfulCount + notHelpfulCount;

    const stats = {
      total_interactions: interactions?.length || 0,
      tickets_created: interactions?.filter(i => i.led_to_ticket).length || 0,
      helpful_count: helpfulCount,
      not_helpful_count: notHelpfulCount,
    };

    stats.helpfulness_rate = totalFeedback > 0 
      ? ((helpfulCount / totalFeedback) * 100).toFixed(1) 
      : 0;

    return stats;
  } catch (error) {
    console.error('Get KB article stats error:', error);
    return null;
  }
}

